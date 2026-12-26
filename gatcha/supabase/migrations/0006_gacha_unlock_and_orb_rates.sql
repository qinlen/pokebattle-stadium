-- 0006_gacha_unlock_and_orb_rates.sql
-- Removes badge/BST/rarity locks from server-side gacha pulls and gives
-- Special Orb ('orb') boosted rarity, shiny, and IV odds over Crystal.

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
  v_perfect_idx integer[];
  v_idx integer;
  v_pulls_out jsonb := '[]'::jsonb;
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
    v_guaranteed := (v_pity + 1) >= 60;
    v_picked := false;
    v_pick_species := null;
    v_pick_rarity := null;

    if v_guaranteed then
      -- Guaranteed Legendary (pinnedType honored when available); full pool always unlocked
      if p_pinned_type is not null and p_pinned_type <> '' then
        select coalesce(sum(case when p_payment = 'gold' then summon_weight else crystal_weight end), 0)
        into v_total_w
        from private.gacha_species
        where rarity = 'Legendary' and (p_pinned_type = any(types));
        if v_total_w > 0 then
          v_roll := random() * v_total_w;
          v_acc := 0;
          for v_pick in
            select species_id, rarity, (case when p_payment = 'gold' then summon_weight else crystal_weight end) as w
            from private.gacha_species
            where rarity = 'Legendary' and (p_pinned_type = any(types))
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
      -- Bucket selection matching bannerWeights in src/utils/gacha.ts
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

    -- Server-side shiny & IV roll (orb > crystal > gold)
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

    v_pulls := v_pulls + 1;
    v_pity := case when v_guaranteed or v_pick_rarity = 'Legendary' then 0 else v_pity + 1 end;

    v_pulls_out := v_pulls_out || jsonb_build_array(jsonb_build_object(
      'speciesId', v_pick_species,
      'rarity', v_pick_rarity,
      'shiny', v_shiny,
      'guaranteed', v_guaranteed,
      'ivs', v_ivs
    ));

    if v_pick_rarity = 'Legendary' then
      v_recent_grants := v_recent_grants || jsonb_build_array(jsonb_build_object('speciesId', v_pick_species));
    end if;
  end loop;

  v_new_gacha := jsonb_build_object('pulls', v_pulls, 'pity', v_pity);
  if v_last_daily is not null then
    v_new_gacha := jsonb_set(v_new_gacha, '{lastDailyDate}', to_jsonb(v_last_daily));
  end if;
  if p_pinned_type is not null and p_pinned_type <> '' then
    v_new_gacha := jsonb_set(v_new_gacha, '{pinnedType}', to_jsonb(p_pinned_type));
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
    jsonb_build_object('payment', p_payment, 'count', p_count, 'pulls', v_pulls_out)
  );

  return jsonb_build_object(
    'ok', true,
    'pulls', v_pulls_out,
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
