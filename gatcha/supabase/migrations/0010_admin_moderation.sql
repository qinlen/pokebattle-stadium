-- Yönetim rolleri, hesap düzeyinde oyun yasağı ve işlem geçmişi.
-- Supabase kimlik bilgileri, kayıtlar ve inceleme bayrakları değiştirilmez.
alter table private.admin_users drop constraint admin_users_role_check;
alter table private.admin_users add constraint admin_users_role_check
  check (role in ('super_admin', 'admin', 'moderator'));
alter table private.admin_users alter column role set default 'moderator';

create table private.account_bans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  reason text not null check (char_length(reason) between 3 and 300),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz
);
revoke all on private.account_bans from public, anon, authenticated;
create index admin_audit_target_date on private.admin_audit_log(target_user_id, created_at desc);

create view private.active_bans as
  select * from private.account_bans
  where revoked_at is null and (expires_at is null or expires_at > now());
revoke all on private.active_bans from public, anon, authenticated;

create function private.is_banned(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from private.active_bans where user_id = p_id)
$$;
revoke all on function private.is_banned(uuid) from public;
-- Yalnızca önceden çözümlenmiş RLS ifadeleri için. private şema erişime kapalı.
grant execute on function private.is_banned(uuid) to anon, authenticated;

do $policies$
declare t text;
begin
  foreach t in array array['game_saves','profiles','economy_ledger','gacha_pull_logs','player_gifts','daily_summon_claims']
  loop
    execute format('create policy active_account on public.%I as restrictive for all to authenticated
      using (not (select private.is_banned(auth.uid()))) with check (not (select private.is_banned(auth.uid())))', t);
  end loop;
end;
$policies$;
create policy active_leaderboard on public.leaderboard_entries as restrictive
  for select to anon, authenticated using (not private.is_banned(user_id));

create function private.staff_role()
returns text language sql security definer set search_path = '' as $$
  select role from private.admin_users
  where user_id = (select auth.uid()) and private.is_admin() and not private.is_banned(auth.uid())
$$;
revoke all on function private.staff_role() from public, anon, authenticated;

create or replace function public.rpc_admin_check_access()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  staff text := private.staff_role();
begin
  if staff is null then
    return jsonb_build_object('is_admin', false, 'banned', private.is_banned(actor));
  end if;
  perform private.log_admin_audit('access_granted', true, null, jsonb_build_object('role',staff));
  return (select jsonb_build_object('is_admin', true, 'user_id', actor, 'role', staff,
    'username', coalesce(p.username, 'admin'), 'email', u.email, 'moderation', true)
    from auth.users u left join public.profiles p on p.id = u.id where u.id = actor);
end;
$$;

-- RLS'yi atlayan mevcut oyun işlemlerini açık oturumlarda da engelle.
-- İşlev imzaları, kayıt doğrulaması ve çağrı izinleri olduğu gibi kalır.
do $guards$
declare
  fn record;
  body text;
  guard text;
  patched int := 0;
begin
  for fn in select oid, proname from pg_proc
    where pronamespace = 'public'::regnamespace and prosecdef and proname in (
      'rpc_check_trainer_name','rpc_claim_player_gift','rpc_craft_summon_orb',
      'rpc_create_cloud_slot','rpc_gacha_pull','rpc_ingest_telemetry','rpc_shop_buy',
      'rpc_shop_sell','rpc_sync_cloud_save','rpc_admin_send_gift','rpc_admin_upsert_announcement',
      'rpc_admin_delete_announcement','rpc_admin_purge_old_telemetry','rpc_admin_set_slot_flag')
  loop
    body := replace(pg_get_functiondef(fn.oid), E'\r\n', E'\n');
    if strpos(body, E'\nbegin\n') = 0 then raise exception 'Beklenmeyen işlev: %', fn.proname; end if;
    guard := case
      when fn.proname = 'rpc_admin_purge_old_telemetry' then
        $g$private.staff_role() is distinct from 'super_admin'$g$
      when fn.proname = 'rpc_admin_set_slot_flag' then
        $g$private.staff_role() is null or (private.staff_role() <> 'super_admin'
          and exists (select from private.admin_users where user_id = p_user_id))$g$
      when fn.proname like 'rpc_admin_%' then
        $g$coalesce(private.staff_role(),'') not in ('super_admin', 'admin')$g$
      else 'private.is_banned(auth.uid())'
    end;
    execute regexp_replace(body, E'\nbegin\n', E'\nbegin\n  if ' || guard ||
      format(' then raise exception %L using errcode = ''42501''; end if;',
        case when fn.proname like 'rpc_admin_%' then 'forbidden' else 'account_banned' end) || E'\n');
    patched := patched + 1;
  end loop;
  if patched <> 14 then raise exception 'Oyun ve yetki denetimleri eksik'; end if;
end;
$guards$;

create function public.rpc_admin_moderate(
  p_user_id uuid, p_action text, p_reason text, p_hours integer default null,
  p_ban_id uuid default null, p_role text default null, p_previous_role text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  staff text;
  target_role text;
  target_email text;
  verified boolean;
  reason_text text := trim(regexp_replace(coalesce(p_reason, ''), '[[:space:]]+', ' ', 'g'));
  until_time timestamptz;
  current_ban private.account_bans%rowtype;
  event_details jsonb;
begin
  if not private.is_admin() or actor = p_user_id then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- Eş zamanlı rol değişiklikleri ve eski ekranlardan gelen kararları sırala.
  perform pg_advisory_xact_lock(hashtextextended(least(actor,p_user_id)::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(greatest(actor,p_user_id)::text, 0));
  staff := private.staff_role();
  select lower(u.email), u.email_confirmed_at is not null, coalesce(a.role,'player')
    into target_email, verified, target_role
    from auth.users u left join private.admin_users a on a.user_id = u.id where u.id = p_user_id;
  if not found then return jsonb_build_object('ok',false,'error','user_missing'); end if;
  if staff is null or target_role = 'super_admin' or (target_role <> 'player' and p_action <> 'role') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(reason_text) not between 3 and 300 then
    return jsonb_build_object('ok',false,'error','invalid_reason');
  end if;
  select * into current_ban from private.active_bans where user_id = p_user_id;
  event_details := jsonb_build_object('reason',reason_text,'role',staff);
  case p_action
    when 'ban' then
      if current_ban.id is not null then return jsonb_build_object('ok',false,'error','stale'); end if;
      if (p_hours is not null and p_hours not in (1,24,72,168,720))
        or (staff = 'moderator' and (p_hours is null or p_hours > 168)) then
        raise exception 'forbidden' using errcode = '42501';
      end if;
      until_time := now() + make_interval(hours => p_hours);
      insert into private.account_bans as b (user_id,reason,created_by,expires_at)
        values (p_user_id,reason_text,actor,until_time)
        on conflict (user_id) do update set id = excluded.id, reason = excluded.reason,
          created_by = actor, created_at = now(), expires_at = excluded.expires_at, revoked_at = null
        returning b.id into current_ban.id;
      event_details := event_details || jsonb_build_object('ban_id',current_ban.id,'hours',p_hours,'expires_at',until_time);
    when 'unban' then
      if current_ban.id is null or current_ban.id is distinct from p_ban_id then
        return jsonb_build_object('ok',false,'error','stale');
      end if;
      if staff = 'moderator' and (current_ban.expires_at is null
          or current_ban.expires_at - current_ban.created_at > interval '168 hours') then
        raise exception 'forbidden' using errcode = '42501';
      end if;
      update private.account_bans set revoked_at = now() where user_id = p_user_id;
      event_details := event_details || jsonb_build_object('ban_id',p_ban_id);
    when 'role' then
      if staff <> 'super_admin' or p_role is null or p_role not in ('moderator','admin','player') then
        raise exception 'forbidden' using errcode = '42501';
      end if;
      if current_ban.id is not null or target_role is distinct from p_previous_role or target_role = p_role then
        return jsonb_build_object('ok',false,'error','stale');
      end if;
      if p_role = 'player' then
        delete from private.admin_users where user_id = p_user_id;
      else
        if not verified or target_email is null then return jsonb_build_object('ok',false,'error','unverified'); end if;
        insert into private.admin_users(user_id,email,role) values (p_user_id,target_email,p_role)
          on conflict (user_id) do update set role = excluded.role, email = excluded.email, granted_at = now();
      end if;
      event_details := event_details || jsonb_build_object('previous_role',target_role,'new_role',p_role);
    when 'note' then null;
    else return jsonb_build_object('ok',false,'error','invalid_action');
  end case;
  perform private.log_admin_audit(p_action,true,p_user_id,event_details);
  return jsonb_build_object('ok',true);
end;
$$;
revoke all on function public.rpc_admin_moderate(uuid,text,text,integer,uuid,text,text) from public,anon;
grant execute on function public.rpc_admin_moderate(uuid,text,text,integer,uuid,text,text) to authenticated;

-- Sunucu, sıralama ve filtreleri sayfalamadan önce uygular.
create function public.rpc_admin_player_directory(
  p_search text default '', p_filter text default 'all', p_limit integer default 50,
  p_offset integer default 0, p_sort text default 'recent'
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  staff text := private.staff_role();
  q text := lower(trim(coalesce(p_search, '')));
  result jsonb;
begin
  if staff is null then raise exception 'forbidden' using errcode = '42501'; end if;
  with base as (
    select u.id as user_id, case when staff <> 'moderator' then u.email end as email,
      coalesce(p.username,'trainer') as username, coalesce(p.language,'tr') as language,
      coalesce(p.theme,'pastel') as theme, u.created_at, u.last_sign_in_at,
      a.user_id is not null as is_admin, coalesce(a.role,'player') as role,
      b.id is not null as is_banned, b.expires_at as banned_until,
      s.slot_count, s.max_trainer_level, s.max_badges, s.total_playtime_ms, s.total_gold,
      s.caught_count, s.last_region, s.avatar, s.is_flagged, s.trainer_names, s.last_save_at,
      ts.last_seen_at, ts.session_count, ts.app_version, ts.device_type,
      (select count(*) from private.anti_cheat_events e where e.user_id = u.id) as anticheat_count
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join private.admin_users a on a.user_id = u.id
    left join private.active_bans b on b.user_id = u.id
    left join lateral (
      select count(*) as slot_count,
        coalesce(max(private.safe_nonneg_int(summary->'trainerLevel',1)),0) as max_trainer_level,
        coalesce(max(private.safe_nonneg_int(summary->'badgesCount',0)),0) as max_badges,
        coalesce(sum((summary->>'playtimeMs')::bigint),0) as total_playtime_ms,
        coalesce(sum(private.safe_nonneg_int(save_data->'inventory'->'gold',0)),0) as total_gold,
        coalesce(max((select count(*) from jsonb_each_text(case when jsonb_typeof(save_data->'pokedex')='object'
          then save_data->'pokedex' end) where value='caught')),0) as caught_count,
        (array_agg(save_data->>'regionId' order by updated_at desc))[1] as last_region,
        (array_agg(coalesce(save_data->>'avatarSpeciesId',save_data->'party'->0->>'speciesId') order by updated_at desc))[1] as avatar,
        coalesce(bool_or(is_flagged),false) as is_flagged,
        coalesce(array_agg(summary->>'trainerName' order by slot),'{}') as trainer_names,
        max(updated_at) as last_save_at
      from public.game_saves where user_id = u.id
    ) s on true
    left join lateral (
      select count(*) as session_count, max(last_seen_at) as last_seen_at,
        (array_agg(app_version order by last_seen_at desc))[1] as app_version,
        (array_agg(device_type order by last_seen_at desc))[1] as device_type
      from private.telemetry_sessions where user_id = u.id
    ) ts on true
  ), filtered as (
    select *, greatest(last_seen_at,last_save_at,last_sign_in_at,created_at) as recent_at
    from base where (q = '' or strpos(lower(username),q)>0 or strpos(lower(email),q)>0
      or strpos(user_id::text,q)>0 or exists(select from unnest(trainer_names) n where strpos(lower(n),q)>0))
    and case p_filter
      when 'active7d' then greatest(last_seen_at,last_save_at,last_sign_in_at) >= now() - interval '7 days'
      when 'nosave' then slot_count=0
      when 'flagged' then is_flagged or anticheat_count > 0
      when 'review' then is_flagged
      when 'banned' then is_banned
      when 'staff' then is_admin
      else true end
  ), page as (
    select * from filtered
    order by case when p_sort='name' then lower(username) end,
      case when p_sort='level' then max_trainer_level end desc,
      case when p_sort='playtime' then total_playtime_ms end desc,
      case when p_sort='newest' then created_at end desc,
      recent_at desc, user_id
    limit least(100,greatest(1,coalesce(p_limit,50))) offset greatest(0,p_offset)
  )
  select jsonb_build_object('total',(select count(*) from filtered),
    'players',coalesce((select jsonb_agg(to_jsonb(r) || jsonb_build_object(
      'event_count',(select count(*) from private.telemetry_events where user_id = r.user_id),
      'gacha_pull_count',(select count(*) from public.gacha_pull_logs where user_id = r.user_id),
      'gacha_shiny_count',(select count(*) from public.gacha_pull_logs where user_id = r.user_id and shiny)
    )) from page r),'[]'::jsonb)) into result;
  return result;
end;
$$;
revoke all on function public.rpc_admin_player_directory(text,text,integer,integer,text) from public,anon;
grant execute on function public.rpc_admin_player_directory(text,text,integer,integer,text) to authenticated;

create or replace function public.rpc_admin_players(
  p_search text default '', p_filter text default 'all', p_limit integer default 50, p_offset integer default 0
) returns jsonb language sql security definer set search_path = '' as $$
  select public.rpc_admin_player_directory(p_search,p_filter,p_limit,p_offset,'recent')
$$;

-- Panelde yalnızca incelenen karakterin gerekli alanları döner.
create function private.admin_mon(m jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'speciesId',m->>'speciesId','name',m->>'name','level',m->'level','shiny',m->'shiny',
    'hp',m->'currentHp','maxHp',m->'maxHp','xp',m->'xp','nextLevelXp',m->'nextLevelXp',
    'types',m->'types','item',m->'item'->>'name','ability',m->'ability'->>'name',
    'stats',m->'stats','ivs',m->'ivs','skillRanks',m->'skillRanks',
    'caughtBall',m->>'caughtBall','caughtBiome',m->>'caughtBiome',
    'moves',coalesce((select jsonb_agg(mv->>'id') from jsonb_array_elements(
      case when jsonb_typeof(m->'moves')='array' then m->'moves' end) mv),'[]'::jsonb)
  )
$$;
revoke all on function private.admin_mon(jsonb) from public,anon,authenticated;

alter function public.rpc_admin_player_detail(uuid) set schema private;
revoke all on function private.rpc_admin_player_detail(uuid) from public,anon,authenticated;
create function public.rpc_admin_player_detail(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  staff text := private.staff_role();
  detail jsonb;
  extra jsonb;
begin
  if staff is null then raise exception 'forbidden' using errcode = '42501'; end if;
  detail := private.rpc_admin_player_detail(p_user_id);
  if not (detail->>'found')::boolean then return detail; end if;
  if staff='moderator' then detail := detail #- '{user,email}'; end if;
  select jsonb_build_object(
    'role', coalesce((select role from private.admin_users where user_id=p_user_id),'player'),
    'ban', (select jsonb_build_object('id',id,'reason',reason,'created_at',created_at,'expires_at',expires_at)
      from private.active_bans where user_id=p_user_id),
    'history', coalesce((select jsonb_agg(row_to_json(entry)) from (
      select l.id,l.action,l.created_at,l.details,p.username as actor from private.admin_audit_log l
      left join public.profiles p on p.id=l.actor_user_id
      where l.target_user_id=p_user_id and l.allowed order by l.created_at desc,l.id desc limit 80
    ) entry),'[]'::jsonb),
    'slots', coalesce((select jsonb_agg(slot_data || jsonb_build_object(
      'avatar',gs.save_data->>'avatarSpeciesId',
      'party',coalesce((select jsonb_agg(private.admin_mon(m)) from jsonb_array_elements(gs.save_data->'party') m),'[]'::jsonb),
      'pc',coalesce((select jsonb_agg(private.admin_mon(m)) from jsonb_array_elements(gs.save_data->'pcBox') m),'[]'::jsonb)
    ) order by gs.slot)
    from jsonb_array_elements(detail->'slots') slot_data
    join public.game_saves gs on gs.slot=(slot_data->>'slot')::smallint and gs.user_id=p_user_id),'[]'::jsonb)
  ) into extra;
  return detail || extra;
end;
$$;
revoke all on function public.rpc_admin_player_detail(uuid) from public,anon;
grant execute on function public.rpc_admin_player_detail(uuid) to authenticated;

-- Mevcut raporlar korunur. Moderatör aramaları e-postaları sorgulayamaz.
do $reports$
declare
  fn record;
  body text;
  source text;
  patched int := 0;
begin
  for fn in select oid,proname from pg_proc where pronamespace='public'::regnamespace and proname in
    ('rpc_admin_gacha_logs','rpc_admin_user_logs','rpc_admin_overview','rpc_admin_security_health')
  loop
    source := pg_get_functiondef(fn.oid);
    case fn.proname
    when 'rpc_admin_overview' then
      body := replace(source, $s$'kpis', v_kpis,$s$, $s$'kpis', v_kpis || jsonb_build_object(
        'bannedUsers',(select count(*) from private.active_bans),
        'staffUsers',(select count(*) from private.admin_users)),$s$);
    when 'rpc_admin_security_health' then
      body := replace(source, 'select id, actor_user_id, actor_email, action, allowed, target_user_id, details, created_at',
        $s$select id, actor_user_id, case when private.staff_role()<>'moderator' then actor_email end as actor_email,
         (select username from public.profiles where id=actor_user_id) as actor,
         (select username from public.profiles where id=target_user_id) as target,
         action, allowed, target_user_id, details, created_at$s$);
    else
      body := replace(source,'left join auth.users u on u.id =',
        $s$left join auth.users u on (select private.staff_role()) <> 'moderator' and u.id =$s$);
    end case;
    if body = source then raise exception 'Beklenmeyen rapor: %',fn.proname; end if;
    execute body;
    patched := patched + 1;
  end loop;
  if patched <> 4 then raise exception 'Yönetim raporları eksik'; end if;
end;
$reports$;
