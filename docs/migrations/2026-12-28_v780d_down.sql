-- تراجع v780d (قبل تراجع v780c وv780b)
do $do$ declare d text := pg_get_functiondef('public.source_conflicts()'::regprocedure); a text := $a$z.pp is null and z.pt !~ '[0-9]|بعد|قبل|بين' and (z.ap is not null$a$; b text := $b$z.pp is null and z.pt !~ '[0-9]' and (z.ap is not null$b$;
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v780d down: النص المتوقع غير موجود مرة واحدة'; end if;
  execute replace(d, a, b); end $do$;
