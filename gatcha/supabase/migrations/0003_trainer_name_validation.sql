-- PokéBattle Stadium v0.48: Enforce mandatory trainer name (3-16 chars, letters incl. Turkish + digits only)

create or replace function private.compute_career_stats(p_save jsonb)
returns table (
  trainer_level integer, career_score integer, badges_count integer, pokedex_caught integer,
  tower_best_floor integer, total_wins integer, playtime_ms bigint, summary jsonb
)
language plpgsql stable set search_path = '' as $$
declare
  v_badges_count integer := 0; v_trainer_wins integer := 0; v_completed_quests integer := 0;
  v_pokedex_caught integer := 0; v_mastery_count integer := 0; v_tower_best integer := 0;
  v_eggs_hatched integer := 0; v_fishing_chain integer := 0; v_total_wins integer := 0;
  v_playtime_ms bigint := 0; v_xp integer := 0; v_level integer := 1;
  v_party_species jsonb := '[]'::jsonb; v_trainer_name text; v_region_id text; v_avatar text;
begin
  if jsonb_typeof(p_save->'badges') = 'array' then v_badges_count := jsonb_array_length(p_save->'badges'); end if;
  if jsonb_typeof(p_save->'defeatedNpcIds') = 'array' then
    select count(*)::integer into v_trainer_wins
    from jsonb_array_elements_text(p_save->'defeatedNpcIds') as d(npc_id)
    join private.valid_trainers vt on vt.npc_id = d.npc_id;
  end if;
  if jsonb_typeof(p_save->'journal'->'entries') = 'object' then
    select count(*)::integer into v_completed_quests
    from jsonb_each(p_save->'journal'->'entries') as e(k, v)
    where jsonb_typeof(v) = 'object' and coalesce((v->>'finished')::boolean, false) = true;
  end if;
  if jsonb_typeof(p_save->'pokedex') = 'object' then
    select count(*)::integer into v_pokedex_caught
    from jsonb_each_text(p_save->'pokedex') as px(k, v) where v = 'caught';
  end if;
  if jsonb_typeof(p_save->'mastery') = 'object' then
    select coalesce(sum(case when jsonb_typeof(v) = 'array' then jsonb_array_length(v) else 0 end), 0)::integer
    into v_mastery_count from jsonb_each(p_save->'mastery') as m(k, v);
  end if;
  v_tower_best := private.safe_nonneg_int(p_save->'tower'->'bestFloor', 0);
  v_eggs_hatched := private.safe_nonneg_int(p_save->'eggsHatched', 0);
  v_fishing_chain := private.safe_nonneg_int(p_save->'fishingBestChain', 0);
  v_total_wins := least(999999, private.safe_nonneg_int(p_save->'trainerProfile'->'totalWins', 0));
  if jsonb_typeof(p_save->'playtimeMs') = 'number' then
    v_playtime_ms := greatest(0, least(3600000000, trunc((p_save->>'playtimeMs')::numeric)::bigint));
  end if;
  v_xp := greatest(0, round(
    v_trainer_wins * 65 + v_badges_count * 450 + v_completed_quests * 55 + v_pokedex_caught * 18 +
    v_mastery_count * 90 + v_tower_best * 75 + v_eggs_hatched * 35 + v_fishing_chain * 15 +
    least(2000, v_total_wins * 4)
  )::integer);
  v_level := private.trainer_level_from_xp(v_xp);
  if jsonb_typeof(p_save->'party') = 'array' then
    select coalesce(jsonb_agg(m->>'speciesId'), '[]'::jsonb) into v_party_species
    from (select value as m from jsonb_array_elements(p_save->'party') with ordinality as t(value, ord) order by ord limit 4) sub
    where jsonb_typeof(m->'speciesId') = 'string';
  end if;
  v_trainer_name := coalesce(nullif(left(trim(coalesce(p_save->>'trainerName', '')), 16), ''), 'Eğitmen');
  v_region_id := coalesce(nullif(p_save->>'regionId', ''), 'verdant-meadow');
  v_avatar := case when jsonb_typeof(p_save->'avatarSpeciesId') = 'string' then left(p_save->>'avatarSpeciesId', 48) else null end;
  return query select v_level, v_xp, v_badges_count, v_pokedex_caught, v_tower_best, v_total_wins, v_playtime_ms,
    jsonb_build_object('trainerName', v_trainer_name, 'trainerLevel', v_level, 'badgesCount', v_badges_count,
      'regionId', v_region_id, 'playtimeMs', v_playtime_ms, 'partySpecies', v_party_species, 'avatarSpeciesId', v_avatar);
end;
$$;

create or replace function private.validate_save_structure(p_save jsonb)
returns text language plpgsql stable set search_path = '' as $$
declare
  v_err text; v_trainer_name text; v_region text; v_badge text; v_badge_count integer; v_unique_badges integer;
  v_inv jsonb; v_base jsonb := private.default_inventory(); v_key text; v_val numeric; v_cap numeric;
begin
  if p_save is null or jsonb_typeof(p_save) <> 'object' then return 'invalid_schema'; end if;
  if octet_length(p_save::text) > 1500000 then return 'payload_too_large'; end if;
  if coalesce(private.safe_nonneg_int(p_save->'schemaVersion', 0), 0) <> 3 then return 'invalid_schema'; end if;
  if jsonb_typeof(p_save->'trainerName') <> 'string' then return 'invalid_trainer_name'; end if;
  v_trainer_name := trim(p_save->>'trainerName');
  if v_trainer_name !~ '^[A-Za-z0-9ÇçĞğİıÖöŞşÜü]{3,16}$' then return 'invalid_trainer_name'; end if;
  v_region := p_save->>'regionId';
  if v_region is null or not exists (select 1 from private.valid_regions where region_id = v_region) then return 'invalid_region'; end if;
  if jsonb_typeof(p_save->'badges') <> 'array' then return 'invalid_badge'; end if;
  v_badge_count := jsonb_array_length(p_save->'badges');
  if v_badge_count > 6 then return 'invalid_badge'; end if;
  select count(distinct b) into v_unique_badges from jsonb_array_elements_text(p_save->'badges') as t(b);
  if v_unique_badges <> v_badge_count then return 'invalid_badge'; end if;
  for v_badge in select jsonb_array_elements_text(p_save->'badges') loop
    if not exists (select 1 from private.valid_badges where badge_id = v_badge) then return 'invalid_badge'; end if;
  end loop;
  if jsonb_typeof(p_save->'party') <> 'array' then return 'invalid_party'; end if;
  if jsonb_array_length(p_save->'party') < 1 or jsonb_array_length(p_save->'party') > 4 then return 'invalid_party'; end if;
  v_err := private.validate_mon_array(p_save->'party');
  if v_err is not null then return v_err; end if;
  if p_save ? 'pcBox' and jsonb_typeof(p_save->'pcBox') <> 'null' then
    if jsonb_typeof(p_save->'pcBox') <> 'array' or jsonb_array_length(p_save->'pcBox') > 300 then return 'invalid_party'; end if;
    v_err := private.validate_mon_array(p_save->'pcBox');
    if v_err is not null then return v_err; end if;
  end if;
  v_inv := p_save->'inventory';
  if v_inv is null or jsonb_typeof(v_inv) <> 'object' then return 'invalid_inventory'; end if;
  for v_key in select jsonb_object_keys(v_base) loop
    if not (v_inv ? v_key) then continue; end if;
    if jsonb_typeof(v_inv->v_key) <> 'number' then return 'invalid_inventory'; end if;
    v_val := (v_inv->>v_key)::numeric;
    if v_val <> trunc(v_val) or v_val < 0 then return 'invalid_inventory'; end if;
    v_cap := case v_key when 'gold' then 2000000 when 'masterball' then 50 when 'evoCrystal' then 200 when 'summonOrb' then 200 when 'summonShard' then 3000 else 999 end;
    if v_val > v_cap then return 'inventory_ceiling'; end if;
  end loop;
  return null;
end;
$$;
