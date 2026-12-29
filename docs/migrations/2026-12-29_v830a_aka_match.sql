-- v830a (يوسف 29/12/2026): تصحيح اسم مسجد في السجل لا يقطع صفه في كتاب قديم كتبه بالكتابة السابقة. وحُذف سطر مكرر تركه v829a وv829b
create or replace function private.pa_match(p_seg text, p_lect text, p_mosque text, p_days integer[], p_time text)
 returns boolean language plpgsql stable set search_path to 'pg_catalog', 'public'
as $function$
declare s text := p_seg; w text; m text := private.pa_cmp(regexp_replace(btrim(coalesce(p_mosque, '')), '^(مسجد|جامع)\s+', '')); t text := private.pa_cmp(p_time); any_l boolean := false;
begin
  if coalesce(m, '') = '' or t = '' or cardinality(p_days) = 0 or strpos(s, t) = 0 then return false; end if;   -- الفحص الرخيص أولًا (v829a)
  for w in select private.pa_cmp(x) from regexp_split_to_table(coalesce(p_lect, ''), '\s*[/،]\s*|\s+و\s+') x loop
    continue when w = ''; any_l := true; if strpos(s, w) = 0 then return false; end if; s := replace(s, w, '|'); end loop;
  if not any_l then return false; end if;
  /* v830a: الكتاب يحمل كتابة أخرى مسجلة لاسم المسجد (aka) كأن صُحّح اسمه بعد الكتاب. لا يُقرأ السجل إلا إن طابق المحاضر والوقت */
  if strpos(s, m) = 0 then
    select private.pa_cmp(k) into m from public.refs x, jsonb_array_elements(x.data->'list') e, jsonb_array_elements_text(case when jsonb_typeof(e->'aka') = 'array' then e->'aka' else '[]' end) k
      where x.id ~ '(^|:)mosques$' and private.pa_cmp(e->>'name') = m and k ~ '\S+\s+\S+' and length(private.pa_cmp(k)) >= 6 and strpos(s, private.pa_cmp(k)) > 0
        /* اسم يشترك فيه مسجدان: للموظف */
        and not exists (select 1 from jsonb_array_elements(x.data->'list') e2 where private.pa_cmp(e2->>'name') = private.pa_cmp(k) or private.pa_cmp(e2->>'name') = m and not coalesce(e2->'aka' ? k, false))
      order by length(k) desc limit 1;
    if m is null then return false; end if; end if;
  s := replace(s, m, '|');
  if strpos(s, t) = 0 then return false; end if;
  return private.pa_days(replace(s, t, '|')) = p_days;
end $function$;
