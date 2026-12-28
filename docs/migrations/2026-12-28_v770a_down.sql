-- تراجع v770a: النص السابق حرفيًا
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text; b text;
begin
  a := $a$when q.status = 'معتمد' and coalesce(q.data->>'doc', '') = '' and coalesce(q.data->>'kind', 'جديد') in ('جديد', 'تجديد', 'نشاط غير مسجل') then 'معتمد بلا رقم موافقة'$a$;
  b := $b$when q.status = 'معتمد' and coalesce(q.data->>'doc', '') = '' then 'معتمد بلا رقم موافقة'$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a down: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$when q.status = 'معتمد' and coalesce(q.data->>'doc', '') = '' and coalesce(q.data->>'kind', 'جديد') in ('جديد', 'تجديد', 'نشاط غير مسجل') then 'ربط رقم الموافقة'$a$;
  b := $b$when q.status = 'معتمد' and coalesce(q.data->>'doc', '') = '' then 'ربط رقم الموافقة'$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a down: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$from X x join W w on x.src = 'wq' and w.id = x.wid left join W pw on pw.id = w.parent left join AP pa on pa.no = pw.no left join TR tr$a$;
  b := $b$from X x join W w on x.src = 'wq' and w.id = x.wid left join TR tr$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a down: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$when 'موافقة' then case when pa.no is not null then 'رد بالموافقة' else 'موافقة غير مسجلة' end else$a$;
  b := $b$when 'موافقة' then 'موافقة غير مسجلة' else$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a down: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$when w.kind = 'موافقة' and pa.no is not null then 'موافقة على كتابنا ' || pa.no || ' المسجل في الموافقات' when w.kind = 'موافقة' then 'موافقة في وثيقة لم تُسجَّل في الموافقات'$a$;
  b := $b$when w.kind = 'موافقة' then 'موافقة في وثيقة لم تُسجَّل في الموافقات'$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a down: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$when w.kind = 'موافقة' and pa.no is not null then NONE when w.kind = 'موافقة' then 'تسجيل الموافقة'$a$;
  b := $b$when w.kind = 'موافقة' then 'تسجيل الموافقة'$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a down: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  execute d; end $do$;
do $do$ declare d text := pg_get_functiondef('public.obligations_list()'::regprocedure); a text; b text;
begin
  a := $a$where coalesce(q.status, '') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') and not req_at_agency(q.status, q.data)
$a$;
  b := $b$where coalesce(q.status, '') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى')
$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a down: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$where r.id ~ '(^|:)docs$' and (e->>'no' = w.no or e->>'no' = any(coalesce(w.refs, '{}'::text[])) or w.kind = 'موافقة' and e->>'no' = (select p.no from watheqa_docs p where p.id = w.parent)));$a$;
  b := $b$where r.id ~ '(^|:)docs$' and (e->>'no' = w.no or e->>'no' = any(coalesce(w.refs, '{}'::text[]))));$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a down: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  execute d; end $do$;
do $do$ declare d text := pg_get_functiondef('public.radar_items()'::regprocedure); a text; b text;
begin
  a := $a$where coalesce(q.status, '') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') and not req_at_agency(q.status, q.data) and q.created_at$a$;
  b := $b$where coalesce(q.status, '') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') and q.created_at$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a down: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  execute d; end $do$;
drop function if exists public.req_at_agency(text, jsonb);
