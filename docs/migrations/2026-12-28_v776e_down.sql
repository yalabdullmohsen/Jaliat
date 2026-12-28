-- تراجع v776e: النص السابق حرفيًا
do $do$ declare d text := pg_get_functiondef('public.jln_daily_notify()'::regprocedure); a text; b text;
begin
  a := $a$v_nos || case when n = 1 then ': ينتظر المراجعة' else ': تنتظر المراجعة' end || ' منذ أكثر من يومين', '#inbox'$a$;
  b := $b$'أكثر من يومين بدون إجراء', '#inbox'$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776e down: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  a := $a$select count(*), string_agg('ط-' || no, '، ' order by no) into n, v_nos from requests where status = 'جديد' and created_at < now() - interval '2 days';$a$;
  b := $b$select count(*) into n from requests where status = 'جديد' and created_at < now() - interval '2 days';$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776e down: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  a := $a$td date := (now() at time zone 'Asia/Kuwait')::date; n int; v_nos text;$a$;
  b := $b$td date := (now() at time zone 'Asia/Kuwait')::date; n int;$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776e down: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  execute d; end $do$;
do $do$ declare d text := pg_get_functiondef('public.jln_section_daily_alert()'::regprocedure); a text; b text;
begin
  a := $a$(rq || ' طلب قيد المراجعة')$a$;
  b := $b$(rq || ' طلب وارد')$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776e down: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  a := $a$from requests where status = 'قيد المراجعة' and created_at$a$;
  b := $b$from requests where status in ('جديد','قيد المراجعة') and created_at$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776e down: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  execute d; end $do$;
