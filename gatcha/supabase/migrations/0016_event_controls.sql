alter table public.game_announcements
  add column cancelled_at timestamptz,
  add constraint cancelled_event_inactive check (cancelled_at is null or (not is_active and event_kind <> 'none'));

-- Duyuru listesindeki son 50 kayıt sınırı eski etkinlikleri gizlemesin.
create function public.rpc_admin_events()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not private.game_allowed() then raise exception 'game_update_required' using errcode='PT426'; end if;
  if coalesce(private.staff_role(),'') not in ('admin','super_admin') then
    raise exception 'forbidden' using errcode='42501';
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(a) - 'created_by' order by
    case when cancelled_at is not null then 4 when ends_at<=now() then 3
      when not is_active then 2 when starts_at>now() then 1 else 0 end,
    created_at desc, id), '[]'::jsonb)
    from public.game_announcements a where event_kind<>'none');
end;
$$;

create function public.rpc_admin_control_event(p_id uuid,p_action text,p_updated_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  item public.game_announcements%rowtype;
  stamp timestamptz;
begin
  if not private.game_allowed() then raise exception 'game_update_required' using errcode='PT426'; end if;
  if coalesce(private.staff_role(),'') not in ('admin','super_admin') then
    raise exception 'forbidden' using errcode='42501';
  end if;
  select * into item from public.game_announcements where id=p_id and event_kind<>'none' for update;
  if not found or item.updated_at is distinct from p_updated_at then
    return jsonb_build_object('ok',false,'error','Etkinlik değişti veya kaldırıldı. Listeyi yenileyin.');
  end if;
  if p_action='delete' then
    delete from public.game_announcements where id=item.id;
  else
    if not coalesce(case p_action
      when 'cancel' then item.cancelled_at is null and (item.ends_at is null or item.ends_at>now())
      when 'restore' then item.cancelled_at is not null
      when 'pause' then item.is_active and (item.ends_at is null or item.ends_at>now())
      when 'resume' then not item.is_active and item.cancelled_at is null and (item.ends_at is null or item.ends_at>now())
      else false end,false) then
      return jsonb_build_object('ok',false,'error','Bu işlem etkinliğin mevcut durumuna uygun değil. Listeyi yenileyin.');
    end if;
    update public.game_announcements set is_active=(p_action='resume'),
      cancelled_at=case when p_action='cancel' then now() end
      where id=item.id returning updated_at into stamp;
  end if;
  perform private.log_admin_audit('event_'||p_action,true,null,jsonb_build_object(
    'id',item.id,'title_tr',item.title_tr,'event_kind',item.event_kind,'multiplier',item.event_multiplier));
  return jsonb_build_object('ok',true,'updated_at',stamp);
end;
$$;
revoke execute on function public.rpc_admin_events(), public.rpc_admin_control_event(uuid,text,timestamptz) from public,anon;
grant execute on function public.rpc_admin_events(), public.rpc_admin_control_event(uuid,text,timestamptz) to authenticated;

-- Etkinlikler yalnız güncel kayıt zamanını doğrulayan işlemle silinir.
create or replace function public.rpc_admin_delete_announcement(p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not private.game_allowed() then raise exception 'game_update_required' using errcode='PT426'; end if;
  if coalesce(private.staff_role(),'') not in ('admin','super_admin') then
    raise exception 'forbidden' using errcode='42501';
  end if;
  delete from public.game_announcements where id=p_id and event_kind='none';
  if not found then return jsonb_build_object('ok',false); end if;
  perform private.log_admin_audit('delete_announcement',true,null,jsonb_build_object('id',p_id));
  return jsonb_build_object('ok',true);
end;
$$;

-- Yayınlanmamış içerik veya silinen kaydın bilgisi yerine yalnız yenileme sinyali gönder.
create table public.bulletin_revision (
  id smallint primary key check (id=1),
  revision bigint not null default 0
);
insert into public.bulletin_revision(id) values (1);
alter table public.bulletin_revision enable row level security;
revoke all on public.bulletin_revision from public,anon,authenticated;
grant select on public.bulletin_revision to anon,authenticated;
create policy bulletin_revision_read on public.bulletin_revision for select to anon,authenticated using(true);
create function private.bump_bulletin_revision()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  update public.bulletin_revision set revision=revision+1 where id=1;
  return null;
end;
$$;
revoke execute on function private.bump_bulletin_revision() from public,anon,authenticated;
create trigger bulletin_changed after insert or update or delete on public.game_announcements
  for each row execute function private.bump_bulletin_revision();
do $$ begin
  if exists(select from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.bulletin_revision;
  end if;
end $$;
notify pgrst,'reload schema';
