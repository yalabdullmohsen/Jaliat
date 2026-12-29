-- v816a (29/12/2026، يوسف: «هي نفسها»): للمسجد في السجل كتابات أخرى (aka)، فيُقرأ صفه في الكتاب باسمه المسجل بلا مسجد مكرر
create or replace function private.mosque_aka(p_dept text, p_text text) returns text language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
declare r record; t text := p_text;
begin
  for r in select e->>'name' nm, k from public.refs x, jsonb_array_elements(x.data->'list') e, jsonb_array_elements_text(case when jsonb_typeof(e->'aka') = 'array' then e->'aka' else '[]' end) k
            where x.id = private.ref_id(p_dept, 'mosques') and k ~ '\S+\s+\S+' order by length(k) desc loop
    t := replace(t, 'مسجد ' || r.k, 'مسجد ' || r.nm); end loop;   -- بعد «مسجد» وحدها: المحاضر قد يحمل الاسم نفسه
  return t; end $f$;
revoke all on function private.mosque_aka(text, text) from public, anon, authenticated;
do $do$ declare d text := pg_get_functiondef('private.pa_row_read(text,text,text,text,jsonb)'::regprocedure); a text := $x$raw text := btrim(coalesce(p_raw, '')); at_ int;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v816a: private.pa_row_read ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$raw text := private.mosque_aka(p_dept, btrim(coalesce(p_raw, ''))); at_ int;$x$); end $do$;
