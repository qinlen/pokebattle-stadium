-- PokéBattle Stadium v0.52: Admin Panel Security Core, Telemetry/Rollup Engine & Live-Ops
-- Private schema stores all admin/telemetry/rollup tables (completely hidden from PostgREST Data API).

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ============================================================================
-- 1. ADMIN SECURITY CORE (private schema)
-- ============================================================================

create table if not exists private.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  role text not null default 'super_admin' check (role in ('super_admin')),
  granted_at timestamptz not null default now()
);

-- Dynamically lock admin access to the verified owner account (salihcetin.gozeker@gmail.com)
insert into private.admin_users (user_id, email, role)
select u.id, lower(u.email), 'super_admin'
from auth.users u
where lower(u.email) = 'salihcetin.gozeker@gmail.com'
  and u.email_confirmed_at is not null
on conflict (user_id) do update set
  email = excluded.email;

create table if not exists private.admin_audit_log (
  id bigserial primary key,
  actor_user_id uuid,
  actor_email text,
  action text not null,
  allowed boolean not null default true,
  target_user_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_audit_log_created
  on private.admin_audit_log (created_at desc);

create or replace function private.is_admin()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_sid_text text;
  v_sid uuid;
  v_ok boolean := false;
begin
  if v_uid is null then
    return false;
  end if;

  select exists (
    select 1
    from private.admin_users a
    join auth.users u on u.id = a.user_id
    where a.user_id = v_uid
      and lower(u.email) = lower(a.email)
      and u.email_confirmed_at is not null
  ) into v_ok;

  if not v_ok then
    return false;
  end if;

  -- Verify active session when JWT includes session_id (prevents revoked token replay)
  v_sid_text := nullif((select auth.jwt())->>'session_id', '');
  if v_sid_text is not null then
    begin
      v_sid := v_sid_text::uuid;
      if not exists (
        select 1
        from auth.sessions s
        where s.id = v_sid
          and s.user_id = v_uid
      ) then
        return false;
      end if;
    exception when others then
      return false;
    end;
  end if;

  return true;
end;
$$;

create or replace function private.log_admin_audit(
  p_action text,
  p_allowed boolean default true,
  p_target_user_id uuid default null,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text;
begin
  if v_uid is not null then
    select email into v_email from auth.users where id = v_uid;
  end if;
  insert into private.admin_audit_log (actor_user_id, actor_email, action, allowed, target_user_id, details)
  values (v_uid, v_email, coalesce(p_action, 'unknown'), coalesce(p_allowed, true), p_target_user_id, coalesce(p_details, '{}'::jsonb));
end;
$$;

-- ============================================================================
-- 2. TELEMETRY & LIFETIME ROLLUP TABLES (private schema)
-- ============================================================================

create table if not exists private.telemetry_sessions (
  session_id uuid primary key,
  user_id uuid references auth.users (id) on delete set null,
  guest_id text,
  is_guest boolean not null default false,
  slot smallint check (slot is null or slot between 1 and 3),
  app_version text not null default 'unknown',
  device_type text not null default 'desktop' check (device_type in ('desktop', 'mobile', 'tablet')),
  language text not null default 'tr' check (language in ('tr', 'en')),
  theme text not null default 'pastel' check (theme in ('pastel', 'cyber')),
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  duration_sec integer not null default 0 check (duration_sec >= 0 and duration_sec <= 86400),
  screen_secs jsonb not null default '{}'::jsonb
);

create index if not exists idx_telemetry_sessions_last_seen
  on private.telemetry_sessions (last_seen_at desc);

create index if not exists idx_telemetry_sessions_user_seen
  on private.telemetry_sessions (user_id, last_seen_at desc)
  where user_id is not null;

create table if not exists private.telemetry_events (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  user_id uuid references auth.users (id) on delete set null,
  guest_id text,
  is_guest boolean not null default false,
  slot smallint check (slot is null or slot between 1 and 3),
  session_id uuid not null,
  event_type text not null,
  region_id text,
  species_id text,
  payload jsonb not null default '{}'::jsonb
);

create index if not exists idx_telemetry_events_created
  on private.telemetry_events (created_at desc);

create index if not exists idx_telemetry_events_type_time
  on private.telemetry_events (event_type, created_at desc);

create index if not exists idx_telemetry_events_user_time
  on private.telemetry_events (user_id, created_at desc)
  where user_id is not null;

create table if not exists private.telemetry_rate_limits (
  actor_key text not null,
  window_minute bigint not null,
  event_count integer not null default 0,
  primary key (actor_key, window_minute)
);

-- Lifetime rollups (tiny footprint, fast analytics even after 60-day raw purge)
create table if not exists private.daily_metrics (
  day date primary key,
  cloud_sessions integer not null default 0,
  guest_sessions integer not null default 0,
  total_play_sec bigint not null default 0,
  battles_total integer not null default 0,
  battles_won integer not null default 0,
  battles_lost integer not null default 0,
  battles_fled integer not null default 0,
  encounters_total integer not null default 0,
  catches_total integer not null default 0,
  shiny_encounters integer not null default 0,
  shiny_caught integer not null default 0,
  balls_thrown integer not null default 0,
  quests_accepted integer not null default 0,
  quests_completed integer not null default 0,
  quests_declined integer not null default 0,
  gacha_pulls integer not null default 0,
  gacha_daily_pulls integer not null default 0,
  gacha_legendary integer not null default 0,
  gacha_shiny integer not null default 0,
  gold_earned bigint not null default 0,
  gold_spent bigint not null default 0,
  drops_total integer not null default 0,
  eggs_hatched integer not null default 0,
  fishing_attempts integer not null default 0,
  camp_meals integer not null default 0,
  client_errors integer not null default 0
);

create table if not exists private.pokemon_usage_stats (
  species_id text primary key,
  starter_picks integer not null default 0,
  encountered integer not null default 0,
  caught integer not null default 0,
  ko_wild integer not null default 0,
  fled_wild integer not null default 0,
  shiny_seen integer not null default 0,
  shiny_caught integer not null default 0,
  battle_deployed integer not null default 0,
  battle_lead integer not null default 0,
  battle_wins integer not null default 0,
  gacha_pulled integer not null default 0,
  evolved_into integer not null default 0,
  released integer not null default 0,
  egg_hatched integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists private.skill_usage_stats (
  species_id text not null,
  move_id text not null,
  times_used bigint not null default 0,
  super_effective bigint not null default 0,
  crits bigint not null default 0,
  wins_used_in bigint not null default 0,
  shard_upgrades integer not null default 0,
  primary key (species_id, move_id)
);

create table if not exists private.item_flow_stats (
  item_key text primary key,
  thrown integer not null default 0,
  catch_success integer not null default 0,
  used_in_battle integer not null default 0,
  used_in_bag integer not null default 0,
  dropped_wild integer not null default 0,
  dropped_trainer integer not null default 0,
  dropped_boss integer not null default 0,
  dropped_penalty integer not null default 0,
  field_looted integer not null default 0,
  bought integer not null default 0,
  sold integer not null default 0,
  gold_spent bigint not null default 0,
  gold_earned bigint not null default 0
);

create table if not exists private.quest_stats (
  quest_id text primary key,
  archetype text not null default 'unknown',
  accepted integer not null default 0,
  completed integer not null default 0,
  declined integer not null default 0
);

create table if not exists private.battle_kind_stats (
  battle_kind text not null,
  region_id text not null,
  opponent_id text not null default '',
  total integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  flees integer not null default 0,
  catches integer not null default 0,
  total_turns bigint not null default 0,
  mega_uses integer not null default 0,
  bond_uses integer not null default 0,
  terrain_triggers integer not null default 0,
  primary key (battle_kind, region_id, opponent_id)
);

-- ============================================================================
-- 3. LIVE-OPS TABLES (public schema with strict RLS)
-- ============================================================================

create table if not exists public.game_announcements (
  id uuid primary key default gen_random_uuid(),
  title_tr text not null check (char_length(title_tr) between 1 and 120),
  body_tr text not null check (char_length(body_tr) between 1 and 500),
  title_en text not null default '' check (char_length(title_en) <= 120),
  body_en text not null default '' check (char_length(body_en) <= 500),
  severity text not null default 'info' check (severity in ('info', 'event', 'warning', 'maintenance')),
  is_active boolean not null default true,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_game_announcements_touch on public.game_announcements;
create trigger trg_game_announcements_touch
  before update on public.game_announcements
  for each row execute function public.touch_updated_at();

alter table public.game_announcements enable row level security;
revoke all on table public.game_announcements from anon, authenticated;
grant select on table public.game_announcements to anon, authenticated;

drop policy if exists announcements_select_active on public.game_announcements;
create policy announcements_select_active
  on public.game_announcements for select
  to anon, authenticated
  using (
    is_active = true
    and starts_at <= now()
    and (ends_at is null or ends_at > now())
  );

create table if not exists public.player_gifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  slot smallint check (slot is null or slot between 1 and 3),
  title text not null check (char_length(title) between 1 and 80),
  message text not null default '' check (char_length(message) <= 300),
  rewards jsonb not null,
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  claimed_slot smallint check (claimed_slot is null or claimed_slot between 1 and 3)
);

create index if not exists idx_player_gifts_user_created
  on public.player_gifts (user_id, created_at desc);

alter table public.player_gifts enable row level security;
revoke all on table public.player_gifts from anon, authenticated;
grant select on table public.player_gifts to authenticated;

drop policy if exists player_gifts_select_own on public.player_gifts;
create policy player_gifts_select_own
  on public.player_gifts for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 4. PLAYER GIFT CLAIM RPC (Server-Authoritative, Anti-Cheat Safe)
-- ============================================================================

create or replace function public.rpc_claim_player_gift(
  p_gift_id uuid,
  p_slot smallint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_gift public.player_gifts%rowtype;
  v_save public.game_saves%rowtype;
  v_inv jsonb;
  v_key text;
  v_add integer;
  v_cur integer;
  v_cap integer;
  v_next_rev integer;
  v_updated_at timestamptz;
  v_new_save jsonb;
  v_new_econ jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_slot is null or p_slot not between 1 and 3 then
    return jsonb_build_object('ok', false, 'error', 'invalid_slot');
  end if;

  select * into v_gift
  from public.player_gifts
  where id = p_gift_id and user_id = v_uid
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'gift_not_found');
  end if;
  if v_gift.claimed_at is not null then
    return jsonb_build_object('ok', false, 'error', 'already_claimed');
  end if;
  if v_gift.slot is not null and v_gift.slot <> p_slot then
    return jsonb_build_object('ok', false, 'error', 'wrong_slot');
  end if;

  select * into v_save
  from public.game_saves
  where user_id = v_uid and slot = p_slot
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'slot_not_found');
  end if;

  v_inv := private.normalize_inventory(coalesce(v_save.server_economy->'inventory', v_save.save_data->'inventory'));

  for v_key in select jsonb_object_keys(v_gift.rewards) loop
    if not (v_inv ? v_key) then
      continue;
    end if;
    v_add := private.safe_nonneg_int(v_gift.rewards->v_key, 0);
    if v_add <= 0 then
      continue;
    end if;
    v_cur := private.safe_nonneg_int(v_inv->v_key, 0);
    v_cap := case v_key
      when 'gold' then 2000000
      when 'masterball' then 50
      when 'evoCrystal' then 200
      when 'summonOrb' then 200
      when 'summonShard' then 3000
      else 999
    end;
    v_inv := jsonb_set(v_inv, array[v_key], to_jsonb(least(v_cap, v_cur + v_add)), true);
  end loop;

  v_next_rev := v_save.revision + 1;
  v_new_save := jsonb_set(v_save.save_data, '{inventory}', v_inv, true);
  v_new_econ := jsonb_set(coalesce(v_save.server_economy, '{}'::jsonb), '{inventory}', v_inv, true);

  update public.game_saves
  set save_data = v_new_save,
      server_economy = v_new_econ,
      revision = v_next_rev,
      last_verified_at = now()
  where id = v_save.id
  returning updated_at into v_updated_at;

  update public.player_gifts
  set claimed_at = now(),
      claimed_slot = p_slot
  where id = v_gift.id;

  insert into public.economy_ledger (user_id, slot, action, delta_gold, payload)
  values (
    v_uid,
    p_slot,
    'admin_gift_claim',
    private.safe_nonneg_int(v_gift.rewards->'gold', 0),
    jsonb_build_object('gift_id', v_gift.id, 'title', v_gift.title, 'rewards', v_gift.rewards)
  );

  return jsonb_build_object(
    'ok', true,
    'inventory', v_inv,
    'revision', v_next_rev,
    'updated_at', v_updated_at,
    'rewards', v_gift.rewards
  );
end;
$$;

-- ============================================================================
-- 5. TELEMETRY INGESTION RPC (Authenticated + Guest, Rate-Limited, Batched)
-- ============================================================================

create or replace function public.rpc_ingest_telemetry(
  p_session_id uuid,
  p_guest_id text default null,
  p_slot smallint default null,
  p_meta jsonb default '{}'::jsonb,
  p_events jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_is_guest boolean := (v_uid is null);
  v_guest text := nullif(left(trim(coalesce(p_guest_id, '')), 64), '');
  v_actor_key text;
  v_window bigint := floor(extract(epoch from now()) / 60.0)::bigint;
  v_limit integer := case when v_uid is null then 80 else 150 end;
  v_evt_count integer := 0;
  v_cur_count integer := 0;
  v_day date := (now() at time zone 'utc')::date;
  v_slot smallint := case when p_slot between 1 and 3 then p_slot else null end;
  v_version text := left(coalesce(p_meta->>'appVersion', 'unknown'), 24);
  v_device text := case when (p_meta->>'deviceType') in ('desktop','mobile','tablet') then p_meta->>'deviceType' else 'desktop' end;
  v_lang text := case when (p_meta->>'language') in ('tr','en') then p_meta->>'language' else 'tr' end;
  v_theme text := case when (p_meta->>'theme') in ('pastel','cyber') then p_meta->>'theme' else 'pastel' end;
  v_dur integer := least(86400, greatest(0, private.safe_nonneg_int(p_meta->'durationSec', 0)));
  v_delta_sec integer := least(600, greatest(0, private.safe_nonneg_int(p_meta->'deltaSec', 0)));
  v_screen_secs jsonb := case when jsonb_typeof(p_meta->'screenSecs') = 'object' then p_meta->'screenSecs' else '{}'::jsonb end;
  v_session_new boolean := false;
  v_evt jsonb;
  v_type text;
  v_region text;
  v_species text;
  v_payload jsonb;
  v_accepted integer := 0;
  v_bkind text;
  v_boutcome text;
  v_opp text;
  v_turns integer;
  v_gold_delta integer;
  v_move jsonb;
  v_ball jsonb;
  v_drop jsonb;
  v_mon text;
  v_lead text;
  v_q_action text;
  v_q_id text;
  v_q_arch text;
  v_item_key text;
  v_qty integer;
  v_pen boolean;
  v_p_action text;
  v_mini_kind text;
begin
  if p_session_id is null then
    return jsonb_build_object('ok', false, 'error', 'missing_session');
  end if;

  if v_is_guest then
    if v_guest is null or char_length(v_guest) < 8 then
      return jsonb_build_object('ok', false, 'error', 'missing_guest_id');
    end if;
    v_actor_key := 'g:' || v_guest;
  else
    v_guest := null;
    v_actor_key := 'u:' || v_uid::text;
  end if;

  if p_events is null or jsonb_typeof(p_events) <> 'array' then
    p_events := '[]'::jsonb;
  end if;
  v_evt_count := least(50, jsonb_array_length(p_events));

  -- Per-minute rate limit
  insert into private.telemetry_rate_limits (actor_key, window_minute, event_count)
  values (v_actor_key, v_window, greatest(1, v_evt_count))
  on conflict (actor_key, window_minute) do update set
    event_count = private.telemetry_rate_limits.event_count + excluded.event_count
  returning event_count into v_cur_count;

  if v_cur_count > v_limit then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- Opportunistic cleanup of stale rate-limit windows
  if (v_window % 5) = 0 then
    delete from private.telemetry_rate_limits where window_minute < v_window - 5;
  end if;

  -- Upsert session
  insert into private.telemetry_sessions (
    session_id, user_id, guest_id, is_guest, slot, app_version, device_type, language, theme, duration_sec, screen_secs, last_seen_at
  ) values (
    p_session_id, v_uid, v_guest, v_is_guest, v_slot, v_version, v_device, v_lang, v_theme, v_dur, v_screen_secs, now()
  )
  on conflict (session_id) do update set
    user_id = coalesce(private.telemetry_sessions.user_id, excluded.user_id),
    is_guest = case when coalesce(private.telemetry_sessions.user_id, excluded.user_id) is null then true else false end,
    slot = coalesce(excluded.slot, private.telemetry_sessions.slot),
    app_version = excluded.app_version,
    language = excluded.language,
    theme = excluded.theme,
    duration_sec = greatest(private.telemetry_sessions.duration_sec, excluded.duration_sec),
    screen_secs = case when excluded.screen_secs <> '{}'::jsonb then excluded.screen_secs else private.telemetry_sessions.screen_secs end,
    last_seen_at = now()
  returning (xmax = 0) into v_session_new;

  -- Ensure daily row exists & record session / playtime delta
  insert into private.daily_metrics (day, cloud_sessions, guest_sessions, total_play_sec)
  values (
    v_day,
    case when v_session_new and not v_is_guest then 1 else 0 end,
    case when v_session_new and v_is_guest then 1 else 0 end,
    v_delta_sec
  )
  on conflict (day) do update set
    cloud_sessions = private.daily_metrics.cloud_sessions + excluded.cloud_sessions,
    guest_sessions = private.daily_metrics.guest_sessions + excluded.guest_sessions,
    total_play_sec = private.daily_metrics.total_play_sec + excluded.total_play_sec;

  -- Process each event (up to 50)
  for v_evt in
    select elem from jsonb_array_elements(p_events) with ordinality as t(elem, ord)
    where ord <= 50
  loop
    if jsonb_typeof(v_evt) <> 'object' then
      continue;
    end if;

    v_type := left(coalesce(v_evt->>'type', ''), 40);
    if v_type not in (
      'session_start', 'session_end',
      'starter_picked', 'region_unlocked', 'badge_earned', 'milestone_claimed',
      'battle_end', 'catch_result', 'quest_event', 'pokemon_action',
      'minigame_event', 'shop_action', 'gacha_pull', 'item_use', 'client_error'
    ) then
      continue;
    end if;

    v_region := nullif(left(coalesce(v_evt->>'regionId', ''), 40), '');
    v_species := nullif(left(coalesce(v_evt->>'speciesId', ''), 48), '');
    v_payload := case when jsonb_typeof(v_evt->'payload') = 'object' then v_evt->'payload' else '{}'::jsonb end;

    -- Cap single event payload size at 4 KB
    if octet_length(v_payload::text) > 4096 then
      v_payload := jsonb_build_object('truncated', true);
    end if;

    insert into private.telemetry_events (
      user_id, guest_id, is_guest, slot, session_id, event_type, region_id, species_id, payload
    ) values (
      v_uid, v_guest, v_is_guest, v_slot, p_session_id, v_type, v_region, v_species, v_payload
    );
    v_accepted := v_accepted + 1;

    -- Update lifetime rollups
    if v_type = 'starter_picked' and v_species is not null then
      insert into private.pokemon_usage_stats (species_id, starter_picks, updated_at)
      values (v_species, 1, now())
      on conflict (species_id) do update set
        starter_picks = private.pokemon_usage_stats.starter_picks + 1,
        updated_at = now();

    elsif v_type = 'battle_end' then
      v_bkind := coalesce(nullif(left(v_payload->>'kind', 24), ''), 'wild');
      v_boutcome := coalesce(nullif(left(v_payload->>'outcome', 24), ''), 'win');
      v_opp := left(coalesce(v_payload->>'opponentId', ''), 64);
      v_turns := least(200, greatest(0, private.safe_nonneg_int(v_payload->'turns', 0)));
      v_gold_delta := least(50000, greatest(0, private.safe_nonneg_int(v_payload->'goldEarned', 0)));

      update private.daily_metrics set
        battles_total = battles_total + 1,
        battles_won = battles_won + case when v_boutcome in ('win', 'caught') then 1 else 0 end,
        battles_lost = battles_lost + case when v_boutcome = 'loss' then 1 else 0 end,
        battles_fled = battles_fled + case when v_boutcome = 'flee' then 1 else 0 end,
        encounters_total = encounters_total + case when v_bkind in ('wild', 'shrine') then 1 else 0 end,
        catches_total = catches_total + case when v_boutcome = 'caught' then 1 else 0 end,
        shiny_encounters = shiny_encounters + case when (v_payload->>'enemyShiny') = 'true' then 1 else 0 end,
        shiny_caught = shiny_caught + case when (v_payload->>'enemyShiny') = 'true' and v_boutcome = 'caught' then 1 else 0 end,
        gold_earned = gold_earned + v_gold_delta
      where day = v_day;

      insert into private.battle_kind_stats (
        battle_kind, region_id, opponent_id, total, wins, losses, flees, catches, total_turns, mega_uses, bond_uses, terrain_triggers
      ) values (
        v_bkind,
        coalesce(v_region, 'unknown'),
        v_opp,
        1,
        case when v_boutcome in ('win', 'caught') then 1 else 0 end,
        case when v_boutcome = 'loss' then 1 else 0 end,
        case when v_boutcome = 'flee' then 1 else 0 end,
        case when v_boutcome = 'caught' then 1 else 0 end,
        v_turns,
        case when (v_payload->>'megaUsed') = 'true' then 1 else 0 end,
        case when (v_payload->>'bondUsed') = 'true' then 1 else 0 end,
        least(10, private.safe_nonneg_int(v_payload->'terrainTriggers', 0))
      )
      on conflict (battle_kind, region_id, opponent_id) do update set
        total = private.battle_kind_stats.total + 1,
        wins = private.battle_kind_stats.wins + excluded.wins,
        losses = private.battle_kind_stats.losses + excluded.losses,
        flees = private.battle_kind_stats.flees + excluded.flees,
        catches = private.battle_kind_stats.catches + excluded.catches,
        total_turns = private.battle_kind_stats.total_turns + excluded.total_turns,
        mega_uses = private.battle_kind_stats.mega_uses + excluded.mega_uses,
        bond_uses = private.battle_kind_stats.bond_uses + excluded.bond_uses,
        terrain_triggers = private.battle_kind_stats.terrain_triggers + excluded.terrain_triggers;

      -- Wild target species encounter/catch/ko/flee stats
      if v_species is not null and v_bkind in ('wild', 'shrine') then
        insert into private.pokemon_usage_stats (
          species_id, encountered, caught, ko_wild, fled_wild, shiny_seen, shiny_caught, updated_at
        ) values (
          v_species,
          1,
          case when v_boutcome = 'caught' then 1 else 0 end,
          case when v_boutcome = 'win' then 1 else 0 end,
          case when v_boutcome = 'flee' then 1 else 0 end,
          case when (v_payload->>'enemyShiny') = 'true' then 1 else 0 end,
          case when (v_payload->>'enemyShiny') = 'true' and v_boutcome = 'caught' then 1 else 0 end,
          now()
        )
        on conflict (species_id) do update set
          encountered = private.pokemon_usage_stats.encountered + 1,
          caught = private.pokemon_usage_stats.caught + excluded.caught,
          ko_wild = private.pokemon_usage_stats.ko_wild + excluded.ko_wild,
          fled_wild = private.pokemon_usage_stats.fled_wild + excluded.fled_wild,
          shiny_seen = private.pokemon_usage_stats.shiny_seen + excluded.shiny_seen,
          shiny_caught = private.pokemon_usage_stats.shiny_caught + excluded.shiny_caught,
          updated_at = now();
      end if;

      -- Deployed player Pokemon
      v_lead := nullif(left(coalesce(v_payload->>'leadSpecies', ''), 48), '');
      if jsonb_typeof(v_payload->'deployed') = 'array' then
        for v_mon in select value from jsonb_array_elements_text(v_payload->'deployed') limit 6 loop
          v_mon := nullif(left(v_mon, 48), '');
          if v_mon is null then continue; end if;
          insert into private.pokemon_usage_stats (species_id, battle_deployed, battle_lead, battle_wins, updated_at)
          values (
            v_mon,
            1,
            case when v_mon = v_lead then 1 else 0 end,
            case when v_boutcome in ('win', 'caught') then 1 else 0 end,
            now()
          )
          on conflict (species_id) do update set
            battle_deployed = private.pokemon_usage_stats.battle_deployed + 1,
            battle_lead = private.pokemon_usage_stats.battle_lead + excluded.battle_lead,
            battle_wins = private.pokemon_usage_stats.battle_wins + excluded.battle_wins,
            updated_at = now();
        end loop;
      end if;

      -- Moves / Skills used in this battle
      if jsonb_typeof(v_payload->'movesUsed') = 'array' then
        for v_move in select elem from jsonb_array_elements(v_payload->'movesUsed') as elem limit 24 loop
          if jsonb_typeof(v_move) <> 'object' then continue; end if;
          v_mon := nullif(left(coalesce(v_move->>'speciesId', ''), 48), '');
          v_item_key := nullif(left(coalesce(v_move->>'moveId', ''), 64), '');
          v_qty := least(100, greatest(1, private.safe_nonneg_int(v_move->'count', 1)));
          if v_mon is null or v_item_key is null then continue; end if;
          insert into private.skill_usage_stats (species_id, move_id, times_used, super_effective, crits, wins_used_in)
          values (
            v_mon,
            v_item_key,
            v_qty,
            least(100, private.safe_nonneg_int(v_move->'superEff', 0)),
            least(100, private.safe_nonneg_int(v_move->'crits', 0)),
            case when v_boutcome in ('win', 'caught') then 1 else 0 end
          )
          on conflict (species_id, move_id) do update set
            times_used = private.skill_usage_stats.times_used + excluded.times_used,
            super_effective = private.skill_usage_stats.super_effective + excluded.super_effective,
            crits = private.skill_usage_stats.crits + excluded.crits,
            wins_used_in = private.skill_usage_stats.wins_used_in + excluded.wins_used_in;
        end loop;
      end if;

      -- Pokeballs thrown in this battle
      if jsonb_typeof(v_payload->'ballsThrown') = 'array' then
        for v_ball in select elem from jsonb_array_elements(v_payload->'ballsThrown') as elem limit 8 loop
          if jsonb_typeof(v_ball) <> 'object' then continue; end if;
          v_item_key := nullif(left(coalesce(v_ball->>'ball', ''), 32), '');
          v_qty := least(50, greatest(1, private.safe_nonneg_int(v_ball->'thrown', 1)));
          if v_item_key is null then continue; end if;
          update private.daily_metrics set balls_thrown = balls_thrown + v_qty where day = v_day;
          insert into private.item_flow_stats (item_key, thrown, catch_success)
          values (v_item_key, v_qty, least(v_qty, private.safe_nonneg_int(v_ball->'caught', 0)))
          on conflict (item_key) do update set
            thrown = private.item_flow_stats.thrown + excluded.thrown,
            catch_success = private.item_flow_stats.catch_success + excluded.catch_success;
        end loop;
      end if;

      -- Battle drops
      if jsonb_typeof(v_payload->'drops') = 'array' then
        for v_drop in select elem from jsonb_array_elements(v_payload->'drops') as elem limit 8 loop
          if jsonb_typeof(v_drop) <> 'object' then continue; end if;
          v_item_key := nullif(left(coalesce(v_drop->>'item', ''), 32), '');
          v_qty := least(50, greatest(1, private.safe_nonneg_int(v_drop->'qty', 1)));
          v_pen := (v_drop->>'penalty') = 'true';
          if v_item_key is null then continue; end if;
          update private.daily_metrics set drops_total = drops_total + v_qty where day = v_day;
          insert into private.item_flow_stats (item_key, dropped_wild, dropped_trainer, dropped_boss, dropped_penalty)
          values (
            v_item_key,
            case when v_bkind in ('wild', 'shrine') then v_qty else 0 end,
            case when v_bkind = 'trainer' then v_qty else 0 end,
            case when v_bkind in ('boss', 'tower') then v_qty else 0 end,
            case when v_pen then v_qty else 0 end
          )
          on conflict (item_key) do update set
            dropped_wild = private.item_flow_stats.dropped_wild + excluded.dropped_wild,
            dropped_trainer = private.item_flow_stats.dropped_trainer + excluded.dropped_trainer,
            dropped_boss = private.item_flow_stats.dropped_boss + excluded.dropped_boss,
            dropped_penalty = private.item_flow_stats.dropped_penalty + excluded.dropped_penalty;
        end loop;
      end if;

    elsif v_type = 'quest_event' then
      v_q_action := coalesce(v_payload->>'action', '');
      v_q_id := nullif(left(coalesce(v_payload->>'questId', ''), 64), '');
      v_q_arch := left(coalesce(v_payload->>'archetype', 'unknown'), 24);
      if v_q_id is not null and v_q_action in ('accept', 'complete', 'decline') then
        update private.daily_metrics set
          quests_accepted = quests_accepted + case when v_q_action = 'accept' then 1 else 0 end,
          quests_completed = quests_completed + case when v_q_action = 'complete' then 1 else 0 end,
          quests_declined = quests_declined + case when v_q_action = 'decline' then 1 else 0 end,
          gold_earned = gold_earned + least(20000, private.safe_nonneg_int(v_payload->'goldEarned', 0))
        where day = v_day;

        insert into private.quest_stats (quest_id, archetype, accepted, completed, declined)
        values (
          v_q_id,
          v_q_arch,
          case when v_q_action = 'accept' then 1 else 0 end,
          case when v_q_action = 'complete' then 1 else 0 end,
          case when v_q_action = 'decline' then 1 else 0 end
        )
        on conflict (quest_id) do update set
          archetype = case when excluded.archetype <> 'unknown' then excluded.archetype else private.quest_stats.archetype end,
          accepted = private.quest_stats.accepted + excluded.accepted,
          completed = private.quest_stats.completed + excluded.completed,
          declined = private.quest_stats.declined + excluded.declined;
      end if;

    elsif v_type = 'pokemon_action' then
      v_p_action := coalesce(v_payload->>'action', '');
      if v_p_action = 'evolve' and v_species is not null then
        insert into private.pokemon_usage_stats (species_id, evolved_into, updated_at)
        values (v_species, 1, now())
        on conflict (species_id) do update set
          evolved_into = private.pokemon_usage_stats.evolved_into + 1,
          updated_at = now();
      elsif v_p_action = 'release' and v_species is not null then
        insert into private.pokemon_usage_stats (species_id, released, updated_at)
        values (v_species, 1, now())
        on conflict (species_id) do update set
          released = private.pokemon_usage_stats.released + 1,
          updated_at = now();
      elsif v_p_action = 'skill_upgrade' and v_species is not null then
        v_item_key := nullif(left(coalesce(v_payload->>'moveId', ''), 64), '');
        if v_item_key is not null then
          insert into private.skill_usage_stats (species_id, move_id, shard_upgrades)
          values (v_species, v_item_key, 1)
          on conflict (species_id, move_id) do update set
            shard_upgrades = private.skill_usage_stats.shard_upgrades + 1;
        end if;
      end if;

    elsif v_type = 'item_use' then
      v_item_key := nullif(left(coalesce(v_payload->>'item', ''), 32), '');
      v_qty := least(50, greatest(1, private.safe_nonneg_int(v_payload->'qty', 1)));
      if v_item_key is not null then
        insert into private.item_flow_stats (item_key, used_in_battle, used_in_bag)
        values (
          v_item_key,
          case when (v_payload->>'context') = 'battle' then v_qty else 0 end,
          case when (v_payload->>'context') <> 'battle' then v_qty else 0 end
        )
        on conflict (item_key) do update set
          used_in_battle = private.item_flow_stats.used_in_battle + excluded.used_in_battle,
          used_in_bag = private.item_flow_stats.used_in_bag + excluded.used_in_bag;
      end if;

    elsif v_type = 'shop_action' then
      v_item_key := nullif(left(coalesce(v_payload->>'item', ''), 32), '');
      v_qty := least(99, greatest(1, private.safe_nonneg_int(v_payload->'qty', 1)));
      v_gold_delta := least(500000, private.safe_nonneg_int(v_payload->'gold', 0));
      if v_item_key is not null then
        if (v_payload->>'action') = 'buy' then
          update private.daily_metrics set gold_spent = gold_spent + v_gold_delta where day = v_day;
          insert into private.item_flow_stats (item_key, bought, gold_spent)
          values (v_item_key, v_qty, v_gold_delta)
          on conflict (item_key) do update set
            bought = private.item_flow_stats.bought + excluded.bought,
            gold_spent = private.item_flow_stats.gold_spent + excluded.gold_spent;
        elsif (v_payload->>'action') = 'sell' then
          update private.daily_metrics set gold_earned = gold_earned + v_gold_delta where day = v_day;
          insert into private.item_flow_stats (item_key, sold, gold_earned)
          values (v_item_key, v_qty, v_gold_delta)
          on conflict (item_key) do update set
            sold = private.item_flow_stats.sold + excluded.sold,
            gold_earned = private.item_flow_stats.gold_earned + excluded.gold_earned;
        end if;
      end if;

    elsif v_type = 'gacha_pull' then
      v_qty := least(10, greatest(1, private.safe_nonneg_int(v_payload->'count', 1)));
      update private.daily_metrics set
        gacha_pulls = gacha_pulls + v_qty,
        gacha_daily_pulls = gacha_daily_pulls + case when (v_payload->>'daily') = 'true' then 1 else 0 end,
        gacha_legendary = gacha_legendary + least(10, private.safe_nonneg_int(v_payload->'legendaryCount', 0)),
        gacha_shiny = gacha_shiny + least(10, private.safe_nonneg_int(v_payload->'shinyCount', 0)),
        gold_spent = gold_spent + least(50000, private.safe_nonneg_int(v_payload->'goldSpent', 0))
      where day = v_day;

      if jsonb_typeof(v_payload->'species') = 'array' then
        for v_mon in select value from jsonb_array_elements_text(v_payload->'species') limit 10 loop
          v_mon := nullif(left(v_mon, 48), '');
          if v_mon is null then continue; end if;
          insert into private.pokemon_usage_stats (species_id, gacha_pulled, updated_at)
          values (v_mon, 1, now())
          on conflict (species_id) do update set
            gacha_pulled = private.pokemon_usage_stats.gacha_pulled + 1,
            updated_at = now();
        end loop;
      end if;

    elsif v_type = 'minigame_event' then
      v_mini_kind := coalesce(v_payload->>'kind', '');
      if v_mini_kind = 'fishing' then
        update private.daily_metrics set fishing_attempts = fishing_attempts + 1 where day = v_day;
      elsif v_mini_kind = 'camp_meal' then
        update private.daily_metrics set camp_meals = camp_meals + 1 where day = v_day;
      elsif v_mini_kind = 'egg_hatch' then
        update private.daily_metrics set eggs_hatched = eggs_hatched + 1 where day = v_day;
        if v_species is not null then
          insert into private.pokemon_usage_stats (species_id, egg_hatched, updated_at)
          values (v_species, 1, now())
          on conflict (species_id) do update set
            egg_hatched = private.pokemon_usage_stats.egg_hatched + 1,
            updated_at = now();
        end if;
      elsif v_mini_kind = 'field_loot' then
        v_item_key := nullif(left(coalesce(v_payload->>'item', ''), 32), '');
        v_qty := least(20, greatest(1, private.safe_nonneg_int(v_payload->'qty', 1)));
        if v_item_key is not null then
          insert into private.item_flow_stats (item_key, field_looted)
          values (v_item_key, v_qty)
          on conflict (item_key) do update set
            field_looted = private.item_flow_stats.field_looted + excluded.field_looted;
        end if;
      end if;

    elsif v_type = 'client_error' then
      update private.daily_metrics set client_errors = client_errors + 1 where day = v_day;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'accepted', v_accepted);
end;
$$;

-- ============================================================================
-- 6. ADMIN READ RPCs (ALL guarded by private.is_admin() on Line 1)
-- ============================================================================

create or replace function public.rpc_admin_check_access()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_is_admin boolean := private.is_admin();
  v_email text;
  v_username text;
begin
  if not v_is_admin then
    if v_uid is not null then
      perform private.log_admin_audit('access_denied', false, null, jsonb_build_object('source', 'check_access'));
    end if;
    return jsonb_build_object('is_admin', false);
  end if;

  select u.email, p.username into v_email, v_username
  from auth.users u
  left join public.profiles p on p.id = u.id
  where u.id = v_uid;

  perform private.log_admin_audit('access_granted', true, null, jsonb_build_object('source', 'check_access'));

  return jsonb_build_object(
    'is_admin', true,
    'user_id', v_uid,
    'email', v_email,
    'username', coalesce(v_username, 'admin'),
    'role', 'super_admin'
  );
end;
$$;

create or replace function public.rpc_admin_overview(p_days integer default 30)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days integer := least(365, greatest(1, coalesce(p_days, 30)));
  v_since timestamptz := now() - make_interval(days => v_days);
  v_since_day date := (now() at time zone 'utc')::date - (v_days - 1);
  v_kpis jsonb;
  v_daily jsonb;
  v_funnel jsonb;
  v_splits jsonb;
  v_storage jsonb;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'totalUsers', (select count(*) from auth.users),
    'totalProfiles', (select count(*) from public.profiles),
    'totalSlots', (select count(*) from public.game_saves),
    'flaggedSlots', (select count(*) from public.game_saves where is_flagged = true),
    'dau', (select count(distinct coalesce(user_id::text, guest_id)) from private.telemetry_sessions where last_seen_at >= now() - interval '24 hours'),
    'wau', (select count(distinct coalesce(user_id::text, guest_id)) from private.telemetry_sessions where last_seen_at >= now() - interval '7 days'),
    'mau', (select count(distinct coalesce(user_id::text, guest_id)) from private.telemetry_sessions where last_seen_at >= now() - interval '30 days'),
    'cloudSessions', (select count(*) from private.telemetry_sessions where is_guest = false and started_at >= v_since),
    'guestSessions', (select count(*) from private.telemetry_sessions where is_guest = true and started_at >= v_since),
    'avgSessionSec', coalesce((select round(avg(duration_sec))::integer from private.telemetry_sessions where started_at >= v_since and duration_sec > 0), 0),
    'totalPlaytimeMs', coalesce((select sum(coalesce((summary->>'playtimeMs')::bigint, 0)) from public.game_saves), 0),
    'battlesTotal', coalesce((select sum(battles_total) from private.daily_metrics where day >= v_since_day), 0),
    'catchesTotal', coalesce((select sum(catches_total) from private.daily_metrics where day >= v_since_day), 0),
    'gachaPulls', coalesce((select sum(gacha_pulls) from private.daily_metrics where day >= v_since_day), 0),
    'questsCompleted', coalesce((select sum(quests_completed) from private.daily_metrics where day >= v_since_day), 0),
    'errors24h', (select count(*) from private.telemetry_events where event_type = 'client_error' and created_at >= now() - interval '24 hours'),
    'anticheat24h', (select count(*) from private.anti_cheat_events where created_at >= now() - interval '24 hours'),
    'activeAnnouncements', (select count(*) from public.game_announcements where is_active = true and (ends_at is null or ends_at > now()))
  ) into v_kpis;

  select coalesce(jsonb_agg(row_to_json(d) order by d.day asc), '[]'::jsonb)
  into v_daily
  from (
    select day, cloud_sessions, guest_sessions, total_play_sec,
           battles_total, battles_won, battles_lost, catches_total,
           balls_thrown, quests_completed, gacha_pulls, gold_earned, gold_spent, client_errors
    from private.daily_metrics
    where day >= v_since_day
  ) d;

  select jsonb_build_object(
    'registered', (select count(*) from auth.users),
    'createdSlot', (select count(distinct user_id) from public.game_saves),
    'caught3Plus', (select count(distinct user_id) from public.game_saves where coalesce((select count(*) from jsonb_each_text(save_data->'pokedex') where value = 'caught'), 0) >= 3),
    'badge1', (select count(distinct user_id) from public.game_saves where coalesce((summary->>'badgesCount')::integer, 0) >= 1),
    'badge3', (select count(distinct user_id) from public.game_saves where coalesce((summary->>'badgesCount')::integer, 0) >= 3),
    'badge6', (select count(distinct user_id) from public.game_saves where coalesce((summary->>'badgesCount')::integer, 0) >= 6),
    'apexTower', (select count(distinct user_id) from public.game_saves where private.safe_nonneg_int(save_data->'tower'->'bestFloor', 0) >= 1)
  ) into v_funnel;

  select jsonb_build_object(
    'devices', coalesce((select jsonb_object_agg(device_type, cnt) from (select device_type, count(*) as cnt from private.telemetry_sessions where started_at >= v_since group by device_type) t), '{}'::jsonb),
    'languages', coalesce((select jsonb_object_agg(language, cnt) from (select language, count(*) as cnt from private.telemetry_sessions where started_at >= v_since group by language) t), '{}'::jsonb),
    'themes', coalesce((select jsonb_object_agg(theme, cnt) from (select theme, count(*) as cnt from private.telemetry_sessions where started_at >= v_since group by theme) t), '{}'::jsonb)
  ) into v_splits;

  select jsonb_build_object(
    'rawEvents', (select count(*) from private.telemetry_events),
    'sessions', (select count(*) from private.telemetry_sessions),
    'economyLedger', (select count(*) from public.economy_ledger),
    'dbSizeMb', round((pg_database_size(current_database())::numeric / 1048576.0), 2)
  ) into v_storage;

  return jsonb_build_object(
    'kpis', v_kpis,
    'daily', v_daily,
    'funnel', v_funnel,
    'splits', v_splits,
    'storage', v_storage
  );
end;
$$;

create or replace function public.rpc_admin_players(
  p_search text default '',
  p_filter text default 'all',
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q text := lower(trim(coalesce(p_search, '')));
  v_lim integer := least(100, greatest(1, coalesce(p_limit, 50)));
  v_off integer := greatest(0, coalesce(p_offset, 0));
  v_rows jsonb;
  v_total integer;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  with base as (
    select
      u.id as user_id,
      u.email,
      coalesce(p.username, 'trainer') as username,
      coalesce(p.language, 'tr') as language,
      coalesce(p.theme, 'pastel') as theme,
      u.created_at,
      u.last_sign_in_at,
      coalesce(s.slot_count, 0) as slot_count,
      coalesce(s.max_level, 0) as max_trainer_level,
      coalesce(s.max_badges, 0) as max_badges,
      coalesce(s.total_playtime_ms, 0) as total_playtime_ms,
      coalesce(s.any_flagged, false) as is_flagged,
      coalesce(s.trainer_names, '{}'::text[]) as trainer_names,
      s.last_save_at,
      coalesce(ts.session_count, 0) as session_count,
      ts.last_seen_at,
      coalesce(ac.ac_count, 0) as anticheat_count,
      exists (select 1 from private.admin_users au where au.user_id = u.id) as is_admin
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join lateral (
      select
        count(*)::integer as slot_count,
        max(coalesce((summary->>'trainerLevel')::integer, 1)) as max_level,
        max(coalesce((summary->>'badgesCount')::integer, 0)) as max_badges,
        sum(coalesce((summary->>'playtimeMs')::bigint, 0)) as total_playtime_ms,
        bool_or(is_flagged) as any_flagged,
        array_agg(coalesce(summary->>'trainerName', 'Eğitmen') order by slot) as trainer_names,
        max(updated_at) as last_save_at
      from public.game_saves gs
      where gs.user_id = u.id
    ) s on true
    left join lateral (
      select count(*)::integer as session_count, max(last_seen_at) as last_seen_at
      from private.telemetry_sessions t
      where t.user_id = u.id
    ) ts on true
    left join lateral (
      select count(*)::integer as ac_count
      from private.anti_cheat_events e
      where e.user_id = u.id
    ) ac on true
  ),
  filtered as (
    select * from base
    where (
      v_q = ''
      or lower(coalesce(email, '')) like '%' || v_q || '%'
      or lower(coalesce(username, '')) like '%' || v_q || '%'
      or exists (select 1 from unnest(trainer_names) tn where lower(tn) like '%' || v_q || '%')
    )
    and (
      p_filter = 'all'
      or (p_filter = 'flagged' and (is_flagged = true or anticheat_count > 0))
      or (p_filter = 'active7d' and coalesce(last_seen_at, last_save_at, last_sign_in_at) >= now() - interval '7 days')
      or (p_filter = 'nosave' and slot_count = 0)
    )
  )
  select
    (select count(*)::integer from filtered),
    coalesce((
      select jsonb_agg(row_to_json(r))
      from (
        select * from filtered
        order by coalesce(last_seen_at, last_save_at, last_sign_in_at, created_at) desc nulls last
        limit v_lim offset v_off
      ) r
    ), '[]'::jsonb)
  into v_total, v_rows;

  return jsonb_build_object('total', v_total, 'players', v_rows);
end;
$$;

create or replace function public.rpc_admin_player_detail(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user jsonb;
  v_slots jsonb;
  v_events jsonb;
  v_ledger jsonb;
  v_anticheat jsonb;
  v_gifts jsonb;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'user_id', u.id,
    'email', u.email,
    'email_confirmed_at', u.email_confirmed_at,
    'created_at', u.created_at,
    'last_sign_in_at', u.last_sign_in_at,
    'username', coalesce(p.username, 'trainer'),
    'language', coalesce(p.language, 'tr'),
    'theme', coalesce(p.theme, 'pastel'),
    'sessions_count', (select count(*) from private.telemetry_sessions where user_id = u.id),
    'total_session_sec', coalesce((select sum(duration_sec) from private.telemetry_sessions where user_id = u.id), 0)
  ) into v_user
  from auth.users u
  left join public.profiles p on p.id = u.id
  where u.id = p_user_id;

  if v_user is null then
    return jsonb_build_object('found', false);
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'slot', gs.slot,
      'revision', gs.revision,
      'updated_at', gs.updated_at,
      'is_flagged', gs.is_flagged,
      'flag_reason', gs.flag_reason,
      'summary', gs.summary,
      'regionId', gs.save_data->>'regionId',
      'badges', coalesce(gs.save_data->'badges', '[]'::jsonb),
      'inventory', coalesce(gs.save_data->'inventory', '{}'::jsonb),
      'gacha', coalesce(gs.save_data->'gacha', '{}'::jsonb),
      'tower', coalesce(gs.save_data->'tower', '{}'::jsonb),
      'fishingBestChain', private.safe_nonneg_int(gs.save_data->'fishingBestChain', 0),
      'eggsHatched', private.safe_nonneg_int(gs.save_data->'eggsHatched', 0),
      'winStreak', private.safe_nonneg_int(gs.save_data->'winStreak', 0),
      'totalWins', private.safe_nonneg_int(gs.save_data->'trainerProfile'->'totalWins', 0),
      'pokedexSeen', (select count(*) from jsonb_each_text(coalesce(gs.save_data->'pokedex', '{}'::jsonb))),
      'pokedexCaught', (select count(*) from jsonb_each_text(coalesce(gs.save_data->'pokedex', '{}'::jsonb)) where value = 'caught'),
      'questsCompleted', (
        select count(*)
        from jsonb_each(coalesce(gs.save_data->'journal'->'entries', '{}'::jsonb))
        where (value->>'finished') = 'true'
      ),
      'defeatedTrainers', jsonb_array_length(coalesce(gs.save_data->'defeatedNpcIds', '[]'::jsonb)),
      'pcCount', jsonb_array_length(coalesce(gs.save_data->'pcBox', '[]'::jsonb)),
      'party', coalesce((
        select jsonb_agg(jsonb_build_object(
          'speciesId', m->>'speciesId',
          'name', m->>'name',
          'level', private.safe_nonneg_int(m->'level', 1),
          'shiny', coalesce((m->>'shiny')::boolean, false),
          'moves', coalesce((select jsonb_agg(mv->>'id') from jsonb_array_elements(coalesce(m->'moves', '[]'::jsonb)) mv), '[]'::jsonb)
        ))
        from jsonb_array_elements(coalesce(gs.save_data->'party', '[]'::jsonb)) m
      ), '[]'::jsonb),
      'topPc', coalesce((
        select jsonb_agg(row_to_json(pm))
        from (
          select
            m->>'speciesId' as "speciesId",
            m->>'name' as name,
            private.safe_nonneg_int(m->'level', 1) as level,
            coalesce((m->>'shiny')::boolean, false) as shiny
          from jsonb_array_elements(coalesce(gs.save_data->'pcBox', '[]'::jsonb)) m
          order by coalesce((m->>'shiny')::boolean, false) desc, private.safe_nonneg_int(m->'level', 1) desc
          limit 24
        ) pm
      ), '[]'::jsonb)
    ) order by gs.slot asc
  ), '[]'::jsonb)
  into v_slots
  from public.game_saves gs
  where gs.user_id = p_user_id;

  select coalesce(jsonb_agg(row_to_json(e)), '[]'::jsonb) into v_events
  from (
    select id, created_at, slot, event_type, region_id, species_id, payload
    from private.telemetry_events
    where user_id = p_user_id
    order by created_at desc
    limit 50
  ) e;

  select coalesce(jsonb_agg(row_to_json(l)), '[]'::jsonb) into v_ledger
  from (
    select id, created_at, slot, action, delta_gold, payload
    from public.economy_ledger
    where user_id = p_user_id
    order by created_at desc
    limit 50
  ) l;

  select coalesce(jsonb_agg(row_to_json(a)), '[]'::jsonb) into v_anticheat
  from (
    select id, created_at, slot, severity, code, details
    from private.anti_cheat_events
    where user_id = p_user_id
    order by created_at desc
    limit 50
  ) a;

  select coalesce(jsonb_agg(row_to_json(g)), '[]'::jsonb) into v_gifts
  from (
    select id, slot, title, message, rewards, created_at, claimed_at, claimed_slot
    from public.player_gifts
    where user_id = p_user_id
    order by created_at desc
    limit 20
  ) g;

  return jsonb_build_object(
    'found', true,
    'user', v_user,
    'slots', v_slots,
    'events', v_events,
    'ledger', v_ledger,
    'anticheat', v_anticheat,
    'gifts', v_gifts
  );
end;
$$;

create or replace function public.rpc_admin_pokemon_and_skills(
  p_species_filter text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sp text := lower(trim(coalesce(p_species_filter, '')));
  v_starters jsonb;
  v_top_pokemon jsonb;
  v_party_meta jsonb;
  v_top_skills jsonb;
  v_species_skills jsonb;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(row_to_json(s)), '[]'::jsonb) into v_starters
  from (
    select species_id, starter_picks
    from private.pokemon_usage_stats
    where starter_picks > 0
    order by starter_picks desc
    limit 30
  ) s;

  select coalesce(jsonb_agg(row_to_json(p)), '[]'::jsonb) into v_top_pokemon
  from (
    select species_id, starter_picks, encountered, caught, ko_wild, fled_wild,
           shiny_seen, shiny_caught, battle_deployed, battle_lead, battle_wins,
           gacha_pulled, evolved_into, released, egg_hatched
    from private.pokemon_usage_stats
    where v_sp = '' or lower(species_id) like '%' || v_sp || '%'
    order by (caught + battle_deployed + encountered + gacha_pulled + starter_picks) desc
    limit 60
  ) p;

  -- Live active party + PC ownership snapshot across all cloud saves
  select coalesce(jsonb_agg(row_to_json(pm)), '[]'::jsonb) into v_party_meta
  from (
    select
      m->>'speciesId' as species_id,
      count(*)::integer as in_parties,
      round(avg(private.safe_nonneg_int(m->'level', 1)), 1) as avg_level,
      sum(case when coalesce((m->>'shiny')::boolean, false) then 1 else 0 end)::integer as shiny_count
    from public.game_saves gs,
         jsonb_array_elements(coalesce(gs.save_data->'party', '[]'::jsonb)) m
    group by m->>'speciesId'
    order by in_parties desc, avg_level desc
    limit 30
  ) pm;

  select coalesce(jsonb_agg(row_to_json(sk)), '[]'::jsonb) into v_top_skills
  from (
    select
      move_id,
      sum(times_used)::bigint as times_used,
      sum(super_effective)::bigint as super_effective,
      sum(crits)::bigint as crits,
      sum(wins_used_in)::bigint as wins_used_in,
      sum(shard_upgrades)::integer as shard_upgrades,
      count(distinct species_id)::integer as species_count
    from private.skill_usage_stats
    group by move_id
    order by times_used desc, shard_upgrades desc
    limit 50
  ) sk;

  select coalesce(jsonb_agg(row_to_json(ssk)), '[]'::jsonb) into v_species_skills
  from (
    select species_id, move_id, times_used, super_effective, crits, wins_used_in, shard_upgrades
    from private.skill_usage_stats
    where v_sp = '' or lower(species_id) like '%' || v_sp || '%' or lower(move_id) like '%' || v_sp || '%'
    order by times_used desc, shard_upgrades desc
    limit 60
  ) ssk;

  return jsonb_build_object(
    'starters', v_starters,
    'pokemon', v_top_pokemon,
    'livePartyMeta', v_party_meta,
    'topSkills', v_top_skills,
    'speciesSkills', v_species_skills
  );
end;
$$;

create or replace function public.rpc_admin_battles_drops_balls(p_days integer default 30)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days integer := least(365, greatest(1, coalesce(p_days, 30)));
  v_since timestamptz := now() - make_interval(days => v_days);
  v_battles jsonb;
  v_bosses jsonb;
  v_balls jsonb;
  v_items jsonb;
  v_minigames jsonb;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(row_to_json(b)), '[]'::jsonb) into v_battles
  from (
    select battle_kind, region_id,
           sum(total)::integer as total,
           sum(wins)::integer as wins,
           sum(losses)::integer as losses,
           sum(flees)::integer as flees,
           sum(catches)::integer as catches,
           sum(total_turns)::bigint as total_turns,
           sum(mega_uses)::integer as mega_uses,
           sum(bond_uses)::integer as bond_uses,
           sum(terrain_triggers)::integer as terrain_triggers
    from private.battle_kind_stats
    group by battle_kind, region_id
    order by total desc
  ) b;

  select coalesce(jsonb_agg(row_to_json(bo)), '[]'::jsonb) into v_bosses
  from (
    select battle_kind, region_id, opponent_id, total, wins, losses, flees, total_turns
    from private.battle_kind_stats
    where opponent_id <> ''
    order by total desc
    limit 40
  ) bo;

  select coalesce(jsonb_agg(row_to_json(bl)), '[]'::jsonb) into v_balls
  from (
    select item_key, thrown, catch_success, bought, dropped_wild, dropped_trainer, dropped_boss, field_looted
    from private.item_flow_stats
    where item_key in ('pokeball', 'greatball', 'ultraball', 'masterball')
    order by thrown desc
  ) bl;

  select coalesce(jsonb_agg(row_to_json(it)), '[]'::jsonb) into v_items
  from (
    select item_key, thrown, catch_success, used_in_battle, used_in_bag,
           dropped_wild, dropped_trainer, dropped_boss, dropped_penalty,
           field_looted, bought, sold, gold_spent, gold_earned
    from private.item_flow_stats
    order by (dropped_wild + dropped_trainer + dropped_boss + field_looted + bought + used_in_battle + used_in_bag) desc
  ) it;

  select jsonb_build_object(
    'fishingGrades', coalesce((
      select jsonb_object_agg(grade, cnt)
      from (
        select coalesce(payload->>'grade', 'unknown') as grade, count(*)::integer as cnt
        from private.telemetry_events
        where event_type = 'minigame_event' and payload->>'kind' = 'fishing' and created_at >= v_since
        group by payload->>'grade'
      ) f
    ), '{}'::jsonb),
    'campRecipes', coalesce((
      select jsonb_agg(row_to_json(c))
      from (
        select coalesce(payload->>'recipeId', 'unknown') as recipe_id, count(*)::integer as cnt
        from private.telemetry_events
        where event_type = 'minigame_event' and payload->>'kind' = 'camp_meal' and created_at >= v_since
        group by payload->>'recipeId'
        order by cnt desc
      ) c
    ), '[]'::jsonb),
    'eggsHatched', (
      select count(*)::integer
      from private.telemetry_events
      where event_type = 'minigame_event' and payload->>'kind' = 'egg_hatch' and created_at >= v_since
    )
  ) into v_minigames;

  return jsonb_build_object(
    'battles', v_battles,
    'opponents', v_bosses,
    'balls', v_balls,
    'items', v_items,
    'minigames', v_minigames
  );
end;
$$;

create or replace function public.rpc_admin_economy_gacha(p_days integer default 30)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days integer := least(365, greatest(1, coalesce(p_days, 30)));
  v_since timestamptz := now() - make_interval(days => v_days);
  v_gacha_summary jsonb;
  v_rarity_dist jsonb;
  v_pinned_dist jsonb;
  v_shop_ledger jsonb;
  v_wealth jsonb;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- Authoritative server economy_ledger breakdown for Gacha
  select jsonb_build_object(
    'totalTransactions', count(*)::integer,
    'totalPulls', coalesce(sum(private.safe_nonneg_int(payload->'count', 1)), 0)::integer,
    'dailyPulls', sum(case when (payload->>'daily') = 'true' then 1 else 0 end)::integer,
    'goldPulls', sum(case when payload->>'payment' = 'gold' and coalesce(payload->>'daily','false') <> 'true' then private.safe_nonneg_int(payload->'count', 1) else 0 end)::integer,
    'crystalPulls', sum(case when payload->>'payment' = 'crystal' then private.safe_nonneg_int(payload->'count', 1) else 0 end)::integer,
    'orbPulls', sum(case when payload->>'payment' = 'orb' then private.safe_nonneg_int(payload->'count', 1) else 0 end)::integer,
    'tenPullPacks', sum(case when private.safe_nonneg_int(payload->'count', 1) = 10 then 1 else 0 end)::integer,
    'goldSpent', coalesce(sum(abs(least(0, delta_gold))), 0)::bigint
  ) into v_gacha_summary
  from public.economy_ledger
  where action = 'gacha_pull' and created_at >= v_since;

  select coalesce(jsonb_object_agg(rarity, jsonb_build_object('count', cnt, 'shiny', sh)), '{}'::jsonb)
  into v_rarity_dist
  from (
    select
      coalesce(p->>'rarity', 'Common') as rarity,
      count(*)::integer as cnt,
      sum(case when coalesce((p->>'shiny')::boolean, false) then 1 else 0 end)::integer as sh
    from public.economy_ledger l,
         jsonb_array_elements(coalesce(l.payload->'pulls', '[]'::jsonb)) p
    where l.action = 'gacha_pull' and l.created_at >= v_since
    group by p->>'rarity'
  ) r;

  select coalesce(jsonb_agg(row_to_json(pt)), '[]'::jsonb) into v_pinned_dist
  from (
    select coalesce(payload->>'pinned_type', 'none') as pinned_type, count(*)::integer as cnt
    from public.economy_ledger
    where action = 'gacha_pull' and created_at >= v_since
    group by payload->>'pinned_type'
    order by cnt desc
  ) pt;

  select coalesce(jsonb_agg(row_to_json(sl)), '[]'::jsonb) into v_shop_ledger
  from (
    select
      action,
      coalesce(payload->>'item', '-') as item_key,
      count(*)::integer as tx_count,
      sum(coalesce(private.safe_nonneg_int(payload->'count', 1), 1))::integer as qty_total,
      sum(delta_gold)::bigint as net_gold
    from public.economy_ledger
    where action in ('shop_buy', 'shop_sell', 'craft_orb', 'admin_gift_claim')
      and created_at >= v_since
    group by action, payload->>'item'
    order by tx_count desc
    limit 40
  ) sl;

  select jsonb_build_object(
    'avgGold', coalesce(round(avg(private.safe_nonneg_int(save_data->'inventory'->'gold', 0)))::integer, 0),
    'maxGold', coalesce(max(private.safe_nonneg_int(save_data->'inventory'->'gold', 0)), 0),
    'totalGoldCirculating', coalesce(sum(private.safe_nonneg_int(save_data->'inventory'->'gold', 0)), 0)::bigint,
    'totalEvoCrystals', coalesce(sum(private.safe_nonneg_int(save_data->'inventory'->'evoCrystal', 0)), 0)::integer,
    'totalSummonOrbs', coalesce(sum(private.safe_nonneg_int(save_data->'inventory'->'summonOrb', 0)), 0)::integer,
    'totalMasterballs', coalesce(sum(private.safe_nonneg_int(save_data->'inventory'->'masterball', 0)), 0)::integer
  ) into v_wealth
  from public.game_saves;

  return jsonb_build_object(
    'gachaSummary', v_gacha_summary,
    'rarityDist', v_rarity_dist,
    'pinnedDist', v_pinned_dist,
    'shopLedger', v_shop_ledger,
    'wealth', v_wealth
  );
end;
$$;

create or replace function public.rpc_admin_quests_world()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quests jsonb;
  v_archetypes jsonb;
  v_regions jsonb;
  v_participation jsonb;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(row_to_json(q)), '[]'::jsonb) into v_quests
  from (
    select quest_id, archetype, accepted, completed, declined
    from private.quest_stats
    order by (accepted + completed + declined) desc
    limit 60
  ) q;

  select coalesce(jsonb_agg(row_to_json(a)), '[]'::jsonb) into v_archetypes
  from (
    select archetype,
           sum(accepted)::integer as accepted,
           sum(completed)::integer as completed,
           sum(declined)::integer as declined
    from private.quest_stats
    group by archetype
    order by accepted desc
  ) a;

  select coalesce(jsonb_agg(row_to_json(rg)), '[]'::jsonb) into v_regions
  from (
    select
      coalesce(save_data->>'regionId', 'verdant-meadow') as region_id,
      count(*)::integer as active_slots
    from public.game_saves
    group by save_data->>'regionId'
    order by active_slots desc
  ) rg;

  select jsonb_build_object(
    'totalSlots', count(*)::integer,
    'slotsWithCompletedQuests', sum(case when (
      select count(*) from jsonb_each(coalesce(save_data->'journal'->'entries', '{}'::jsonb)) where (value->>'finished') = 'true'
    ) > 0 then 1 else 0 end)::integer,
    'avgCompletedPerSlot', coalesce(round(avg((
      select count(*) from jsonb_each(coalesce(save_data->'journal'->'entries', '{}'::jsonb)) where (value->>'finished') = 'true'
    )), 2), 0),
    'totalCompletedAcrossSaves', coalesce(sum((
      select count(*) from jsonb_each(coalesce(save_data->'journal'->'entries', '{}'::jsonb)) where (value->>'finished') = 'true'
    )), 0)::integer
  ) into v_participation
  from public.game_saves;

  return jsonb_build_object(
    'quests', v_quests,
    'archetypes', v_archetypes,
    'regions', v_regions,
    'participation', v_participation
  );
end;
$$;

create or replace function public.rpc_admin_security_health(p_days integer default 30)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days integer := least(365, greatest(1, coalesce(p_days, 30)));
  v_since timestamptz := now() - make_interval(days => v_days);
  v_anticheat jsonb;
  v_errors jsonb;
  v_audit jsonb;
  v_announcements jsonb;
  v_recent_gifts jsonb;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(row_to_json(ac)), '[]'::jsonb) into v_anticheat
  from (
    select e.id, e.user_id, coalesce(p.username, 'unknown') as username, e.slot, e.severity, e.code, e.details, e.created_at
    from private.anti_cheat_events e
    left join public.profiles p on p.id = e.user_id
    where e.created_at >= v_since
    order by e.created_at desc
    limit 80
  ) ac;

  select coalesce(jsonb_agg(row_to_json(er)), '[]'::jsonb) into v_errors
  from (
    select id, created_at, user_id, guest_id, is_guest, slot, payload
    from private.telemetry_events
    where event_type = 'client_error' and created_at >= v_since
    order by created_at desc
    limit 60
  ) er;

  select coalesce(jsonb_agg(row_to_json(au)), '[]'::jsonb) into v_audit
  from (
    select id, actor_user_id, actor_email, action, allowed, target_user_id, details, created_at
    from private.admin_audit_log
    order by created_at desc
    limit 80
  ) au;

  select coalesce(jsonb_agg(row_to_json(an)), '[]'::jsonb) into v_announcements
  from (
    select id, title_tr, body_tr, title_en, body_en, severity, is_active, starts_at, ends_at, created_at, updated_at
    from public.game_announcements
    order by created_at desc
    limit 30
  ) an;

  select coalesce(jsonb_agg(row_to_json(gf)), '[]'::jsonb) into v_recent_gifts
  from (
    select g.id, g.user_id, coalesce(p.username, 'unknown') as username, g.slot, g.title, g.message, g.rewards, g.created_at, g.claimed_at, g.claimed_slot
    from public.player_gifts g
    left join public.profiles p on p.id = g.user_id
    order by g.created_at desc
    limit 30
  ) gf;

  return jsonb_build_object(
    'anticheat', v_anticheat,
    'errors', v_errors,
    'audit', v_audit,
    'announcements', v_announcements,
    'gifts', v_recent_gifts
  );
end;
$$;

-- ============================================================================
-- 7. ADMIN MODERATION & LIVE-OPS WRITE RPCs (All Audited)
-- ============================================================================

create or replace function public.rpc_admin_set_slot_flag(
  p_user_id uuid,
  p_slot smallint,
  p_flagged boolean,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_save public.game_saves%rowtype;
  v_reason text := case when p_flagged then coalesce(nullif(left(trim(coalesce(p_reason, '')), 120), ''), 'admin_review') else null end;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_save
  from public.game_saves
  where user_id = p_user_id and slot = p_slot
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'slot_not_found');
  end if;

  update public.game_saves
  set is_flagged = p_flagged,
      flag_reason = v_reason,
      last_verified_at = now()
  where id = v_save.id;

  perform private.refresh_leaderboard(p_user_id, p_slot, v_save.save_data, p_flagged);
  perform private.log_admin_audit(
    case when p_flagged then 'flag_slot' else 'unflag_slot' end,
    true,
    p_user_id,
    jsonb_build_object('slot', p_slot, 'reason', v_reason)
  );

  return jsonb_build_object('ok', true, 'is_flagged', p_flagged, 'flag_reason', v_reason);
end;
$$;

create or replace function public.rpc_admin_send_gift(
  p_user_id uuid,
  p_slot smallint default null,
  p_title text default 'Yönetici Hediyesi',
  p_message text default '',
  p_rewards jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := (select auth.uid());
  v_title text := left(trim(coalesce(p_title, '')), 80);
  v_msg text := left(trim(coalesce(p_message, '')), 300);
  v_base jsonb := private.default_inventory();
  v_clean jsonb := '{}'::jsonb;
  v_key text;
  v_val integer;
  v_cap integer;
  v_gift_id uuid;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if not exists (select 1 from auth.users where id = p_user_id) then
    return jsonb_build_object('ok', false, 'error', 'user_not_found');
  end if;
  if p_slot is not null and p_slot not between 1 and 3 then
    return jsonb_build_object('ok', false, 'error', 'invalid_slot');
  end if;
  if char_length(v_title) < 1 then
    return jsonb_build_object('ok', false, 'error', 'invalid_title');
  end if;
  if p_rewards is null or jsonb_typeof(p_rewards) <> 'object' then
    return jsonb_build_object('ok', false, 'error', 'invalid_rewards');
  end if;

  for v_key in select jsonb_object_keys(p_rewards) loop
    if not (v_base ? v_key) then
      continue;
    end if;
    v_val := private.safe_nonneg_int(p_rewards->v_key, 0);
    if v_val <= 0 then
      continue;
    end if;
    v_cap := case v_key
      when 'gold' then 100000
      when 'masterball' then 5
      when 'evoCrystal' then 20
      when 'summonOrb' then 20
      when 'summonShard' then 300
      else 100
    end;
    v_clean := jsonb_set(v_clean, array[v_key], to_jsonb(least(v_cap, v_val)), true);
  end loop;

  if v_clean = '{}'::jsonb then
    return jsonb_build_object('ok', false, 'error', 'empty_rewards');
  end if;

  insert into public.player_gifts (user_id, slot, title, message, rewards, granted_by)
  values (p_user_id, p_slot, v_title, v_msg, v_clean, v_admin)
  returning id into v_gift_id;

  perform private.log_admin_audit(
    'send_gift',
    true,
    p_user_id,
    jsonb_build_object('gift_id', v_gift_id, 'slot', p_slot, 'title', v_title, 'rewards', v_clean)
  );

  return jsonb_build_object('ok', true, 'gift_id', v_gift_id, 'rewards', v_clean);
end;
$$;

create or replace function public.rpc_admin_upsert_announcement(
  p_id uuid default null,
  p_title_tr text default '',
  p_body_tr text default '',
  p_title_en text default '',
  p_body_en text default '',
  p_severity text default 'info',
  p_is_active boolean default true,
  p_ends_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := (select auth.uid());
  v_ttr text := left(trim(coalesce(p_title_tr, '')), 120);
  v_btr text := left(trim(coalesce(p_body_tr, '')), 500);
  v_ten text := left(trim(coalesce(p_title_en, '')), 120);
  v_ben text := left(trim(coalesce(p_body_en, '')), 500);
  v_sev text := case when p_severity in ('info','event','warning','maintenance') then p_severity else 'info' end;
  v_id uuid;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(v_ttr) < 1 or char_length(v_btr) < 1 then
    return jsonb_build_object('ok', false, 'error', 'title_and_body_required');
  end if;

  if p_id is null then
    insert into public.game_announcements (title_tr, body_tr, title_en, body_en, severity, is_active, ends_at, created_by)
    values (v_ttr, v_btr, v_ten, v_ben, v_sev, coalesce(p_is_active, true), p_ends_at, v_admin)
    returning id into v_id;
  else
    update public.game_announcements
    set title_tr = v_ttr,
        body_tr = v_btr,
        title_en = v_ten,
        body_en = v_ben,
        severity = v_sev,
        is_active = coalesce(p_is_active, true),
        ends_at = p_ends_at
    where id = p_id
    returning id into v_id;
    if v_id is null then
      return jsonb_build_object('ok', false, 'error', 'announcement_not_found');
    end if;
  end if;

  perform private.log_admin_audit(
    'upsert_announcement',
    true,
    null,
    jsonb_build_object('id', v_id, 'title_tr', v_ttr, 'severity', v_sev, 'is_active', p_is_active)
  );

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.rpc_admin_delete_announcement(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer := 0;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  delete from public.game_announcements where id = p_id;
  get diagnostics v_deleted = row_count;

  if v_deleted > 0 then
    perform private.log_admin_audit('delete_announcement', true, null, jsonb_build_object('id', p_id));
  end if;

  return jsonb_build_object('ok', v_deleted > 0);
end;
$$;

create or replace function public.rpc_admin_purge_old_telemetry(p_retention_days integer default 60)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days integer := least(365, greatest(7, coalesce(p_retention_days, 60)));
  v_cutoff timestamptz := now() - make_interval(days => v_days);
  v_del_events integer := 0;
  v_del_sessions integer := 0;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  delete from private.telemetry_events where created_at < v_cutoff;
  get diagnostics v_del_events = row_count;

  delete from private.telemetry_sessions where last_seen_at < v_cutoff;
  get diagnostics v_del_sessions = row_count;

  delete from private.telemetry_rate_limits
  where window_minute < floor(extract(epoch from now()) / 60.0)::bigint - 10;

  perform private.log_admin_audit(
    'purge_telemetry',
    true,
    null,
    jsonb_build_object('retention_days', v_days, 'deleted_events', v_del_events, 'deleted_sessions', v_del_sessions)
  );

  return jsonb_build_object(
    'ok', true,
    'retention_days', v_days,
    'deleted_events', v_del_events,
    'deleted_sessions', v_del_sessions
  );
end;
$$;

-- ============================================================================
-- 8. FUNCTION PERMISSIONS (Zero PUBLIC Execute Grants!)
-- ============================================================================

create index if not exists idx_game_announcements_created_by on public.game_announcements (created_by) where created_by is not null;
create index if not exists idx_player_gifts_granted_by on public.player_gifts (granted_by) where granted_by is not null;

revoke all on function private.is_admin() from public, anon, authenticated;
revoke all on function private.log_admin_audit(text, boolean, uuid, jsonb) from public, anon, authenticated;

revoke all on function public.rpc_ingest_telemetry(uuid, text, smallint, jsonb, jsonb) from public;
grant execute on function public.rpc_ingest_telemetry(uuid, text, smallint, jsonb, jsonb) to anon, authenticated;

revoke all on function public.rpc_claim_player_gift(uuid, smallint) from public, anon;
grant execute on function public.rpc_claim_player_gift(uuid, smallint) to authenticated;

revoke all on function public.rpc_admin_check_access() from public, anon;
grant execute on function public.rpc_admin_check_access() to authenticated;

revoke all on function public.rpc_admin_overview(integer) from public, anon;
grant execute on function public.rpc_admin_overview(integer) to authenticated;

revoke all on function public.rpc_admin_players(text, text, integer, integer) from public, anon;
grant execute on function public.rpc_admin_players(text, text, integer, integer) to authenticated;

revoke all on function public.rpc_admin_player_detail(uuid) from public, anon;
grant execute on function public.rpc_admin_player_detail(uuid) to authenticated;

revoke all on function public.rpc_admin_pokemon_and_skills(text) from public, anon;
grant execute on function public.rpc_admin_pokemon_and_skills(text) to authenticated;

revoke all on function public.rpc_admin_battles_drops_balls(integer) from public, anon;
grant execute on function public.rpc_admin_battles_drops_balls(integer) to authenticated;

revoke all on function public.rpc_admin_economy_gacha(integer) from public, anon;
grant execute on function public.rpc_admin_economy_gacha(integer) to authenticated;

revoke all on function public.rpc_admin_quests_world() from public, anon;
grant execute on function public.rpc_admin_quests_world() to authenticated;

revoke all on function public.rpc_admin_security_health(integer) from public, anon;
grant execute on function public.rpc_admin_security_health(integer) to authenticated;

revoke all on function public.rpc_admin_set_slot_flag(uuid, smallint, boolean, text) from public, anon;
grant execute on function public.rpc_admin_set_slot_flag(uuid, smallint, boolean, text) to authenticated;

revoke all on function public.rpc_admin_send_gift(uuid, smallint, text, text, jsonb) from public, anon;
grant execute on function public.rpc_admin_send_gift(uuid, smallint, text, text, jsonb) to authenticated;

revoke all on function public.rpc_admin_upsert_announcement(uuid, text, text, text, text, text, boolean, timestamptz) from public, anon;
grant execute on function public.rpc_admin_upsert_announcement(uuid, text, text, text, text, text, boolean, timestamptz) to authenticated;

revoke all on function public.rpc_admin_delete_announcement(uuid) from public, anon;
grant execute on function public.rpc_admin_delete_announcement(uuid) to authenticated;

revoke all on function public.rpc_admin_purge_old_telemetry(integer) from public, anon;
grant execute on function public.rpc_admin_purge_old_telemetry(integer) to authenticated;
