alter table public.game_announcements drop constraint announcement_event_valid;
alter table public.game_announcements
  alter column event_multiplier type numeric,
  add column event_targets text[] not null default '{}',
  add column translation jsonb not null default '{}',
  add constraint announcement_event_valid check (
    (event_kind='none' and event_multiplier=1 and cardinality(event_targets)=0)
    or (event_multiplier>1 and event_multiplier<=10 and round(event_multiplier,2)=event_multiplier and
      ((event_kind in ('shiny','gold') and event_multiplier=trunc(event_multiplier) and cardinality(event_targets)=0)
       or (event_kind='exp' and cardinality(event_targets)=0)
       or (event_kind in ('species','rarity') and cardinality(event_targets) between 1 and 50)))
  );

-- Eski İngilizce alanlarını elle girilmiş say.
update public.game_announcements set translation=jsonb_build_object(
  'title',case when trim(title_en)<>'' then 'manual' else 'missing' end,
  'body',case when trim(body_en)<>'' then 'manual' else 'missing' end);

-- Eski yazma uçları yeni hedefleri ve elle düzenlenen metinleri koruyamaz.
revoke execute on function public.rpc_admin_save_bulletin(uuid,text,text,text,text,text,boolean,timestamptz,timestamptz,text,boolean,boolean,boolean,boolean,boolean,text,integer,integer) from authenticated;
revoke execute on function public.rpc_admin_upsert_announcement(uuid,text,text,text,text,text,boolean,timestamptz,timestamptz,text,boolean,boolean,boolean,boolean,boolean) from authenticated,anon,public;

create function public.rpc_admin_write_bulletin(
  p_id uuid, p_title_tr text, p_body_tr text, p_title_en text, p_body_en text,
  p_severity text, p_is_active boolean, p_starts_at timestamptz, p_ends_at timestamptz,
  p_category text, p_is_pinned boolean, p_show_countdown boolean, p_preview_before_start boolean,
  p_show_on_title boolean, p_show_in_game boolean, p_event_kind text, p_event_multiplier numeric,
  p_duration_minutes integer, p_targets text[], p_translation jsonb, p_updated_at timestamptz
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  old_row public.game_announcements%rowtype;
  result jsonb;
  field text;
begin
  if coalesce(private.staff_role(),'') not in ('super_admin','admin') then
    raise exception 'forbidden' using errcode='42501';
  end if;
  if p_id is not null then
    select * into old_row from public.game_announcements where id=p_id for update;
    if not found or old_row.updated_at is distinct from p_updated_at then
      return jsonb_build_object('ok',false,'error','Kayıt değişti. Yeniden açın.');
    end if;
  end if;
  if p_duration_minutes is not null then
    if p_starts_at is not null or p_duration_minutes not in (60,360,1440,4320,10080) then
      raise exception 'invalid_duration';
    end if;
    p_ends_at := now()+make_interval(mins=>p_duration_minutes);
  end if;
  if not isfinite(coalesce(p_starts_at, now())) or not isfinite(p_ends_at)
    or (p_starts_at is distinct from old_row.starts_at and p_starts_at < now())
    or (p_is_active and p_ends_at<=now() and (old_row.ends_at is distinct from p_ends_at or not old_row.is_active))
    or p_ends_at<=coalesce(p_starts_at,now()) then raise exception 'invalid_window'; end if;
  if (p_event_kind<>'none' and p_category is distinct from 'event')
    or not (coalesce(p_show_on_title,false) or coalesce(p_show_in_game,false))
    or cardinality(p_targets)<>(select count(distinct x) from unnest(p_targets) x)
    or exists (select from unnest(p_targets) x where not exists (
      select from private.gacha_species s where case p_event_kind
        when 'species' then s.species_id=x when 'rarity' then s.rarity=x else false end))
    then raise exception 'invalid_event'; end if;
  if length(p_title_en)>120 or length(p_body_en)>500 or length(p_title_tr)>120 or length(p_body_tr)>500
    then raise exception 'invalid_length'; end if;
  foreach field in array array['title','body'] loop
    if coalesce(p_translation->>field,'') not in ('auto','manual','stale','error','missing')
      or (p_translation->>field in ('auto','manual') and
        coalesce(trim(case field when 'title' then p_title_en else p_body_en end),'')='')
      or (old_row.translation->>field in ('manual','stale') and p_translation->>field not in ('manual','stale'))
      then raise exception 'invalid_translation'; end if;
  end loop;
  result := public.rpc_admin_upsert_announcement(p_id,p_title_tr,p_body_tr,p_title_en,p_body_en,
    p_severity,p_is_active,p_starts_at,p_ends_at,p_category,p_is_pinned,p_show_countdown,
    p_preview_before_start,p_show_on_title,p_show_in_game);
  if (result->>'ok')::boolean then
    update public.game_announcements set event_kind=p_event_kind,event_multiplier=p_event_multiplier,
      event_targets=p_targets,translation=p_translation,updated_at=clock_timestamp()
      where id=(result->>'id')::uuid;
    if p_event_kind<>'none' then
      perform private.log_admin_audit('event_settings',true,null,
        jsonb_build_object('id',result->>'id','event_kind',p_event_kind,'multiplier',p_event_multiplier,
          'targets',p_targets,'is_active',p_is_active,'title_tr',p_title_tr));
    end if;
  end if;
  return result;
end;
$$;
revoke execute on function public.rpc_admin_write_bulletin from public,anon;
grant execute on function public.rpc_admin_write_bulletin to authenticated;

do $feed$
declare body text;
begin
  select pg_get_functiondef('public.rpc_admin_security_health(integer)'::regprocedure) into body;
  body:=replace(body,'event_kind, event_multiplier','event_kind, event_multiplier, event_targets, translation');
  if strpos(body,'event_targets')=0 then raise exception 'missing_admin_columns'; end if;
  execute body;
  select pg_get_functiondef('public.rpc_game_bulletin()'::regprocedure) into body;
  body:=replace(body,'event_kind,event_multiplier','event_kind,event_multiplier,event_targets,translation');
  if strpos(body,'event_targets')=0 then raise exception 'missing_feed_columns'; end if;
  execute body;
end;
$feed$;

-- Savaş motorunun hesapladığı ham paylar. Seviye sınırı ve evrim bu sonuçtan sonra uygulanır.
create function public.rpc_battle_exp(p_base numeric[])
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare rate numeric;
begin
  if private.is_banned(auth.uid()) then raise exception 'account_banned'; end if;
  if p_base is null or array_ndims(p_base)<>1 or cardinality(p_base) not between 1 and 6
    or exists(select from unnest(p_base) x where x is null or x not between 0 and 50000)
    then raise exception 'invalid_battle_exp'; end if;
  select coalesce(max(event_multiplier),1) into rate from public.game_announcements
    where event_kind='exp' and is_active and starts_at<=now() and (ends_at is null or ends_at>now());
  return jsonb_build_object('rate',rate,'xp',array(select round(x*rate) from unnest(p_base) x));
end;
$$;
revoke execute on function public.rpc_battle_exp from public;
grant execute on function public.rpc_battle_exp to anon,authenticated;

-- Önce temel kademe payını türlere dağıt, sonra her türe yalnız en büyük artışı uygula.
create function private.event_pool(payment text, guaranteed boolean, pinned text)
returns table(species_id text, rarity text, weight double precision)
language sql stable security definer set search_path='' as $$
  with boosts as (
    select a.event_kind, t.target, max(a.event_multiplier)::float8 as rate
    from public.game_announcements a cross join lateral unnest(a.event_targets) t(target)
    where a.is_active and a.starts_at<=now() and (a.ends_at is null or a.ends_at>now())
    group by 1,2
  ), pool as (
    select s.species_id,s.rarity,
      case when payment='gold' then s.summon_weight else s.crystal_weight end as w,
      case payment when 'gold' then b.gold when 'crystal' then b.crystal else b.orb end as share,
      greatest(1,r.rate,p.rate) as factor
    from private.gacha_species s
    join (values ('Common',55,0,0),('Uncommon',25,35,20),('Rare',16,45,48),
      ('Epic',3,15,24),('Legendary',1,5,8)) b(tier,gold,crystal,orb) on b.tier=s.rarity
    left join boosts r on r.event_kind='rarity' and r.target=s.rarity
    left join boosts p on p.event_kind='species' and p.target=s.species_id
    where not guaranteed or (s.rarity='Legendary' and (pinned=any(s.types) or not exists
      (select from private.gacha_species l where l.rarity='Legendary' and pinned=any(l.types))))
  ), adjusted as (
    select p.species_id,p.rarity,share*w*factor/sum(w) over(partition by p.rarity) as effective
    from pool p where share>0
  )
  select a.species_id,a.rarity,effective/sum(effective) over() from adjusted a
$$;
revoke execute on function private.event_pool from public,anon,authenticated;

-- Etkinlik dışında orijinal çekilişi olduğu gibi bırak. Ücret, garanti ve kayıt tek işlemde kalır.
do $pull$
declare body text;
begin
  select pg_get_functiondef('public.rpc_gacha_pull(smallint,text,integer,boolean,text)'::regprocedure) into body;
  body:=replace(body,'if v_guaranteed then',$patch$
    if exists (select from public.game_announcements where is_active and event_kind in ('species','rarity')
      and starts_at<=now() and (ends_at is null or ends_at>now())) then
      v_roll := random();
      select q.species_id,q.rarity into strict v_pick_species,v_pick_rarity
      from (select e.*,sum(e.weight) over(order by e.species_id) as cumulative
        from private.event_pool(p_payment,v_guaranteed,p_pinned_type) e) q
      order by (q.cumulative>v_roll) desc,
        case when q.cumulative>v_roll then q.cumulative else -q.cumulative end limit 1;
      v_picked := true;
    elsif v_guaranteed then$patch$);
  if strpos(body,'private.event_pool')=0 then raise exception 'missing_draw'; end if;
  execute body;
end;
$pull$;
