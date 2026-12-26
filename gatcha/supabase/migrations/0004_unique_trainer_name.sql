-- PokéBattle Stadium v0.50: Enforce globally unique trainer names (case-insensitive, Turkish İ/i safe)

create or replace function private.trainer_name_key(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(lower(trim(coalesce(p_name, ''))), chr(775), '');
$$;

create unique index if not exists game_saves_trainer_name_unique_idx
  on public.game_saves (private.trainer_name_key(save_data->>'trainerName'))
  where private.trainer_name_key(save_data->>'trainerName') <> '';

create or replace function public.rpc_check_trainer_name(
  p_name text,
  p_exclude_slot smallint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_key text;
  v_taken boolean := false;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  v_key := private.trainer_name_key(p_name);
  if v_key = '' then
    return jsonb_build_object('available', false);
  end if;

  select exists (
    select 1
    from public.game_saves gs
    where private.trainer_name_key(gs.save_data->>'trainerName') = v_key
      and not (gs.user_id = v_user_id and p_exclude_slot is not null and gs.slot = p_exclude_slot)
  ) into v_taken;

  return jsonb_build_object('available', not v_taken);
end;
$$;

revoke all on function public.rpc_check_trainer_name(text, smallint) from public, anon;
grant execute on function public.rpc_check_trainer_name(text, smallint) to authenticated;

create or replace function public.rpc_create_cloud_slot(
  p_slot smallint,
  p_save_data jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_err text;
  v_name_key text;
  v_constraint text;
  v_starter text;
  v_starter_level integer;
  v_default_inv jsonb := private.default_inventory();
  v_default_gacha jsonb := '{"pulls":0,"pity":0}'::jsonb;
  v_clean_save jsonb;
  v_summary jsonb;
  v_economy jsonb;
  v_updated_at timestamptz;
  v_playtime bigint := 0;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;
  if p_slot is null or p_slot not between 1 and 3 then
    return jsonb_build_object('ok', false, 'rejected', true, 'flagged', false, 'code', 'invalid_slot');
  end if;

  v_err := private.validate_save_structure(p_save_data);
  if v_err is not null then
    return jsonb_build_object('ok', false, 'rejected', true, 'flagged', true, 'code', v_err);
  end if;

  -- Global trainer name uniqueness (do not flag as anti-cheat)
  v_name_key := private.trainer_name_key(p_save_data->>'trainerName');
  if exists (
    select 1
    from public.game_saves gs
    where private.trainer_name_key(gs.save_data->>'trainerName') = v_name_key
  ) then
    return jsonb_build_object('ok', false, 'rejected', true, 'flagged', false, 'code', 'trainer_name_taken');
  end if;

  -- Clean starter invariants (blocks local save injection into new slots)
  if jsonb_array_length(p_save_data->'party') <> 1 then
    return jsonb_build_object('ok', false, 'rejected', true, 'flagged', true, 'code', 'starter_party_invalid');
  end if;
  v_starter := p_save_data->'party'->0->>'speciesId';
  v_starter_level := private.safe_nonneg_int(p_save_data->'party'->0->'level', 0);
  if not exists (select 1 from private.valid_starters where species_id = v_starter) or v_starter_level <> 5 then
    return jsonb_build_object('ok', false, 'rejected', true, 'flagged', true, 'code', 'starter_invalid');
  end if;
  if p_save_data ? 'pcBox' and jsonb_typeof(p_save_data->'pcBox') = 'array' and jsonb_array_length(p_save_data->'pcBox') > 0 then
    return jsonb_build_object('ok', false, 'rejected', true, 'flagged', true, 'code', 'starter_pcbox_invalid');
  end if;
  if jsonb_array_length(p_save_data->'badges') > 0 then
    return jsonb_build_object('ok', false, 'rejected', true, 'flagged', true, 'code', 'starter_badges_invalid');
  end if;
  if jsonb_typeof(p_save_data->'playtimeMs') = 'number' then
    v_playtime := trunc((p_save_data->>'playtimeMs')::numeric)::bigint;
  end if;
  if v_playtime < 0 or v_playtime > 60000 then
    return jsonb_build_object('ok', false, 'rejected', true, 'flagged', true, 'code', 'starter_playtime_invalid');
  end if;

  -- Force authoritative starting inventory and gacha state
  v_clean_save := jsonb_set(p_save_data, '{inventory}', v_default_inv, true);
  v_clean_save := jsonb_set(v_clean_save, '{gacha}', v_default_gacha, true);
  v_clean_save := jsonb_set(v_clean_save, '{schemaVersion}', '3'::jsonb, true);

  v_economy := jsonb_build_object(
    'inventory', v_default_inv,
    'gacha', jsonb_build_object('pulls', 0, 'pity', 0, 'pinnedType', null, 'lastDailyDate', null),
    'sales_total', 0,
    'recent_grants', '[]'::jsonb
  );

  select summary into v_summary from private.compute_career_stats(v_clean_save);

  begin
    insert into public.game_saves (
      user_id, slot, schema_version, revision, summary, save_data, server_economy, is_flagged, flag_reason, last_verified_at
    ) values (
      v_user_id, p_slot, 3, 1, v_summary, v_clean_save, v_economy, false, null, now()
    )
    returning updated_at into v_updated_at;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'game_saves_trainer_name_unique_idx' then
      return jsonb_build_object('ok', false, 'rejected', true, 'flagged', false, 'code', 'trainer_name_taken');
    end if;
    return jsonb_build_object('ok', false, 'conflict', true, 'reason', 'slot_exists');
  end;

  insert into public.economy_ledger (user_id, slot, action, delta_gold, payload)
  values (v_user_id, p_slot, 'init_slot', 400, jsonb_build_object('starter', v_starter));

  perform private.refresh_leaderboard(v_user_id, p_slot, v_clean_save, false);

  return jsonb_build_object(
    'ok', true,
    'revision', 1,
    'updated_at', v_updated_at,
    'inventory', v_default_inv,
    'gacha', v_default_gacha
  );
end;
$$;

create or replace function public.rpc_sync_cloud_save(
  p_slot smallint,
  p_expected_revision integer,
  p_save_data jsonb,
  p_force boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_row public.game_saves%rowtype;
  v_err text;
  v_name_key text;
  v_constraint text;
  v_dt_sec numeric;
  v_old_inv jsonb;
  v_new_inv jsonb;
  v_old_playtime bigint := 0;
  v_new_playtime bigint := 0;
  v_old_gold integer;
  v_new_gold integer;
  v_gold_delta integer;
  v_max_gold_delta integer;
  v_crystal_delta integer;
  v_orb_delta integer;
  v_shard_delta integer;
  v_masterball_delta integer;
  v_old_badges integer;
  v_new_badges integer;
  v_old_tower integer;
  v_new_tower integer;
  v_candy_allowance integer;
  v_level_spike boolean := false;
  v_unexplained_legends integer := 0;
  v_recent_grants jsonb;
  v_kept_grants jsonb := '[]'::jsonb;
  v_srv_gacha jsonb;
  v_merged_gacha jsonb;
  v_pinned jsonb;
  v_clean_save jsonb;
  v_new_economy jsonb;
  v_summary jsonb;
  v_next_rev integer;
  v_updated_at timestamptz;
  v_flag_code text := null;
  v_flag_hard boolean := true;
  v_all_new_uids text[];
  v_grant jsonb;
  v_grant_species text;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;
  if p_slot is null or p_slot not between 1 and 3 then
    return jsonb_build_object('ok', false, 'rejected', true, 'flagged', false, 'code', 'invalid_slot');
  end if;

  select * into v_row
  from public.game_saves
  where user_id = v_user_id and slot = p_slot
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'conflict', true, 'reason', 'slot_missing');
  end if;

  if not coalesce(p_force, false) and p_expected_revision is not null and v_row.revision <> p_expected_revision then
    return jsonb_build_object('ok', false, 'conflict', true, 'reason', 'revision_mismatch');
  end if;

  v_err := private.validate_save_structure(p_save_data);
  if v_err is not null then
    insert into private.anti_cheat_events (user_id, slot, severity, code, details)
    values (v_user_id, p_slot, 'flag', v_err, jsonb_build_object('revision', v_row.revision));
    update public.game_saves set is_flagged = true, flag_reason = v_err where id = v_row.id;
    update public.leaderboard_entries set is_verified = false, updated_at = now() where user_id = v_user_id and slot = p_slot;
    return jsonb_build_object('ok', false, 'rejected', true, 'flagged', true, 'code', v_err);
  end if;

  -- Global trainer name uniqueness (excluding this user's current slot; never anti-cheat flag)
  v_name_key := private.trainer_name_key(p_save_data->>'trainerName');
  if exists (
    select 1
    from public.game_saves gs
    where private.trainer_name_key(gs.save_data->>'trainerName') = v_name_key
      and not (gs.user_id = v_user_id and gs.slot = p_slot)
  ) then
    return jsonb_build_object('ok', false, 'rejected', true, 'flagged', false, 'code', 'trainer_name_taken');
  end if;

  v_dt_sec := greatest(10, least(86400, extract(epoch from (now() - v_row.updated_at))));
  v_old_inv := private.normalize_inventory(coalesce(nullif(v_row.server_economy->'inventory', 'null'::jsonb), v_row.save_data->'inventory'));
  v_new_inv := private.normalize_inventory(p_save_data->'inventory');

  if jsonb_typeof(v_row.save_data->'playtimeMs') = 'number' then
    v_old_playtime := trunc((v_row.save_data->>'playtimeMs')::numeric)::bigint;
  end if;
  if jsonb_typeof(p_save_data->'playtimeMs') = 'number' then
    v_new_playtime := trunc((p_save_data->>'playtimeMs')::numeric)::bigint;
  end if;

  -- Delta checks (Level 1 + Level 2)
  if v_new_playtime < v_old_playtime - 10000 then
    v_flag_code := 'playtime_regression';
  end if;

  if v_flag_code is null then
    v_old_gold := (v_old_inv->>'gold')::integer;
    v_new_gold := (v_new_inv->>'gold')::integer;
    v_gold_delta := v_new_gold - v_old_gold;
    v_max_gold_delta := 15000 + floor(v_dt_sec * 45)::integer;
    if v_gold_delta > v_max_gold_delta then
      v_flag_code := case when v_gold_delta > 50000 then 'gold_spike' else 'gold_velocity' end;
      v_flag_hard := (v_gold_delta > 50000);
    end if;
  end if;

  if v_flag_code is null then
    v_crystal_delta := (v_new_inv->>'evoCrystal')::integer - (v_old_inv->>'evoCrystal')::integer;
    if v_crystal_delta > 5 then
      v_flag_code := 'crystal_spike';
    end if;
  end if;

  if v_flag_code is null then
    v_orb_delta := (v_new_inv->>'summonOrb')::integer - (v_old_inv->>'summonOrb')::integer;
    if v_orb_delta > 3 then
      v_flag_code := 'orb_spike';
    end if;
  end if;

  if v_flag_code is null then
    v_shard_delta := (v_new_inv->>'summonShard')::integer - (v_old_inv->>'summonShard')::integer;
    if v_shard_delta > (30 + floor(v_dt_sec * 0.25)::integer) then
      v_flag_code := 'shard_spike';
    end if;
  end if;

  if v_flag_code is null then
    v_masterball_delta := (v_new_inv->>'masterball')::integer - (v_old_inv->>'masterball')::integer;
    if v_masterball_delta > 2 then
      v_flag_code := 'masterball_spike';
    end if;
  end if;

  if v_flag_code is null then
    v_old_badges := case when jsonb_typeof(v_row.save_data->'badges') = 'array' then jsonb_array_length(v_row.save_data->'badges') else 0 end;
    v_new_badges := jsonb_array_length(p_save_data->'badges');
    if (v_new_badges - v_old_badges) > (case when v_dt_sec < 60 then 1 else 2 end) then
      v_flag_code := 'badge_spike';
    end if;
  end if;

  if v_flag_code is null then
    v_old_tower := private.safe_nonneg_int(v_row.save_data->'tower'->'bestFloor', 0);
    v_new_tower := private.safe_nonneg_int(p_save_data->'tower'->'bestFloor', 0);
    if (v_new_tower - v_old_tower) > (10 + floor(v_dt_sec / 60)::integer) then
      v_flag_code := 'tower_spike';
    end if;
  end if;

  if v_flag_code is null then
    v_candy_allowance :=
      greatest(0, (v_old_inv->>'xpCandyL')::integer - (v_new_inv->>'xpCandyL')::integer) +
      greatest(0, (v_old_inv->>'xpCandyM')::integer - (v_new_inv->>'xpCandyM')::integer) +
      greatest(0, (v_old_inv->>'xpCandyS')::integer - (v_new_inv->>'xpCandyS')::integer);

    with old_mons as (
      select value->>'uid' as uid, private.safe_nonneg_int(value->'level', 1) as lvl
      from jsonb_array_elements(coalesce(v_row.save_data->'party', '[]'::jsonb) || coalesce(v_row.save_data->'pcBox', '[]'::jsonb))
      where jsonb_typeof(value) = 'object' and value ? 'uid'
    ),
    new_mons as (
      select value->>'uid' as uid, private.safe_nonneg_int(value->'level', 1) as lvl
      from jsonb_array_elements(coalesce(p_save_data->'party', '[]'::jsonb) || coalesce(p_save_data->'pcBox', '[]'::jsonb))
      where jsonb_typeof(value) = 'object' and value ? 'uid'
    )
    select exists (
      select 1
      from new_mons n
      join old_mons o on o.uid = n.uid
      where (n.lvl - o.lvl) > (15 + v_candy_allowance + floor(v_dt_sec / 30)::integer)
    ) into v_level_spike;

    if v_level_spike then
      v_flag_code := 'level_spike';
    end if;
  end if;

  v_recent_grants := coalesce(v_row.server_economy->'recent_grants', '[]'::jsonb);

  if v_flag_code is null then
    with old_legs as (
      select value->>'uid' as uid, value->>'speciesId' as species_id
      from jsonb_array_elements(coalesce(v_row.save_data->'party', '[]'::jsonb) || coalesce(v_row.save_data->'pcBox', '[]'::jsonb)) m
      join private.valid_species vs on vs.species_id = (m->>'speciesId') and vs.rarity = 'Legendary'
    ),
    new_legs as (
      select value->>'uid' as uid, value->>'speciesId' as species_id
      from jsonb_array_elements(coalesce(p_save_data->'party', '[]'::jsonb) || coalesce(p_save_data->'pcBox', '[]'::jsonb)) m
      join private.valid_species vs on vs.species_id = (m->>'speciesId') and vs.rarity = 'Legendary'
    ),
    added_by_species as (
      select species_id, count(*)::integer as cnt
      from new_legs n
      where not exists (select 1 from old_legs o where o.uid = n.uid)
      group by species_id
    ),
    granted_by_species as (
      select g->>'speciesId' as species_id, count(*)::integer as cnt
      from jsonb_array_elements(v_recent_grants) g
      group by g->>'speciesId'
    )
    select coalesce(sum(greatest(0, a.cnt - coalesce(gr.cnt, 0))), 0)::integer
    into v_unexplained_legends
    from added_by_species a
    left join granted_by_species gr on gr.species_id = a.species_id;

    if v_unexplained_legends > 2 then
      v_flag_code := 'legendary_injection';
    end if;
  end if;

  if v_flag_code is not null then
    insert into private.anti_cheat_events (user_id, slot, severity, code, details)
    values (
      v_user_id,
      p_slot,
      case when v_flag_hard then 'flag' else 'block' end,
      v_flag_code,
      jsonb_build_object(
        'dt_sec', round(v_dt_sec),
        'old_gold', coalesce((v_old_inv->>'gold')::integer, 0),
        'new_gold', coalesce((v_new_inv->>'gold')::integer, 0),
        'unexplained_legends', v_unexplained_legends
      )
    );
    if v_flag_hard then
      update public.game_saves set is_flagged = true, flag_reason = v_flag_code where id = v_row.id;
      update public.leaderboard_entries set is_verified = false, updated_at = now() where user_id = v_user_id and slot = p_slot;
    end if;
    return jsonb_build_object('ok', false, 'rejected', true, 'flagged', v_flag_hard, 'code', v_flag_code);
  end if;

  -- Preserve server-authoritative gacha counters (client may only update pinnedType)
  v_srv_gacha := coalesce(v_row.server_economy->'gacha', '{"pulls":0,"pity":0}'::jsonb);
  v_pinned := case
    when jsonb_typeof(p_save_data->'gacha'->'pinnedType') = 'string' then p_save_data->'gacha'->'pinnedType'
    else 'null'::jsonb
  end;
  v_merged_gacha := jsonb_build_object(
    'pulls', private.safe_nonneg_int(v_srv_gacha->'pulls', 0),
    'pity', least(59, private.safe_nonneg_int(v_srv_gacha->'pity', 0))
  );
  if v_srv_gacha ? 'lastDailyDate' and jsonb_typeof(v_srv_gacha->'lastDailyDate') = 'string' then
    v_merged_gacha := jsonb_set(v_merged_gacha, '{lastDailyDate}', v_srv_gacha->'lastDailyDate');
  end if;
  if v_pinned <> 'null'::jsonb then
    v_merged_gacha := jsonb_set(v_merged_gacha, '{pinnedType}', v_pinned);
  end if;

  -- Consume matched recent_grants once synced into roster
  select coalesce(array_agg(m->>'speciesId'), array[]::text[])
  into v_all_new_uids
  from jsonb_array_elements(coalesce(p_save_data->'party', '[]'::jsonb) || coalesce(p_save_data->'pcBox', '[]'::jsonb)) m;

  for v_grant in select value from jsonb_array_elements(v_recent_grants) loop
    v_grant_species := v_grant->>'speciesId';
    if not (v_grant_species = any(v_all_new_uids)) then
      v_kept_grants := v_kept_grants || jsonb_build_array(v_grant);
    end if;
  end loop;

  v_clean_save := jsonb_set(p_save_data, '{inventory}', v_new_inv, true);
  v_clean_save := jsonb_set(v_clean_save, '{gacha}', v_merged_gacha, true);
  v_clean_save := jsonb_set(v_clean_save, '{schemaVersion}', '3'::jsonb, true);

  v_new_economy := jsonb_build_object(
    'inventory', v_new_inv,
    'gacha', jsonb_build_object(
      'pulls', private.safe_nonneg_int(v_merged_gacha->'pulls', 0),
      'pity', least(59, private.safe_nonneg_int(v_merged_gacha->'pity', 0)),
      'pinnedType', v_merged_gacha->'pinnedType',
      'lastDailyDate', v_merged_gacha->'lastDailyDate'
    ),
    'sales_total', private.safe_nonneg_int(v_row.server_economy->'sales_total', 0),
    'recent_grants', v_kept_grants
  );

  v_next_rev := v_row.revision + 1;
  select summary into v_summary from private.compute_career_stats(v_clean_save);

  begin
    update public.game_saves set
      schema_version = 3,
      revision = v_next_rev,
      summary = v_summary,
      save_data = v_clean_save,
      server_economy = v_new_economy,
      last_verified_at = now()
    where id = v_row.id
    returning updated_at into v_updated_at;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'game_saves_trainer_name_unique_idx' then
      return jsonb_build_object('ok', false, 'rejected', true, 'flagged', false, 'code', 'trainer_name_taken');
    end if;
    return jsonb_build_object('ok', false, 'conflict', true, 'reason', 'slot_exists');
  end;

  perform private.refresh_leaderboard(v_user_id, p_slot, v_clean_save, v_row.is_flagged);

  return jsonb_build_object(
    'ok', true,
    'revision', v_next_rev,
    'updated_at', v_updated_at,
    'is_flagged', v_row.is_flagged,
    'inventory', v_new_inv,
    'gacha', v_merged_gacha
  );
end;
$$;

revoke all on function public.rpc_create_cloud_slot(smallint, jsonb) from public, anon;
revoke all on function public.rpc_sync_cloud_save(smallint, integer, jsonb, boolean) from public, anon;
grant execute on function public.rpc_create_cloud_slot(smallint, jsonb) to authenticated;
grant execute on function public.rpc_sync_cloud_save(smallint, integer, jsonb, boolean) to authenticated;
