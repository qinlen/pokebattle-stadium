-- Aynı revizyondaki aynı ret tekrar gönderildiğinde doğrulamayı koru.
-- Kilitli satır üzerinde karşılaştır. Yönetici kararını tekrarlanan istekle geri alma.
do $patch$
declare
  f text := pg_get_functiondef('public.rpc_sync_cloud_save(smallint,integer,jsonb,boolean)'::regprocedure);
  old_guard text := 'not coalesce(p_force, false) and p_expected_revision is not null and v_row.revision <> p_expected_revision';
  new_guard text := $guard$v_row.revision is distinct from p_expected_revision
     or (nullif(v_row.save_data->>'saveId','') is not null
         and (p_save_data->>'saveId') is distinct from (v_row.save_data->>'saveId'))$guard$;
  marker text := 'insert into private.anti_cheat_events (user_id, slot, severity, code, details)';
  retry_check text := $check$v_issue := jsonb_build_object(
      'revision', v_row.revision,
      'attempt', md5(jsonb_build_array(v_row.id, case
        when v_flag_code = 'playtime_regression' then p_save_data->'playtimeMs'
        when v_err = 'invalid_party' then jsonb_build_array(p_save_data->'party',p_save_data->'pcBox')
        when v_flag_code = 'orb_spike' then v_new_inv->'summonOrb'
        when v_flag_code = 'shard_spike' then v_new_inv->'summonShard'
        when v_flag_code = 'crystal_spike' then v_new_inv->'evoCrystal'
        when v_flag_code = 'masterball_spike' then v_new_inv->'masterball'
        when v_flag_code in ('gold_spike','gold_velocity') then v_new_inv->'gold'
        when jsonb_typeof(p_save_data) = 'object' then p_save_data - 'cloudWriteId' - 'playtimeMs'
        else p_save_data
      end)::text)
    );
    if exists (select 1 from private.anti_cheat_events e
      where e.user_id = v_user_id and e.slot = p_slot and e.code = coalesce(v_err, v_flag_code)
        and e.details @> v_issue) then
      return jsonb_build_object('ok', false, 'rejected', true, 'flagged', v_row.is_flagged,
        'code', coalesce(v_err, v_flag_code), 'repeated', true);
    end if;
    $check$;
begin
  if strpos(f, 'v_issue := jsonb_build_object(') > 0 then return; end if;
  if strpos(f, old_guard) = 0 or strpos(f, 'v_err text;') = 0
     or array_length(string_to_array(f, marker), 1) is distinct from 3
     or strpos(f, $a$'flag', v_err, jsonb_build_object('revision', v_row.revision)$a$) = 0
     or strpos(f, $a$'dt_sec', round(v_dt_sec)$a$) = 0 then
    raise exception 'Beklenen kayıt kontrolleri bulunamadı';
  end if;
  f := replace(f, old_guard, new_guard);
  f := replace(f, 'v_err text;', 'v_err text; v_issue jsonb;');
  f := replace(f, marker, retry_check || marker);
  f := replace(f, $a$'flag', v_err, jsonb_build_object('revision', v_row.revision)$a$, $a$'flag', v_err, v_issue$a$);
  f := replace(f, $a$'dt_sec', round(v_dt_sec)$a$, $a$'revision', v_row.revision, 'attempt', v_issue->>'attempt',
        'old_orbs', v_old_inv->'summonOrb', 'new_orbs', v_new_inv->'summonOrb',
        'dt_sec', round(v_dt_sec)$a$);
  execute f;
end;
$patch$;
