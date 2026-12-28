-- Reddedilen kaydın içeriğini saklamadan takım ve PC boyutunu olay geçmişine ekle.
-- Yalnızca 0004'teki doğrulama hatası kaydını değiştir. Farklı tanıma dokunma.
do $migration$
declare
  def text := pg_get_functiondef('public.rpc_sync_cloud_save(smallint,integer,jsonb,boolean)'::regprocedure);
  prev text := $old$'flag', v_err, jsonb_build_object('revision', v_row.revision)$old$;
  next_detail text := prev || $extra$ ||
      case when v_err = 'invalid_party' then jsonb_build_object(
        'partySize', case when jsonb_typeof(p_save_data->'party') = 'array' then jsonb_array_length(p_save_data->'party') end,
        'pcSize', case when not (p_save_data ? 'pcBox') then 0
                       when jsonb_typeof(p_save_data->'pcBox') = 'array' then jsonb_array_length(p_save_data->'pcBox') end
      ) else '{}'::jsonb end$extra$;
begin
  if strpos(def, next_detail) > 0 or strpos(def, $detail$'partySize', case when jsonb_typeof(p_save_data->'party')$detail$) > 0 then return; end if;
  if array_length(string_to_array(def, prev), 1) is distinct from 2 then
    raise exception 'Beklenen kayıt doğrulama bloğu bulunamadı';
  end if;
  execute replace(def, prev, next_detail);
end;
$migration$;
