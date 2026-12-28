-- تراجع v776g
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text := $a$'أُرسل، لا رد مسجل'$a$; b text := $b$'أُرسل ولم يصل رد'$b$;
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776g: النص المتوقع غير موجود مرة واحدة'; end if;
  execute replace(d, a, b); end $do$;
