-- v388: النشاط ينتهي بانتهاء موافقته، ولو كُتبت له نهاية أبعد منها. مطبّق على القاعدة في 16/12/2026
do $do$ declare s text; a text;
begin
  s := pg_get_functiondef((select oid from pg_proc where proname = 'act_effective_core' and pronamespace = 'public'::regnamespace));
  a := $q$coalesce(nullif(p_data->>'end', ''), nullif(p_doc->>'end', ''), '') collate "C" e$q$;
  if position(a in s) = 0 then return; end if;
  execute replace(s, a, $q$coalesce(least(nullif(p_data->>'end', '') collate "C", nullif(p_doc->>'end', '') collate "C"), '') collate "C" e$q$);
end $do$;
