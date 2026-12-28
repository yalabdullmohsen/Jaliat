-- تراجع v776d: النص السابق حرفيًا
do $do$ declare d text := pg_get_functiondef('public.wqx_health_tick()'::regprocedure); a text; b text;
begin
  a := $a$if duty and pend > 0 and now() - oldest >$a$;
  b := $b$if pend > 0 and now() - oldest >$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776d down: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  a := $a$coalesce((cfg ->> 'stale_hours')::int, 6))) then$a$;
  b := $b$coalesce((cfg ->> 'stale_hours')::int, 6)) then$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776d down: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  a := $a$if duty and (last_ok is null or last_ok < k::date::timestamp at time zone 'Asia/Kuwait' and now() - last_ok >$a$;
  b := $b$if last_ok is null or now() - last_ok >$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776d down: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  a := $a$rot timestamptz; n_exp int := 0; x record; v_d text; k timestamp := now() at time zone 'Asia/Kuwait';
  duty boolean := extract(dow from k) between 0 and 4 and extract(hour from k) between 11 and 13;   -- لا أحد يزامن ليلًا ولا في العطلة$a$;
  b := $b$rot timestamptz; n_exp int := 0; x record; v_d text;$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776d down: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  execute d; end $do$;
