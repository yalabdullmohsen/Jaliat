-- تراجع v816a
do $do$ declare d text := pg_get_functiondef('private.pa_row_read(text,text,text,text,jsonb)'::regprocedure); a text := $x$raw text := private.mosque_aka(p_dept, btrim(coalesce(p_raw, ''))); at_ int;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v816a: private.pa_row_read ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$raw text := btrim(coalesce(p_raw, '')); at_ int;$x$); end $do$;
drop function if exists private.mosque_aka(text, text);
