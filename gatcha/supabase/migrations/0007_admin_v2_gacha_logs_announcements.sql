-- PokéBattle Stadium v0.64:
-- 1. Dedicated per-pull Gacha History table (public.gacha_pull_logs) with strict RLS + backfill
-- 2. Expanded user activity telemetry logging (auth, warp, team, camp, tower, watch, outbreak, etc.)
-- 3. Scheduled & timed announcements (starts_at, ends_at, preview_before_start, category, pinned, countdown)
-- 4. Enhanced Admin RPCs: global user logs, global gacha logs, enriched player detail & overview

-- ============================================================================
-- 1. DEDICATED GACHA PULL LOGS TABLE (RLS: users read only their own pulls)
-- ============================================================================

create table if not exists public.gacha_pull_logs (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users (id) on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  pull_seq integer not null default 1 check (pull_seq >= 1),
  batch_id uuid not null default gen_random_uuid(),
  banner text not null check (banner in ('daily', 'gold', 'crystal', 'orb')),
  payment text not null check (payment in ('gold', 'crystal', 'orb')),
  is_daily boolean not null default false,
  batch_size smallint not null default 1 check (batch_size in (1, 10)),
  species_id text not null,
  rarity text not null check (rarity in ('Common', 'Uncommon', 'Rare', 'Epic', 'Legendary')),
  shiny boolean not null default false,
  guaranteed boolean not null default false,
  pity_before smallint not null default 0,
  pity_after smallint not null default 0,
  pinned_type text,
  ivs jsonb not null default '{}'::jsonb,
  iv_percent smallint not null default 0 check (iv_percent between 0 and 100),
  source_ledger_id bigint,
  source_pull_idx smallint
);

create index if not exists idx_gacha_pull_logs_user_slot_id
  on public.gacha_pull_logs (user_id, slot, id desc);

create index if not exists idx_gacha_pull_logs_created
  on public.gacha_pull_logs (created_at desc);

create unique index if not exists idx_gacha_pull_logs_ledger_backfill
  on public.gacha_pull_logs (source_ledger_id, source_pull_idx)
  where source_ledger_id is not null;

alter table public.gacha_pull_logs enable row level security;
revoke all on table public.gacha_pull_logs from public, anon, authenticated;
grant select on table public.gacha_pull_logs to authenticated;

drop policy if exists gacha_pull_logs_select_own on public.gacha_pull_logs;
create policy gacha_pull_logs_select_own
  on public.gacha_pull_logs for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Idempotent backfill of existing gacha pulls from public.economy_ledger
do $$
declare
  v_rec record;
  v_pull jsonb;
  v_idx integer;
  v_seq integer;
  v_batch uuid;
  v_is_daily boolean;
  v_pay text;
  v_banner text;
  v_batch_size smallint;
  v_ivs jsonb;
  v_iv_sum integer;
  v_iv_pct smallint;
  v_rarity text;
  v_species text;
begin
  for v_rec in
    select id, user_id, slot, action, payload, created_at
    from public.economy_ledger
    where action in ('gacha_pull', 'gacha_daily')
      and jsonb_typeof(payload->'pulls') = 'array'
    order by created_at asc, id asc
  loop
    select coalesce(max(pull_seq), 0) into v_seq
    from public.gacha_pull_logs
    where user_id = v_rec.user_id and slot = v_rec.slot;

    v_batch := gen_random_uuid();
    v_is_daily := (v_rec.action = 'gacha_daily') or coalesce((v_rec.payload->>'daily') = 'true', false);
    v_pay := case when (v_rec.payload->>'payment') in ('gold', 'crystal', 'orb') then v_rec.payload->>'payment' else 'gold' end;
    v_banner := case when v_is_daily then 'daily' else v_pay end;
    v_batch_size := case when jsonb_array_length(v_rec.payload->'pulls') >= 10 then 10 else 1 end;

    v_idx := 0;
    for v_pull in select elem from jsonb_array_elements(v_rec.payload->'pulls') as elem loop
      v_idx := v_idx + 1;
      if exists (
        select 1 from public.gacha_pull_logs
        where source_ledger_id = v_rec.id and source_pull_idx = v_idx
      ) then
        continue;
      end if;

      v_seq := v_seq + 1;
      v_species := coalesce(nullif(v_pull->>'speciesId', ''), 'unknown');
      v_rarity := case
        when (v_pull->>'rarity') in ('Common', 'Uncommon', 'Rare', 'Epic', 'Legendary')
        then v_pull->>'rarity'
        else 'Common'
      end;
      v_ivs := case when jsonb_typeof(v_pull->'ivs') = 'object' then v_pull->'ivs' else '{}'::jsonb end;
      v_iv_sum :=
        private.safe_nonneg_int(v_ivs->'hp', 0) +
        private.safe_nonneg_int(v_ivs->'atk', 0) +
        private.safe_nonneg_int(v_ivs->'def', 0) +
        private.safe_nonneg_int(v_ivs->'spa', 0) +
        private.safe_nonneg_int(v_ivs->'spd', 0) +
        private.safe_nonneg_int(v_ivs->'spe', 0);
      v_iv_pct := least(100, greatest(0, round((v_iv_sum::numeric / 186.0) * 100.0)::integer))::smallint;

      insert into public.gacha_pull_logs (
        created_at, user_id, slot, pull_seq, batch_id, banner, payment, is_daily, batch_size,
        species_id, rarity, shiny, guaranteed, pity_before, pity_after, pinned_type,
        ivs, iv_percent, source_ledger_id, source_pull_idx
      ) values (
        v_rec.created_at + ((v_idx - 1) * interval '1 millisecond'),
        v_rec.user_id,
        v_rec.slot,
        v_seq,
        v_batch,
        v_banner,
        v_pay,
        v_is_daily,
        v_batch_size,
        v_species,
        v_rarity,
        coalesce((v_pull->>'shiny')::boolean, false),
        coalesce((v_pull->>'guaranteed')::boolean, false),
        0,
        0,
        nullif(v_rec.payload->>'pinned_type', ''),
        v_ivs,
        v_iv_pct,
        v_rec.id,
        v_idx::smallint
      )
      on conflict do nothing;
    end loop;
  end loop;
end;
$$;

-- ============================================================================
-- 2. UPDATE rpc_gacha_pull TO RECORD EVERY PULL IN public.gacha_pull_logs
-- ============================================================================

create or replace function public.rpc_gacha_pull(
  p_slot smallint,
  p_payment text,
  p_count integer default 1,
  p_daily boolean default false,
  p_pinned_type text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_row public.game_saves%rowtype;
  v_now_ms bigint := (floor(extract(epoch from now()) * 1000))::bigint;
  v_window bigint := (v_now_ms / 43200000) * 43200000;
  v_inserted integer := 0;
  v_inv jsonb;
  v_gacha jsonb;
  v_pulls integer;
  v_pity integer;
  v_pity_before integer;
  v_last_daily text;
  v_delta_gold integer := 0;
  v_gold_cost integer;
  v_i integer;
  v_guaranteed boolean;
  v_chosen_rarity text;
  v_roll double precision;
  v_total_w double precision;
  v_acc double precision;
  v_pick record;
  v_picked boolean := false;
  v_pick_species text;
  v_pick_rarity text;
  v_shiny boolean;
  v_ivs jsonb;
  v_iv_min integer;
  v_iv_arr integer[];
  v_iv_pct smallint;
  v_perfect_idx integer[];
  v_idx integer;
  v_pulls_out jsonb := '[]'::jsonb;
  v_logs_out jsonb := '[]'::jsonb;
  v_recent_grants jsonb;
  v_new_gacha jsonb;
  v_new_economy jsonb;
  v_new_save jsonb;
  v_next_rev integer;
  v_updated_at timestamptz;
  v_w_common double precision;
  v_w_uncommon double precision;
  v_w_rare double precision;
  v_w_epic double precision;
  v_w_leg double precision;
  v_bucket_total double precision;
  v_batch_id uuid := gen_random_uuid();
  v_banner text := case when p_daily then 'daily' else p_payment end;
  v_log_id bigint;
  v_log_at timestamptz;
  v_seq_base integer := 0;
  v_pinned_clean text := nullif(trim(coalesce(p_pinned_type, '')), '');
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;
  if p_slot is null or p_slot not between 1 and 3 then
    return jsonb_build_object('ok', false, 'error', 'invalid_slot');
  end if;
  if p_payment not in ('gold','crystal','orb') then
    return jsonb_build_object('ok', false, 'error', 'invalid_payment');
  end if;
  if p_daily then
    if p_payment <> 'gold' or p_count <> 1 then
      return jsonb_build_object('ok', false, 'error', 'invalid_daily_params');
    end if;
  elsif p_count not in (1, 10) then
    return jsonb_build_object('ok', false, 'error', 'invalid_count');
  end if;

  select * into v_row
  from public.game_saves
  where user_id = v_user_id and slot = p_slot
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'slot_missing');
  end if;

  v_inv := private.normalize_inventory(coalesce(nullif(v_row.server_economy->'inventory', 'null'::jsonb), v_row.save_data->'inventory'));
  v_gacha := coalesce(v_row.server_economy->'gacha', v_row.save_data->'gacha', '{}'::jsonb);
  v_pulls := private.safe_nonneg_int(v_gacha->'pulls', 0);
  v_pity := least(59, private.safe_nonneg_int(v_gacha->'pity', 0));
  v_last_daily := case when jsonb_typeof(v_gacha->'lastDailyDate') = 'string' then v_gacha->>'lastDailyDate' else null end;

  select greatest(v_pulls, coalesce(max(pull_seq), 0)) into v_seq_base
  from public.gacha_pull_logs
  where user_id = v_user_id and slot = p_slot;

  if p_daily then
    insert into public.daily_summon_claims (user_id, window_start, save_id)
    values (v_user_id, v_window, coalesce(nullif(v_row.save_data->>'saveId', ''), 'slot-' || p_slot::text))
    on conflict (user_id, window_start) do nothing;
    get diagnostics v_inserted = row_count;
    if v_inserted = 0 then
      return jsonb_build_object('ok', false, 'error', 'already_claimed', 'now_ms', v_now_ms);
    end if;
    v_last_daily := to_char(to_timestamp(v_window / 1000.0) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS".000Z"');
  else
    if p_payment = 'orb' then
      if (v_inv->>'summonOrb')::integer < p_count then
        return jsonb_build_object('ok', false, 'error', 'insufficient_funds');
      end if;
      v_inv := jsonb_set(v_inv, '{summonOrb}', to_jsonb((v_inv->>'summonOrb')::integer - p_count));
    elsif p_payment = 'crystal' then
      if (v_inv->>'evoCrystal')::integer < p_count then
        return jsonb_build_object('ok', false, 'error', 'insufficient_funds');
      end if;
      v_inv := jsonb_set(v_inv, '{evoCrystal}', to_jsonb((v_inv->>'evoCrystal')::integer - p_count));
    else
      v_gold_cost := case when p_count = 10 then 16500 else 1800 end;
      if (v_inv->>'gold')::integer < v_gold_cost then
        return jsonb_build_object('ok', false, 'error', 'insufficient_funds');
      end if;
      v_inv := jsonb_set(v_inv, '{gold}', to_jsonb((v_inv->>'gold')::integer - v_gold_cost));
      v_delta_gold := -v_gold_cost;
    end if;
  end if;

  v_recent_grants := coalesce(v_row.server_economy->'recent_grants', '[]'::jsonb);

  for v_i in 1..p_count loop
    v_pity_before := v_pity;
    v_guaranteed := (v_pity + 1) >= 60;
    v_picked := false;
    v_pick_species := null;
    v_pick_rarity := null;

    if v_guaranteed then
      if v_pinned_clean is not null then
        select coalesce(sum(case when p_payment = 'gold' then summon_weight else crystal_weight end), 0)
        into v_total_w
        from private.gacha_species
        where rarity = 'Legendary' and (v_pinned_clean = any(types));
        if v_total_w > 0 then
          v_roll := random() * v_total_w;
          v_acc := 0;
          for v_pick in
            select species_id, rarity, (case when p_payment = 'gold' then summon_weight else crystal_weight end) as w
            from private.gacha_species
            where rarity = 'Legendary' and (v_pinned_clean = any(types))
            order by species_id
          loop
            v_pick_species := v_pick.species_id;
            v_pick_rarity := v_pick.rarity;
            v_picked := true;
            v_acc := v_acc + v_pick.w;
            exit when v_roll < v_acc;
          end loop;
        end if;
      end if;

      if not v_picked then
        select coalesce(sum(case when p_payment = 'gold' then summon_weight else crystal_weight end), 0)
        into v_total_w
        from private.gacha_species
        where rarity = 'Legendary';
        if v_total_w > 0 then
          v_roll := random() * v_total_w;
          v_acc := 0;
          for v_pick in
            select species_id, rarity, (case when p_payment = 'gold' then summon_weight else crystal_weight end) as w
            from private.gacha_species
            where rarity = 'Legendary'
            order by species_id
          loop
            v_pick_species := v_pick.species_id;
            v_pick_rarity := v_pick.rarity;
            v_picked := true;
            v_acc := v_acc + v_pick.w;
            exit when v_roll < v_acc;
          end loop;
        end if;
      end if;
    end if;

    if not v_picked then
      v_w_common := case p_payment when 'gold' then 55 else 0 end;
      v_w_uncommon := case p_payment when 'orb' then 20 when 'crystal' then 35 else 25 end;
      v_w_rare := case p_payment when 'orb' then 48 when 'crystal' then 45 else 16 end;
      v_w_epic := case p_payment when 'orb' then 24 when 'crystal' then 15 else 3 end;
      v_w_leg := case p_payment when 'orb' then 8 when 'crystal' then 5 else 1 end;

      v_bucket_total := v_w_common + v_w_uncommon + v_w_rare + v_w_epic + v_w_leg;
      v_roll := random() * greatest(1, v_bucket_total);
      if v_roll < v_w_common then v_chosen_rarity := 'Common';
      elsif v_roll < v_w_common + v_w_uncommon then v_chosen_rarity := 'Uncommon';
      elsif v_roll < v_w_common + v_w_uncommon + v_w_rare then v_chosen_rarity := 'Rare';
      elsif v_roll < v_w_common + v_w_uncommon + v_w_rare + v_w_epic then v_chosen_rarity := 'Epic';
      else v_chosen_rarity := 'Legendary';
      end if;

      select coalesce(sum(case when p_payment = 'gold' then summon_weight else crystal_weight end), 0)
      into v_total_w
      from private.gacha_species
      where rarity = v_chosen_rarity;

      if v_total_w <= 0 then
        v_chosen_rarity := 'Common';
        select coalesce(sum(case when p_payment = 'gold' then summon_weight else crystal_weight end), 0)
        into v_total_w
        from private.gacha_species
        where rarity = 'Common';
      end if;

      v_roll := random() * v_total_w;
      v_acc := 0;
      for v_pick in
        select species_id, rarity, (case when p_payment = 'gold' then summon_weight else crystal_weight end) as w
        from private.gacha_species
        where rarity = v_chosen_rarity
        order by species_id
      loop
        v_pick_species := v_pick.species_id;
        v_pick_rarity := v_pick.rarity;
        v_picked := true;
        v_acc := v_acc + v_pick.w;
        exit when v_roll < v_acc;
      end loop;
    end if;

    v_shiny := random() < (1.0 / (case p_payment when 'orb' then 512.0 when 'crystal' then 1024.0 else 4096.0 end));
    v_iv_min := case p_payment when 'orb' then 16 when 'crystal' then 12 else 0 end;
    v_iv_arr := array[
      v_iv_min + floor(random() * (32 - v_iv_min))::integer,
      v_iv_min + floor(random() * (32 - v_iv_min))::integer,
      v_iv_min + floor(random() * (32 - v_iv_min))::integer,
      v_iv_min + floor(random() * (32 - v_iv_min))::integer,
      v_iv_min + floor(random() * (32 - v_iv_min))::integer,
      v_iv_min + floor(random() * (32 - v_iv_min))::integer
    ];
    if v_shiny then
      select array_agg(i) into v_perfect_idx
      from (select generate_series(1, 6) as i order by random() limit 3) s;
      foreach v_idx in array v_perfect_idx loop
        v_iv_arr[v_idx] := 31;
      end loop;
    end if;
    v_ivs := jsonb_build_object(
      'hp', v_iv_arr[1], 'atk', v_iv_arr[2], 'def', v_iv_arr[3],
      'spa', v_iv_arr[4], 'spd', v_iv_arr[5], 'spe', v_iv_arr[6]
    );
    v_iv_pct := least(100, greatest(0, round(((v_iv_arr[1] + v_iv_arr[2] + v_iv_arr[3] + v_iv_arr[4] + v_iv_arr[5] + v_iv_arr[6])::numeric / 186.0) * 100.0)::integer))::smallint;

    v_pulls := v_pulls + 1;
    v_seq_base := v_seq_base + 1;
    v_pity := case when v_guaranteed or v_pick_rarity = 'Legendary' then 0 else v_pity + 1 end;

    insert into public.gacha_pull_logs (
      created_at, user_id, slot, pull_seq, batch_id, banner, payment, is_daily, batch_size,
      species_id, rarity, shiny, guaranteed, pity_before, pity_after, pinned_type, ivs, iv_percent
    ) values (
      now() + ((v_i - 1) * interval '1 millisecond'),
      v_user_id, p_slot, v_seq_base, v_batch_id, v_banner, p_payment, p_daily, p_count::smallint,
      v_pick_species, v_pick_rarity, v_shiny, v_guaranteed, v_pity_before::smallint, v_pity::smallint,
      v_pinned_clean, v_ivs, v_iv_pct
    )
    returning id, created_at into v_log_id, v_log_at;

    v_pulls_out := v_pulls_out || jsonb_build_array(jsonb_build_object(
      'speciesId', v_pick_species,
      'rarity', v_pick_rarity,
      'shiny', v_shiny,
      'guaranteed', v_guaranteed,
      'ivs', v_ivs
    ));

    v_logs_out := v_logs_out || jsonb_build_array(jsonb_build_object(
      'id', v_log_id::text,
      'pullSeq', v_seq_base,
      'createdAt', v_log_at,
      'banner', v_banner,
      'payment', p_payment,
      'isDaily', p_daily,
      'batchSize', p_count,
      'speciesId', v_pick_species,
      'rarity', v_pick_rarity,
      'shiny', v_shiny,
      'guaranteed', v_guaranteed,
      'pityBefore', v_pity_before,
      'pityAfter', v_pity,
      'pinnedType', v_pinned_clean,
      'ivs', v_ivs,
      'ivPercent', v_iv_pct
    ));

    if v_pick_rarity = 'Legendary' then
      v_recent_grants := v_recent_grants || jsonb_build_array(jsonb_build_object('speciesId', v_pick_species));
    end if;
  end loop;

  v_new_gacha := jsonb_build_object('pulls', v_pulls, 'pity', v_pity);
  if v_last_daily is not null then
    v_new_gacha := jsonb_set(v_new_gacha, '{lastDailyDate}', to_jsonb(v_last_daily));
  end if;
  if v_pinned_clean is not null then
    v_new_gacha := jsonb_set(v_new_gacha, '{pinnedType}', to_jsonb(v_pinned_clean));
  end if;

  v_new_save := jsonb_set(v_row.save_data, '{inventory}', v_inv, true);
  v_new_save := jsonb_set(v_new_save, '{gacha}', v_new_gacha, true);
  v_new_economy := jsonb_build_object(
    'inventory', v_inv,
    'gacha', v_new_gacha,
    'sales_total', private.safe_nonneg_int(v_row.server_economy->'sales_total', 0),
    'recent_grants', v_recent_grants
  );

  v_next_rev := v_row.revision + 1;
  update public.game_saves set
    revision = v_next_rev,
    save_data = v_new_save,
    server_economy = v_new_economy,
    last_verified_at = now()
  where id = v_row.id
  returning updated_at into v_updated_at;

  insert into public.economy_ledger (user_id, slot, action, delta_gold, payload)
  values (
    v_user_id, p_slot,
    case when p_daily then 'gacha_daily' else 'gacha_pull' end,
    v_delta_gold,
    jsonb_build_object(
      'payment', p_payment,
      'banner', v_banner,
      'daily', p_daily,
      'pinned_type', v_pinned_clean,
      'count', p_count,
      'pulls', v_pulls_out
    )
  );

  return jsonb_build_object(
    'ok', true,
    'pulls', v_pulls_out,
    'pull_logs', v_logs_out,
    'inventory', v_inv,
    'gacha', v_new_gacha,
    'revision', v_next_rev,
    'updated_at', v_updated_at,
    'now_ms', v_now_ms
  );
end;
$$;

revoke all on function public.rpc_gacha_pull(smallint, text, integer, boolean, text) from public, anon;
grant execute on function public.rpc_gacha_pull(smallint, text, integer, boolean, text) to authenticated;

-- ============================================================================
-- 3. USER GACHA HISTORY RPC (Genshin-style, newest -> oldest, RLS-backed)
-- ============================================================================

create or replace function public.rpc_get_gacha_history(
  p_slot smallint,
  p_banner text default 'all',
  p_rarity text default 'all',
  p_shiny_only boolean default false,
  p_limit integer default 10,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_lim integer := least(50, greatest(1, coalesce(p_limit, 10)));
  v_off integer := greatest(0, coalesce(p_offset, 0));
  v_banner text := coalesce(nullif(trim(p_banner), ''), 'all');
  v_rarity text := coalesce(nullif(trim(p_rarity), ''), 'all');
  v_total integer := 0;
  v_filtered integer := 0;
  v_items jsonb;
  v_stats jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_slot is null or p_slot not between 1 and 3 then
    return jsonb_build_object('ok', false, 'error', 'invalid_slot');
  end if;

  select
    count(*)::integer,
    jsonb_build_object(
      'totalPulls', count(*)::integer,
      'legendaryCount', count(*) filter (where rarity = 'Legendary')::integer,
      'epicCount', count(*) filter (where rarity = 'Epic')::integer,
      'rareCount', count(*) filter (where rarity = 'Rare')::integer,
      'shinyCount', count(*) filter (where shiny = true)::integer,
      'guaranteedCount', count(*) filter (where guaranteed = true)::integer,
      'byBanner', jsonb_build_object(
        'daily', count(*) filter (where banner = 'daily')::integer,
        'gold', count(*) filter (where banner = 'gold')::integer,
        'crystal', count(*) filter (where banner = 'crystal')::integer,
        'orb', count(*) filter (where banner = 'orb')::integer
      )
    )
  into v_total, v_stats
  from public.gacha_pull_logs
  where user_id = v_uid and slot = p_slot;

  select count(*)::integer into v_filtered
  from public.gacha_pull_logs
  where user_id = v_uid
    and slot = p_slot
    and (v_banner = 'all' or banner = v_banner)
    and (v_rarity = 'all' or rarity = v_rarity)
    and (not coalesce(p_shiny_only, false) or shiny = true);

  select coalesce(jsonb_agg(row_to_json(r)), '[]'::jsonb) into v_items
  from (
    select
      id::text as id,
      pull_seq as "pullSeq",
      created_at as "createdAt",
      banner,
      payment,
      is_daily as "isDaily",
      batch_size as "batchSize",
      species_id as "speciesId",
      rarity,
      shiny,
      guaranteed,
      pity_before as "pityBefore",
      pity_after as "pityAfter",
      pinned_type as "pinnedType",
      ivs,
      iv_percent as "ivPercent"
    from public.gacha_pull_logs
    where user_id = v_uid
      and slot = p_slot
      and (v_banner = 'all' or banner = v_banner)
      and (v_rarity = 'all' or rarity = v_rarity)
      and (not coalesce(p_shiny_only, false) or shiny = true)
    order by id desc
    limit v_lim offset v_off
  ) r;

  return jsonb_build_object(
    'ok', true,
    'total', v_total,
    'filteredTotal', v_filtered,
    'items', v_items,
    'stats', v_stats
  );
end;
$$;

revoke all on function public.rpc_get_gacha_history(smallint, text, text, boolean, integer, integer) from public, anon;
grant execute on function public.rpc_get_gacha_history(smallint, text, text, boolean, integer, integer) to authenticated;

-- ============================================================================
-- 4. SCHEDULED & TIMED ANNOUNCEMENTS UPGRADE
-- ============================================================================

alter table public.game_announcements
  add column if not exists category text not null default 'general'
    check (category in ('general', 'event', 'update', 'maintenance', 'reward')),
  add column if not exists is_pinned boolean not null default false,
  add column if not exists show_countdown boolean not null default true,
  add column if not exists preview_before_start boolean not null default false,
  add column if not exists show_on_title boolean not null default true,
  add column if not exists show_in_game boolean not null default true;

drop policy if exists announcements_select_active on public.game_announcements;
create policy announcements_select_active
  on public.game_announcements for select
  to anon, authenticated
  using (
    is_active = true
    and (ends_at is null or ends_at > now())
    and (starts_at <= now() or preview_before_start = true)
  );

drop function if exists public.rpc_admin_upsert_announcement(uuid, text, text, text, text, text, boolean, timestamptz);

create or replace function public.rpc_admin_upsert_announcement(
  p_id uuid default null,
  p_title_tr text default '',
  p_body_tr text default '',
  p_title_en text default '',
  p_body_en text default '',
  p_severity text default 'info',
  p_is_active boolean default true,
  p_starts_at timestamptz default null,
  p_ends_at timestamptz default null,
  p_category text default 'general',
  p_is_pinned boolean default false,
  p_show_countdown boolean default true,
  p_preview_before_start boolean default false,
  p_show_on_title boolean default true,
  p_show_in_game boolean default true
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
  v_cat text := case when p_category in ('general','event','update','maintenance','reward') then p_category else 'general' end;
  v_starts timestamptz := coalesce(p_starts_at, now());
  v_id uuid;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(v_ttr) < 1 or char_length(v_btr) < 1 then
    return jsonb_build_object('ok', false, 'error', 'title_and_body_required');
  end if;
  if p_ends_at is not null and p_ends_at <= v_starts then
    return jsonb_build_object('ok', false, 'error', 'end_must_be_after_start');
  end if;

  if p_id is null then
    insert into public.game_announcements (
      title_tr, body_tr, title_en, body_en, severity, category,
      is_active, is_pinned, show_countdown, preview_before_start, show_on_title, show_in_game,
      starts_at, ends_at, created_by
    ) values (
      v_ttr, v_btr, v_ten, v_ben, v_sev, v_cat,
      coalesce(p_is_active, true), coalesce(p_is_pinned, false),
      coalesce(p_show_countdown, true), coalesce(p_preview_before_start, false),
      coalesce(p_show_on_title, true), coalesce(p_show_in_game, true),
      v_starts, p_ends_at, v_admin
    )
    returning id into v_id;
  else
    update public.game_announcements
    set title_tr = v_ttr,
        body_tr = v_btr,
        title_en = v_ten,
        body_en = v_ben,
        severity = v_sev,
        category = v_cat,
        is_active = coalesce(p_is_active, true),
        is_pinned = coalesce(p_is_pinned, false),
        show_countdown = coalesce(p_show_countdown, true),
        preview_before_start = coalesce(p_preview_before_start, false),
        show_on_title = coalesce(p_show_on_title, true),
        show_in_game = coalesce(p_show_in_game, true),
        starts_at = v_starts,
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
    jsonb_build_object(
      'id', v_id, 'title_tr', v_ttr, 'severity', v_sev, 'category', v_cat,
      'is_active', p_is_active, 'starts_at', v_starts, 'ends_at', p_ends_at
    )
  );

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke all on function public.rpc_admin_upsert_announcement(uuid, text, text, text, text, text, boolean, timestamptz, timestamptz, text, boolean, boolean, boolean, boolean, boolean) from public, anon;
grant execute on function public.rpc_admin_upsert_announcement(uuid, text, text, text, text, text, boolean, timestamptz, timestamptz, text, boolean, boolean, boolean, boolean, boolean) to authenticated;

-- ============================================================================
-- 5. EXPANDED TELEMETRY INGESTION (All User Actions Logged Safely)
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
  v_limit integer := case when v_uid is null then 120 else 240 end;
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

  insert into private.telemetry_rate_limits (actor_key, window_minute, event_count)
  values (v_actor_key, v_window, greatest(1, v_evt_count))
  on conflict (actor_key, window_minute) do update set
    event_count = private.telemetry_rate_limits.event_count + excluded.event_count
  returning event_count into v_cur_count;

  if v_cur_count > v_limit then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  if (v_window % 5) = 0 then
    delete from private.telemetry_rate_limits where window_minute < v_window - 5;
  end if;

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

  for v_evt in
    select elem from jsonb_array_elements(p_events) with ordinality as t(elem, ord)
    where ord <= 50
  loop
    if jsonb_typeof(v_evt) <> 'object' then
      continue;
    end if;

    v_type := left(coalesce(v_evt->>'type', ''), 40);
    if v_type not in (
      'session_start', 'session_end', 'auth_event',
      'starter_picked', 'region_travel', 'region_unlocked', 'badge_earned', 'milestone_claimed',
      'battle_end', 'catch_result', 'quest_event', 'pokemon_action', 'team_action',
      'heal_camp', 'minigame_event', 'shop_action', 'gacha_pull', 'orb_craft',
      'item_use', 'tower_event', 'watch_event', 'outbreak_event',
      'secret_shrine_claimed', 'gift_claimed', 'settings_changed', 'client_error'
    ) then
      continue;
    end if;

    v_region := nullif(left(coalesce(v_evt->>'regionId', ''), 40), '');
    v_species := nullif(left(coalesce(v_evt->>'speciesId', ''), 48), '');
    v_payload := case when jsonb_typeof(v_evt->'payload') = 'object' then v_evt->'payload' else '{}'::jsonb end;

    if octet_length(v_payload::text) > 4096 then
      v_payload := jsonb_build_object('truncated', true);
    end if;

    insert into private.telemetry_events (
      user_id, guest_id, is_guest, slot, session_id, event_type, region_id, species_id, payload
    ) values (
      v_uid, v_guest, v_is_guest, v_slot, p_session_id, v_type, v_region, v_species, v_payload
    );
    v_accepted := v_accepted + 1;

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

      if jsonb_typeof(v_payload->'movesUsed') = 'array' then
        for v_move in select elem from jsonb_array_elements(v_payload->'movesUsed') as elem limit 24 loop
          if jsonb_typeof(v_move) <> 'object' then continue; end if;
          v_mon := nullif(left(coalesce(v_move->>'speciesId', ''), 48), '');
          v_item_key := nullif(left(coalesce(v_move->>'moveId', ''), 64), '');
          v_qty := least(100, greatest(1, private.safe_nonneg_int(v_move->'count', 1)));
          if v_mon is null or v_item_key is null then continue; end if;
          insert into private.skill_usage_stats (species_id, move_id, times_used, super_effective, crits, wins_used_in)
          values (
            v_mon, v_item_key, v_qty,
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
          v_q_id, v_q_arch,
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

revoke all on function public.rpc_ingest_telemetry(uuid, text, smallint, jsonb, jsonb) from public;
grant execute on function public.rpc_ingest_telemetry(uuid, text, smallint, jsonb, jsonb) to anon, authenticated;

-- ============================================================================
-- 6. ENHANCED ADMIN ANALYTICS & LOG INSPECTOR RPCs
-- ============================================================================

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
    'livePlayers15m', (select count(distinct coalesce(user_id::text, guest_id)) from private.telemetry_sessions where last_seen_at >= now() - interval '15 minutes'),
    'dau', (select count(distinct coalesce(user_id::text, guest_id)) from private.telemetry_sessions where last_seen_at >= now() - interval '24 hours'),
    'wau', (select count(distinct coalesce(user_id::text, guest_id)) from private.telemetry_sessions where last_seen_at >= now() - interval '7 days'),
    'mau', (select count(distinct coalesce(user_id::text, guest_id)) from private.telemetry_sessions where last_seen_at >= now() - interval '30 days'),
    'cloudSessions', (select count(*) from private.telemetry_sessions where is_guest = false and started_at >= v_since),
    'guestSessions', (select count(*) from private.telemetry_sessions where is_guest = true and started_at >= v_since),
    'avgSessionSec', coalesce((select round(avg(duration_sec))::integer from private.telemetry_sessions where started_at >= v_since and duration_sec > 0), 0),
    'totalPlaytimeMs', coalesce((select sum(coalesce((summary->>'playtimeMs')::bigint, 0)) from public.game_saves), 0),
    'battlesTotal', coalesce((select sum(battles_total) from private.daily_metrics where day >= v_since_day), 0),
    'catchesTotal', coalesce((select sum(catches_total) from private.daily_metrics where day >= v_since_day), 0),
    'gachaPulls', greatest(
      coalesce((select sum(gacha_pulls) from private.daily_metrics where day >= v_since_day), 0),
      (select count(*) from public.gacha_pull_logs where created_at >= v_since)
    ),
    'totalGachaLogs', (select count(*) from public.gacha_pull_logs),
    'gachaLegendaryTotal', (select count(*) from public.gacha_pull_logs where rarity = 'Legendary'),
    'gachaShinyTotal', (select count(*) from public.gacha_pull_logs where shiny = true),
    'questsCompleted', coalesce((select sum(quests_completed) from private.daily_metrics where day >= v_since_day), 0),
    'totalEventsAllTime', (select count(*) from private.telemetry_events),
    'totalRegionTravels', (select count(*) from private.telemetry_events where event_type = 'region_travel' and created_at >= v_since),
    'errors24h', (select count(*) from private.telemetry_events where event_type = 'client_error' and created_at >= now() - interval '24 hours'),
    'anticheat24h', (select count(*) from private.anti_cheat_events where created_at >= now() - interval '24 hours'),
    'activeAnnouncements', (select count(*) from public.game_announcements where is_active = true and starts_at <= now() and (ends_at is null or ends_at > now())),
    'scheduledAnnouncements', (select count(*) from public.game_announcements where is_active = true and starts_at > now() and (ends_at is null or ends_at > now()))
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
    'themes', coalesce((select jsonb_object_agg(theme, cnt) from (select theme, count(*) as cnt from private.telemetry_sessions where started_at >= v_since group by theme) t), '{}'::jsonb),
    'versions', coalesce((select jsonb_object_agg(app_version, cnt) from (select app_version, count(*) as cnt from private.telemetry_sessions where started_at >= v_since group by app_version order by cnt desc limit 8) t), '{}'::jsonb)
  ) into v_splits;

  select jsonb_build_object(
    'rawEvents', (select count(*) from private.telemetry_events),
    'sessions', (select count(*) from private.telemetry_sessions),
    'economyLedger', (select count(*) from public.economy_ledger),
    'gachaLogs', (select count(*) from public.gacha_pull_logs),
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
      coalesce(s.total_gold, 0) as total_gold,
      coalesce(s.max_caught, 0) as caught_count,
      s.last_region,
      coalesce(s.any_flagged, false) as is_flagged,
      coalesce(s.trainer_names, '{}'::text[]) as trainer_names,
      s.last_save_at,
      coalesce(ts.session_count, 0) as session_count,
      ts.last_seen_at,
      ts.last_version as app_version,
      ts.last_device as device_type,
      coalesce(ev.event_count, 0) as event_count,
      coalesce(gl.gacha_pull_count, 0) as gacha_pull_count,
      coalesce(gl.gacha_shiny_count, 0) as gacha_shiny_count,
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
        sum(private.safe_nonneg_int(save_data->'inventory'->'gold', 0))::bigint as total_gold,
        max((select count(*)::integer from jsonb_each_text(coalesce(save_data->'pokedex', '{}'::jsonb)) where value = 'caught')) as max_caught,
        (array_agg(save_data->>'regionId' order by updated_at desc))[1] as last_region,
        bool_or(is_flagged) as any_flagged,
        array_agg(coalesce(summary->>'trainerName', 'Eğitmen') order by slot) as trainer_names,
        max(updated_at) as last_save_at
      from public.game_saves gs
      where gs.user_id = u.id
    ) s on true
    left join lateral (
      select
        count(*)::integer as session_count,
        max(last_seen_at) as last_seen_at,
        (array_agg(app_version order by last_seen_at desc))[1] as last_version,
        (array_agg(device_type order by last_seen_at desc))[1] as last_device
      from private.telemetry_sessions t
      where t.user_id = u.id
    ) ts on true
    left join lateral (
      select count(*)::integer as event_count
      from private.telemetry_events e
      where e.user_id = u.id
    ) ev on true
    left join lateral (
      select
        count(*)::integer as gacha_pull_count,
        count(*) filter (where shiny = true)::integer as gacha_shiny_count
      from public.gacha_pull_logs g
      where g.user_id = u.id
    ) gl on true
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
  v_sessions jsonb;
  v_events jsonb;
  v_ledger jsonb;
  v_gacha_summary jsonb;
  v_gacha_logs jsonb;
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
    'total_session_sec', coalesce((select sum(duration_sec) from private.telemetry_sessions where user_id = u.id), 0),
    'total_events', (select count(*) from private.telemetry_events where user_id = u.id),
    'total_gacha_pulls', (select count(*) from public.gacha_pull_logs where user_id = u.id)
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
      'masteryCount', coalesce((select sum(jsonb_array_length(value)) from jsonb_each(coalesce(gs.save_data->'mastery', '{}'::jsonb)) where jsonb_typeof(value) = 'array'), 0),
      'claimedMilestonesCount', jsonb_array_length(coalesce(gs.save_data->'claimedMilestones', '[]'::jsonb)),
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

  select coalesce(jsonb_agg(row_to_json(s)), '[]'::jsonb) into v_sessions
  from (
    select session_id, slot, app_version, device_type, language, theme, started_at, last_seen_at, duration_sec, screen_secs
    from private.telemetry_sessions
    where user_id = p_user_id
    order by last_seen_at desc
    limit 25
  ) s;

  select coalesce(jsonb_agg(row_to_json(e)), '[]'::jsonb) into v_events
  from (
    select id, created_at, slot, session_id, event_type, region_id, species_id, payload
    from private.telemetry_events
    where user_id = p_user_id
    order by created_at desc
    limit 120
  ) e;

  select coalesce(jsonb_agg(row_to_json(l)), '[]'::jsonb) into v_ledger
  from (
    select id, created_at, slot, action, delta_gold, payload
    from public.economy_ledger
    where user_id = p_user_id
    order by created_at desc
    limit 100
  ) l;

  select jsonb_build_object(
    'totalPulls', count(*)::integer,
    'legendaryCount', count(*) filter (where rarity = 'Legendary')::integer,
    'epicCount', count(*) filter (where rarity = 'Epic')::integer,
    'rareCount', count(*) filter (where rarity = 'Rare')::integer,
    'shinyCount', count(*) filter (where shiny = true)::integer,
    'guaranteedCount', count(*) filter (where guaranteed = true)::integer,
    'dailyCount', count(*) filter (where banner = 'daily')::integer,
    'goldCount', count(*) filter (where banner = 'gold')::integer,
    'crystalCount', count(*) filter (where banner = 'crystal')::integer,
    'orbCount', count(*) filter (where banner = 'orb')::integer,
    'avgIvPct', coalesce(round(avg(iv_percent), 1), 0)
  ) into v_gacha_summary
  from public.gacha_pull_logs
  where user_id = p_user_id;

  select coalesce(jsonb_agg(row_to_json(gl)), '[]'::jsonb) into v_gacha_logs
  from (
    select id, created_at, slot, pull_seq, banner, payment, is_daily, batch_size,
           species_id, rarity, shiny, guaranteed, pity_before, pity_after, pinned_type, ivs, iv_percent
    from public.gacha_pull_logs
    where user_id = p_user_id
    order by id desc
    limit 120
  ) gl;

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
    'sessions', v_sessions,
    'events', v_events,
    'ledger', v_ledger,
    'gachaSummary', v_gacha_summary,
    'gachaLogs', v_gacha_logs,
    'anticheat', v_anticheat,
    'gifts', v_gifts
  );
end;
$$;

-- NEW: Global & Per-User Activity Logs Inspector RPC
create or replace function public.rpc_admin_user_logs(
  p_user_id uuid default null,
  p_event_type text default '',
  p_search text default '',
  p_slot smallint default null,
  p_days integer default 30,
  p_limit integer default 100,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days integer := least(365, greatest(1, coalesce(p_days, 30)));
  v_since timestamptz := now() - make_interval(days => v_days);
  v_type text := trim(coalesce(p_event_type, ''));
  v_q text := lower(trim(coalesce(p_search, '')));
  v_lim integer := least(200, greatest(1, coalesce(p_limit, 100)));
  v_off integer := greatest(0, coalesce(p_offset, 0));
  v_total integer := 0;
  v_rows jsonb;
  v_type_counts jsonb;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select coalesce(jsonb_object_agg(event_type, cnt), '{}'::jsonb)
  into v_type_counts
  from (
    select event_type, count(*)::integer as cnt
    from private.telemetry_events
    where created_at >= v_since
      and (p_user_id is null or user_id = p_user_id)
      and (p_slot is null or slot = p_slot)
    group by event_type
    order by cnt desc
  ) tc;

  with filtered as (
    select
      e.id,
      e.created_at,
      e.user_id,
      e.guest_id,
      e.is_guest,
      e.slot,
      e.session_id,
      e.event_type,
      e.region_id,
      e.species_id,
      e.payload,
      coalesce(p.username, case when e.is_guest then 'Misafir' else 'trainer' end) as username,
      u.email
    from private.telemetry_events e
    left join public.profiles p on p.id = e.user_id
    left join auth.users u on u.id = e.user_id
    where e.created_at >= v_since
      and (p_user_id is null or e.user_id = p_user_id)
      and (v_type = '' or v_type = 'all' or e.event_type = v_type)
      and (p_slot is null or e.slot = p_slot)
      and (
        v_q = ''
        or lower(coalesce(p.username, '')) like '%' || v_q || '%'
        or lower(coalesce(u.email, '')) like '%' || v_q || '%'
        or lower(coalesce(e.guest_id, '')) like '%' || v_q || '%'
        or lower(coalesce(e.event_type, '')) like '%' || v_q || '%'
        or lower(coalesce(e.region_id, '')) like '%' || v_q || '%'
        or lower(coalesce(e.species_id, '')) like '%' || v_q || '%'
        or lower(e.payload::text) like '%' || v_q || '%'
      )
  )
  select
    (select count(*)::integer from filtered),
    coalesce((
      select jsonb_agg(row_to_json(r))
      from (
        select * from filtered
        order by created_at desc, id desc
        limit v_lim offset v_off
      ) r
    ), '[]'::jsonb)
  into v_total, v_rows;

  return jsonb_build_object(
    'total', v_total,
    'typeCounts', v_type_counts,
    'logs', v_rows
  );
end;
$$;

-- NEW: Global & Per-User Gacha Pull Logs Inspector RPC
create or replace function public.rpc_admin_gacha_logs(
  p_user_id uuid default null,
  p_banner text default 'all',
  p_rarity text default 'all',
  p_shiny_only boolean default false,
  p_search text default '',
  p_days integer default 30,
  p_limit integer default 100,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days integer := least(365, greatest(1, coalesce(p_days, 30)));
  v_since timestamptz := now() - make_interval(days => v_days);
  v_banner text := coalesce(nullif(trim(p_banner), ''), 'all');
  v_rarity text := coalesce(nullif(trim(p_rarity), ''), 'all');
  v_q text := lower(trim(coalesce(p_search, '')));
  v_lim integer := least(200, greatest(1, coalesce(p_limit, 100)));
  v_off integer := greatest(0, coalesce(p_offset, 0));
  v_total integer := 0;
  v_summary jsonb;
  v_rows jsonb;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  with filtered as (
    select
      g.id,
      g.created_at,
      g.user_id,
      coalesce(p.username, 'trainer') as username,
      u.email,
      g.slot,
      g.pull_seq,
      g.banner,
      g.payment,
      g.is_daily,
      g.batch_size,
      g.species_id,
      g.rarity,
      g.shiny,
      g.guaranteed,
      g.pity_before,
      g.pity_after,
      g.pinned_type,
      g.ivs,
      g.iv_percent
    from public.gacha_pull_logs g
    left join public.profiles p on p.id = g.user_id
    left join auth.users u on u.id = g.user_id
    where g.created_at >= v_since
      and (p_user_id is null or g.user_id = p_user_id)
      and (v_banner = 'all' or g.banner = v_banner)
      and (v_rarity = 'all' or g.rarity = v_rarity)
      and (not coalesce(p_shiny_only, false) or g.shiny = true)
      and (
        v_q = ''
        or lower(coalesce(p.username, '')) like '%' || v_q || '%'
        or lower(coalesce(u.email, '')) like '%' || v_q || '%'
        or lower(g.species_id) like '%' || v_q || '%'
        or lower(coalesce(g.pinned_type, '')) like '%' || v_q || '%'
      )
  )
  select
    (select count(*)::integer from filtered),
    (select jsonb_build_object(
      'totalPulls', count(*)::integer,
      'legendaryCount', count(*) filter (where rarity = 'Legendary')::integer,
      'epicCount', count(*) filter (where rarity = 'Epic')::integer,
      'rareCount', count(*) filter (where rarity = 'Rare')::integer,
      'shinyCount', count(*) filter (where shiny = true)::integer,
      'guaranteedCount', count(*) filter (where guaranteed = true)::integer,
      'avgIvPct', coalesce(round(avg(iv_percent), 1), 0),
      'byBanner', jsonb_build_object(
        'daily', count(*) filter (where banner = 'daily')::integer,
        'gold', count(*) filter (where banner = 'gold')::integer,
        'crystal', count(*) filter (where banner = 'crystal')::integer,
        'orb', count(*) filter (where banner = 'orb')::integer
      )
    ) from filtered),
    coalesce((
      select jsonb_agg(row_to_json(r))
      from (
        select * from filtered
        order by id desc
        limit v_lim offset v_off
      ) r
    ), '[]'::jsonb)
  into v_total, v_summary, v_rows;

  return jsonb_build_object(
    'total', v_total,
    'summary', v_summary,
    'logs', v_rows
  );
end;
$$;

-- Fix & enhance rpc_admin_economy_gacha to use public.gacha_pull_logs + both gacha_pull & gacha_daily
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
  v_top_pulled jsonb;
  v_shop_ledger jsonb;
  v_wealth jsonb;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'totalTransactions', (select count(*)::integer from public.economy_ledger where action in ('gacha_pull', 'gacha_daily') and created_at >= v_since),
    'totalPulls', (select count(*)::integer from public.gacha_pull_logs where created_at >= v_since),
    'dailyPulls', (select count(*)::integer from public.gacha_pull_logs where banner = 'daily' and created_at >= v_since),
    'goldPulls', (select count(*)::integer from public.gacha_pull_logs where banner = 'gold' and created_at >= v_since),
    'crystalPulls', (select count(*)::integer from public.gacha_pull_logs where banner = 'crystal' and created_at >= v_since),
    'orbPulls', (select count(*)::integer from public.gacha_pull_logs where banner = 'orb' and created_at >= v_since),
    'tenPullPacks', (select count(*)::integer from public.economy_ledger where action in ('gacha_pull', 'gacha_daily') and private.safe_nonneg_int(payload->'count', 1) = 10 and created_at >= v_since),
    'goldSpent', coalesce((select sum(abs(least(0, delta_gold)))::bigint from public.economy_ledger where action in ('gacha_pull', 'gacha_daily') and created_at >= v_since), 0),
    'avgIvPct', coalesce((select round(avg(iv_percent), 1) from public.gacha_pull_logs where created_at >= v_since), 0),
    'shinyPulls', (select count(*)::integer from public.gacha_pull_logs where shiny = true and created_at >= v_since)
  ) into v_gacha_summary;

  select coalesce(jsonb_object_agg(rarity, jsonb_build_object('count', cnt, 'shiny', sh)), '{}'::jsonb)
  into v_rarity_dist
  from (
    select rarity, count(*)::integer as cnt, count(*) filter (where shiny = true)::integer as sh
    from public.gacha_pull_logs
    where created_at >= v_since
    group by rarity
  ) r;

  select coalesce(jsonb_agg(row_to_json(pt)), '[]'::jsonb) into v_pinned_dist
  from (
    select coalesce(pinned_type, 'none') as pinned_type, count(*)::integer as cnt
    from public.gacha_pull_logs
    where created_at >= v_since
    group by pinned_type
    order by cnt desc
  ) pt;

  select coalesce(jsonb_agg(row_to_json(tp)), '[]'::jsonb) into v_top_pulled
  from (
    select species_id, rarity, count(*)::integer as cnt, count(*) filter (where shiny = true)::integer as shiny_cnt
    from public.gacha_pull_logs
    where created_at >= v_since
    group by species_id, rarity
    order by cnt desc, species_id asc
    limit 20
  ) tp;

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
    'topPulled', v_top_pulled,
    'shopLedger', v_shop_ledger,
    'wealth', v_wealth
  );
end;
$$;

-- Update rpc_admin_security_health to return extended announcement metadata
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
    select id, title_tr, body_tr, title_en, body_en, severity, category,
           is_active, is_pinned, show_countdown, preview_before_start, show_on_title, show_in_game,
           starts_at, ends_at, created_at, updated_at
    from public.game_announcements
    order by is_pinned desc, created_at desc
    limit 50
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
-- 7. FUNCTION PERMISSIONS (Zero PUBLIC / anon grants on admin RPCs!)
-- ============================================================================

revoke all on function public.rpc_admin_overview(integer) from public, anon;
grant execute on function public.rpc_admin_overview(integer) to authenticated;

revoke all on function public.rpc_admin_players(text, text, integer, integer) from public, anon;
grant execute on function public.rpc_admin_players(text, text, integer, integer) to authenticated;

revoke all on function public.rpc_admin_player_detail(uuid) from public, anon;
grant execute on function public.rpc_admin_player_detail(uuid) to authenticated;

revoke all on function public.rpc_admin_user_logs(uuid, text, text, smallint, integer, integer, integer) from public, anon;
grant execute on function public.rpc_admin_user_logs(uuid, text, text, smallint, integer, integer, integer) to authenticated;

revoke all on function public.rpc_admin_gacha_logs(uuid, text, text, boolean, text, integer, integer, integer) from public, anon;
grant execute on function public.rpc_admin_gacha_logs(uuid, text, text, boolean, text, integer, integer, integer) to authenticated;

revoke all on function public.rpc_admin_economy_gacha(integer) from public, anon;
grant execute on function public.rpc_admin_economy_gacha(integer) to authenticated;

revoke all on function public.rpc_admin_security_health(integer) from public, anon;
grant execute on function public.rpc_admin_security_health(integer) to authenticated;
