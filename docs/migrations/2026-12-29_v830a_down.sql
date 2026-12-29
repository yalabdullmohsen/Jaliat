-- تراجع v830a: pa_match كما كانت بعد v829b. لا يمس صفًا واحدًا
CREATE OR REPLACE FUNCTION private.pa_match(p_seg text, p_lect text, p_mosque text, p_days integer[], p_time text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare s text := p_seg; w text; m text := private.pa_cmp(regexp_replace(btrim(coalesce(p_mosque, '')), '^(مسجد|جامع)\s+', '')); t text := private.pa_cmp(p_time); any_l boolean := false;
begin
  if coalesce(m, '') = '' or t = '' or cardinality(p_days) = 0 then return false; end if;
  if strpos(s, m) = 0 or strpos(s, t) = 0 then return false; end if;   -- v829a: الفحص الرخيص أولًا. ما يُستبدل أدناه يصير «|» فلا يُنشئ اسمًا ولا وقتًا لم يكن
  for w in select private.pa_cmp(x) from regexp_split_to_table(coalesce(p_lect, ''), '\s*[/،]\s*|\s+و\s+') x loop
    continue when w = ''; any_l := true; if strpos(s, w) = 0 then return false; end if; s := replace(s, w, '|'); end loop;
  if not any_l or strpos(s, m) = 0 then return false; end if; s := replace(s, m, '|');
  if strpos(s, t) = 0 then return false; end if;
  return private.pa_days(replace(s, t, '|')) = p_days;
end $function$;
