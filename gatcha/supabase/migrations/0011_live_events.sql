-- Yalnızca oturum sahibine kendi yasak gerekçesini ve bitişini göster.
create or replace function public.rpc_admin_check_access()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  staff text := private.staff_role();
begin
  if staff is null then
    return jsonb_build_object('is_admin', false, 'banned', private.is_banned(actor),
      'ban', (select jsonb_build_object('reason',reason,'expires_at',expires_at)
              from private.active_bans where user_id=actor));
  end if;
  perform private.log_admin_audit('access_granted', true, null, jsonb_build_object('role',staff));
  return (select jsonb_build_object('is_admin', true, 'user_id', actor, 'role', staff,
    'username', coalesce(p.username, 'admin'), 'email', u.email, 'moderation', true)
    from auth.users u left join public.profiles p on p.id = u.id where u.id = actor);
end;
$$;

alter table public.game_announcements
  add column event_kind text not null default 'none',
  add column event_multiplier smallint not null default 1,
  add constraint announcement_event_valid check (
    (event_kind='none' and event_multiplier=1)
    or (event_kind in ('shiny','gold') and event_multiplier in (2,4))
  );

create function private.event_rate(p_kind text)
returns integer language sql stable security definer set search_path='' as $$
  select coalesce(max(event_multiplier),1) from public.game_announcements
  where event_kind=p_kind and is_active and starts_at<=now() and (ends_at is null or ends_at>now())
$$;
revoke all on function private.event_rate(text) from public,anon,authenticated;

-- Önizlemesi kapalı yayınların metni, kimliği ve konusu başlangıca kadar gizli.
create function public.rpc_game_bulletin()
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'now_ms',floor(extract(epoch from now())*1000)::bigint,
    'next_start',(select min(starts_at) from public.game_announcements
      where is_active and starts_at>now() and not preview_before_start),
    'items',coalesce((select jsonb_agg(row_to_json(a) order by is_pinned desc,created_at desc)
      from (
        select id,title_tr,body_tr,title_en,body_en,severity,category,is_pinned,show_countdown,
          preview_before_start,show_on_title,show_in_game,starts_at,ends_at,created_at,updated_at,
          event_kind,event_multiplier
        from public.game_announcements
        where is_active and (ends_at is null or ends_at>now())
          and (starts_at<=now() or preview_before_start)
      ) a),'[]'::jsonb))
$$;
revoke all on function public.rpc_game_bulletin() from public;
grant execute on function public.rpc_game_bulletin() to anon,authenticated;

-- Eski istemciler mevcut duyuru işlevini kullanmaya devam eder.
create function public.rpc_admin_save_bulletin(
  p_id uuid, p_title_tr text, p_body_tr text, p_title_en text, p_body_en text,
  p_severity text, p_is_active boolean, p_starts_at timestamptz, p_ends_at timestamptz,
  p_category text, p_is_pinned boolean, p_show_countdown boolean, p_preview_before_start boolean,
  p_show_on_title boolean, p_show_in_game boolean, p_event_kind text, p_event_multiplier integer,
  p_duration_minutes integer default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  result jsonb;
  saved_id uuid;
begin
  if coalesce(private.staff_role(),'') not in ('super_admin','admin') then
    raise exception 'forbidden' using errcode='42501';
  end if;
  if p_event_kind is null or p_event_multiplier is null or not (
    (p_event_kind='none' and p_event_multiplier=1)
    or (p_event_kind in ('shiny','gold') and p_event_multiplier in (2,4) and p_category='event')
  ) or p_category is null or not (coalesce(p_show_on_title,false) or coalesce(p_show_in_game,false)) then
    return jsonb_build_object('ok',false,'error','invalid_event');
  end if;
  -- Hemen başlatılan hazır süreler ağ gecikmesinden ve bilgisayar saatinden etkilenmez.
  if p_duration_minutes is not null then
    if p_starts_at is not null or p_duration_minutes not in (60,360,1440,4320,10080) then
      return jsonb_build_object('ok',false,'error','invalid_duration');
    end if;
    p_ends_at := now() + make_interval(mins=>p_duration_minutes);
  end if;
  result := public.rpc_admin_upsert_announcement(p_id,p_title_tr,p_body_tr,p_title_en,p_body_en,
    p_severity,p_is_active,p_starts_at,p_ends_at,p_category,p_is_pinned,p_show_countdown,
    p_preview_before_start,p_show_on_title,p_show_in_game);
  if (result->>'ok')::boolean then
    saved_id := (result->>'id')::uuid;
    update public.game_announcements set event_kind=p_event_kind,event_multiplier=p_event_multiplier
      where id=saved_id;
    if p_event_kind<>'none' then
      perform private.log_admin_audit('event_settings',true,null,
        jsonb_build_object('id',saved_id,'event_kind',p_event_kind,'multiplier',p_event_multiplier,
          'is_active',p_is_active,'title_tr',p_title_tr));
    end if;
  end if;
  return result;
end;
$$;
revoke all on function public.rpc_admin_save_bulletin(uuid,text,text,text,text,text,boolean,timestamptz,timestamptz,text,boolean,boolean,boolean,boolean,boolean,text,integer,integer) from public,anon;
grant execute on function public.rpc_admin_save_bulletin(uuid,text,text,text,text,text,boolean,timestamptz,timestamptz,text,boolean,boolean,boolean,boolean,boolean,text,integer,integer) to authenticated;

-- Mevcut garanti, maliyet ve yetki kontrollerini koru.
do $events$
declare
  fn record;
  body text;
  patched integer := 0;
begin
  for fn in select oid,proname from pg_proc where pronamespace='public'::regnamespace
    and proname in ('rpc_admin_security_health','rpc_gacha_pull') and prosecdef
  loop
    body := pg_get_functiondef(fn.oid);
    if fn.proname='rpc_admin_security_health' then
      body := replace(body,'starts_at, ends_at, created_at, updated_at',
        'starts_at, ends_at, created_at, updated_at, event_kind, event_multiplier');
      if strpos(body,'event_multiplier')=0 then raise exception 'Duyuru alanları bulunamadı'; end if;
    else
      body := replace(body,'v_shiny := random() < (1.0 /',
        $s$v_shiny := random() < (private.event_rate('shiny') /$s$);
      if strpos(body,'private.event_rate')=0 then raise exception 'Çağırma oranı bulunamadı'; end if;
    end if;
    execute body;
    patched := patched+1;
  end loop;
  if patched<>2 then raise exception 'Gerekli işlevler eksik'; end if;
end;
$events$;
