-- v776e: الطلب الوارد المتأخر كان يصل عنه تنبيهان كل صباح (8:00 «بانتظار المراجعة» و8:15 «معلّق أكثر من 3 أيام»)، ولا يذكر أيهما رقم الطلب.
-- تنبيه 8:00 يكفي ويذكر الأرقام، وتنبيه 8:15 لما هو «قيد المراجعة» وحده. التراجع: 2026-12-28_v776e_down.sql
do $do$ declare d text := pg_get_functiondef('public.jln_daily_notify()'::regprocedure); a text; b text;
begin
  a := $a$td date := (now() at time zone 'Asia/Kuwait')::date; n int;$a$;
  b := $b$td date := (now() at time zone 'Asia/Kuwait')::date; n int; v_nos text;$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776e: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  a := $a$select count(*) into n from requests where status = 'جديد' and created_at < now() - interval '2 days';$a$;
  b := $b$select count(*), string_agg('ط-' || no, '، ' order by no) into n, v_nos from requests where status = 'جديد' and created_at < now() - interval '2 days';$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776e: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  a := $a$'أكثر من يومين بدون إجراء', '#inbox'$a$;
  b := $b$v_nos || case when n = 1 then ': ينتظر المراجعة' else ': تنتظر المراجعة' end || ' منذ أكثر من يومين', '#inbox'$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776e: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  execute d; end $do$;
do $do$ declare d text := pg_get_functiondef('public.jln_section_daily_alert()'::regprocedure); a text; b text;
begin
  a := $a$from requests where status in ('جديد','قيد المراجعة') and created_at$a$;
  b := $b$from requests where status = 'قيد المراجعة' and created_at$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776e: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  a := $a$(rq || ' طلب وارد')$a$;
  b := $b$(rq || ' طلب قيد المراجعة')$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776e: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  execute d; end $do$;
