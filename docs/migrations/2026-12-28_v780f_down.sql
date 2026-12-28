-- تراجع v780f (قبل تراجع v780c وv780b)
do $do$ declare d text := pg_get_functiondef('public.source_conflicts()'::regprocedure); a text := $a$'permit_act', case when y.nt and not y.bl then 'تصريح بلا وقت مكتوب' else 'تصريح يختلف عن نشاطه في المحاضر أو الوقت' end,$a$; b text := $b$'permit_act', 'تصريح يختلف عن نشاطه في المحاضر أو الوقت',$b$;
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v780f down: النص المتوقع غير موجود مرة واحدة'; end if;
  execute replace(d, a, b); end $do$;
