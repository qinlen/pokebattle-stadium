create table public.release_translations (
  version text primary key check (version ~ '^v[0-9]+[.][0-9]+[a-z]?$'),
  source text[] not null,
  english text[] not null,
  manual boolean not null,
  updated_at timestamptz not null default now(),
  check (cardinality(source)=cardinality(english) and cardinality(source) between 2 and 100)
);
alter table public.release_translations enable row level security;
revoke all on public.release_translations from anon,authenticated,public;
grant select on public.release_translations to anon,authenticated;
create policy release_notes_read on public.release_translations for select to anon,authenticated using(true);

create function public.rpc_can_translate()
returns boolean language sql stable security definer set search_path='' as $$
  select private.game_allowed() and coalesce(private.staff_role(),'') in ('super_admin','admin')
$$;
revoke execute on function public.rpc_can_translate from public,anon;
grant execute on function public.rpc_can_translate to authenticated;

create function public.rpc_admin_release_translation(p_version text,p_source text[],p_english text[],
  p_manual boolean,p_updated_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare saved public.release_translations;
begin
  if not public.rpc_can_translate() then
    raise exception 'forbidden' using errcode='42501';
  end if;
  if exists(select from unnest(p_english || p_source) s where coalesce(trim(s),'')='' or length(s)>4000)
    then raise exception 'invalid_translation'; end if;
  insert into public.release_translations as r(version,source,english,manual)
    values (p_version,p_source,p_english,p_manual)
    on conflict(version) do update set source=p_source,english=p_english,manual=p_manual,updated_at=clock_timestamp()
      where r.updated_at=p_updated_at and (p_manual or not r.manual)
    returning * into saved;
  if not found then raise exception 'translation_conflict'; end if;
  return to_jsonb(saved);
end;
$$;
revoke execute on function public.rpc_admin_release_translation from public,anon;
grant execute on function public.rpc_admin_release_translation to authenticated;
