-- v780f: «تصريح بلا وقت مكتوب» مجموعة مستقلة بإجرائها، فلا يظهر إجراؤها فوق الحالات المختلفة. التراجع: 2026-12-28_v780f_down.sql
do $do$ declare d text := pg_get_functiondef('public.source_conflicts()'::regprocedure); a text := $a$'permit_act', 'تصريح يختلف عن نشاطه في المحاضر أو الوقت',$a$; b text := $b$'permit_act', case when y.nt and not y.bl then 'تصريح بلا وقت مكتوب' else 'تصريح يختلف عن نشاطه في المحاضر أو الوقت' end,$b$;
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v780f: النص المتوقع غير موجود مرة واحدة'; end if;
  execute replace(d, a, b); end $do$;
