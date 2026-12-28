-- v776g: الكتب القديمة قد يكون ردها وصل ولم يُربط، فلا يُجزم بأنه لم يصل. التراجع: 2026-12-28_v776g_down.sql
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text := $a$'أُرسل ولم يصل رد'$a$; b text := $b$'أُرسل، لا رد مسجل'$b$;
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776g: النص المتوقع غير موجود مرة واحدة'; end if;
  execute replace(d, a, b); end $do$;
