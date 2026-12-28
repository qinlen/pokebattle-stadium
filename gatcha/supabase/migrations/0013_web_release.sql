-- Boş tablo geçiş sırasında tüm mevcut sürümlere izin verir.
create table public.game_releases (
  platform text primary key check (platform='web'),
  current_version text not null check(current_version ~ '^v[0-9]{1,5}[.][0-9]{1,5}$'),
  minimum_version text not null check(minimum_version ~ '^v[0-9]{1,5}[.][0-9]{1,5}$'),
  code_hash text not null check(code_hash ~ '^[0-9a-f]{16}$'),
  verified_at timestamptz not null default now(),
  check (string_to_array(substr(minimum_version,2),'.')::int[] <= string_to_array(substr(current_version,2),'.')::int[])
);
alter table public.game_releases enable row level security;
revoke all on public.game_releases from public,anon,authenticated;
grant select on public.game_releases to anon,authenticated;
create policy releases_read on public.game_releases for select to anon,authenticated using(true);
do $$ begin
  if exists(select from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.game_releases;
  end if;
end $$;

create function private.game_allowed()
returns boolean language plpgsql stable security definer set search_path='' as $$
declare
  release public.game_releases%rowtype;
  headers jsonb:=nullif(current_setting('request.headers',true),'')::jsonb;
  client text:=headers->>'x-game-version';
begin
  select * into release from public.game_releases where platform='web';
  if not found then return true; end if;
  if coalesce(client,'') !~ '^v[0-9]{1,5}[.][0-9]{1,5}$' then return false; end if;
  return string_to_array(substr(client,2),'.')::int[]>=string_to_array(substr(release.minimum_version,2),'.')::int[]
    and (client<>release.minimum_version or client<>release.current_version
      or coalesce(headers->>'x-game-hash','')=release.code_hash);
end;
$$;
revoke all on function private.game_allowed from public;
grant execute on function private.game_allowed to anon,authenticated;

create function public.rpc_game_access()
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('allowed',private.game_allowed(),'release',
    (select to_jsonb(r) from public.game_releases r where platform='web'))
$$;
revoke execute on function public.rpc_game_access from public;
grant execute on function public.rpc_game_access to anon,authenticated;

do $guard$
declare t text; fn record; body text;
begin
  foreach t in array array['game_saves','profiles','economy_ledger','gacha_pull_logs','player_gifts',
    'daily_summon_claims','leaderboard_entries']
  loop
    execute format('create policy supported_client on public.%I as restrictive for all to anon,authenticated
      using ((select private.game_allowed())) with check ((select private.game_allowed()))',t);
  end loop;
  for fn in select p.oid,p.proname from pg_proc p join pg_language l on l.oid=p.prolang
    where p.pronamespace='public'::regnamespace and l.lanname='plpgsql'
    and (p.proname like 'rpc_%' or p.proname in ('claim_daily_summon','get_daily_summon_status'))
  loop
    body:=regexp_replace(pg_get_functiondef(fn.oid),E'\nbegin[[:space:]]+',
      E'\nbegin\n  if not private.game_allowed() then raise exception ''game_update_required'' using errcode=''PT426''; end if;\n','i');
    if fn.proname in ('get_daily_summon_status','claim_daily_summon') then
      body:=replace(body,'not private.game_allowed()', $guardexpr$not (public.rpc_game_access()->>'allowed')::boolean$guardexpr$);
    end if;
    if strpos(body,'game_update_required')=0 then raise exception 'missing_version_guard %',fn.proname; end if;
    execute body;
  end loop;
end;
$guard$;
notify pgrst,'reload schema';
