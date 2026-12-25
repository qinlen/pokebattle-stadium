-- PokéBattle Stadium initial schema: profiles, game_saves (3 slots), daily_summon_claims, and UTC RPCs.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (
    char_length(username) between 3 and 24
    and username ~ '^[a-zA-Z0-9_.-]+$'
  ),
  language text not null default 'tr' check (language in ('tr', 'en')),
  theme text not null default 'pastel' check (theme in ('pastel', 'cyber')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.game_saves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  schema_version integer not null default 3,
  revision integer not null default 1 check (revision >= 1),
  summary jsonb not null default '{}'::jsonb,
  save_data jsonb not null,
  updated_at timestamptz not null default now(),
  constraint game_saves_user_slot_unique unique (user_id, slot)
);

create table if not exists public.daily_summon_claims (
  user_id uuid not null references auth.users (id) on delete cascade,
  window_start bigint not null check (window_start > 0),
  save_id text not null check (char_length(save_id) between 1 and 512),
  claimed_at timestamptz not null default now(),
  primary key (user_id, window_start)
);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_touch_updated_at on public.profiles;
create trigger trg_profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_game_saves_touch_updated_at on public.game_saves;
create trigger trg_game_saves_touch_updated_at
  before update on public.game_saves
  for each row execute function public.touch_updated_at();

-- Enable RLS on every exposed table.
alter table public.profiles enable row level security;
alter table public.game_saves enable row level security;
alter table public.daily_summon_claims enable row level security;

-- Lock down anonymous access; authenticated users can only access their own rows.
revoke all on table public.profiles from anon;
revoke all on table public.game_saves from anon;
revoke all on table public.daily_summon_claims from anon;

grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.game_saves to authenticated;
grant select, insert on table public.daily_summon_claims to authenticated;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists game_saves_select_own on public.game_saves;
create policy game_saves_select_own
  on public.game_saves for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists game_saves_insert_own on public.game_saves;
create policy game_saves_insert_own
  on public.game_saves for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists game_saves_update_own on public.game_saves;
create policy game_saves_update_own
  on public.game_saves for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists game_saves_delete_own on public.game_saves;
create policy game_saves_delete_own
  on public.game_saves for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists daily_summon_claims_select_own on public.daily_summon_claims;
create policy daily_summon_claims_select_own
  on public.daily_summon_claims for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists daily_summon_claims_insert_own on public.daily_summon_claims;
create policy daily_summon_claims_insert_own
  on public.daily_summon_claims for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- Server-UTC daily summon RPCs (12h windows: 00:00 and 12:00 UTC).
create or replace function public.get_daily_summon_status()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_now_ms bigint := (floor(extract(epoch from now()) * 1000))::bigint;
  v_window bigint := (v_now_ms / 43200000) * 43200000;
  v_claimed boolean := false;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  select exists (
    select 1
    from public.daily_summon_claims
    where user_id = v_user_id and window_start = v_window
  ) into v_claimed;

  return jsonb_build_object(
    'now', v_now_ms,
    'claimed', v_claimed,
    'window_start', v_window
  );
end;
$$;

create or replace function public.claim_daily_summon(
  p_save_id text,
  p_expected_window bigint
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_now_ms bigint := (floor(extract(epoch from now()) * 1000))::bigint;
  v_window bigint := (v_now_ms / 43200000) * 43200000;
  v_inserted integer := 0;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  if p_save_id is null or char_length(p_save_id) not between 1 and 512 then
    raise exception 'invalid_save_id';
  end if;

  if p_expected_window is null or p_expected_window <> v_window then
    return jsonb_build_object(
      'ok', false,
      'reason', 'window_changed',
      'now', v_now_ms,
      'claimed', false,
      'window_start', v_window
    );
  end if;

  insert into public.daily_summon_claims (user_id, window_start, save_id)
  values (v_user_id, v_window, p_save_id)
  on conflict (user_id, window_start) do nothing;

  get diagnostics v_inserted = row_count;

  return jsonb_build_object(
    'ok', v_inserted > 0,
    'reason', case when v_inserted > 0 then null else 'already_claimed' end,
    'now', v_now_ms,
    'claimed', true,
    'window_start', v_window
  );
end;
$$;

revoke all on function public.touch_updated_at() from public;
revoke all on function public.get_daily_summon_status() from public;
revoke all on function public.claim_daily_summon(text, bigint) from public;
grant execute on function public.get_daily_summon_status() to authenticated;
grant execute on function public.claim_daily_summon(text, bigint) to authenticated;
