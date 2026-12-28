-- v776d: «تكامل وثيقة: لا اتصال» و«طلبات مزامنة معلقة» كانا يصلان كل منتصف ليل (6 ليالٍ من 7)، ولا أحد يزامن بعد الدوام.
-- يُفحصان في الدوام وحده: الأحد إلى الخميس من 11 صباحًا إلى قبل 2 ظهرًا، فمن لم تتم مزامنته حتى 11 يُنبَّه. التراجع: 2026-12-28_v776d_down.sql
do $do$ declare d text := pg_get_functiondef('public.wqx_health_tick()'::regprocedure); a text; b text;
begin
  a := $a$rot timestamptz; n_exp int := 0; x record; v_d text;$a$;
  b := $b$rot timestamptz; n_exp int := 0; x record; v_d text; k timestamp := now() at time zone 'Asia/Kuwait';
  duty boolean := extract(dow from k) between 0 and 4 and extract(hour from k) between 11 and 13;   -- لا أحد يزامن ليلًا ولا في العطلة$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776d: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  a := $a$if last_ok is null or now() - last_ok >$a$;
  b := $b$if duty and (last_ok is null or last_ok < k::date::timestamp at time zone 'Asia/Kuwait' and now() - last_ok >$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776d: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  a := $a$coalesce((cfg ->> 'stale_hours')::int, 6)) then$a$;
  b := $b$coalesce((cfg ->> 'stale_hours')::int, 6))) then$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776d: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  a := $a$if pend > 0 and now() - oldest >$a$;
  b := $b$if duty and pend > 0 and now() - oldest >$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776d: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  execute d; end $do$;
