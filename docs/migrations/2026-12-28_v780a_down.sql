-- تراجع v780a
do $do$ declare d text := pg_get_functiondef('public.staff_deeds(date, date)'::regprocedure); a text := 'left(o.subj, 120) from watheqa_outbox o where o.status is distinct from ''cancelled'''; b text := 'left(o.subj, 120) from watheqa_outbox o';
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v780a: النص المتوقع غير موجود مرة واحدة'; end if;
  execute replace(d, a, b); end $do$;
