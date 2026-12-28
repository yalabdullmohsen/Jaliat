-- v770a: متأخرات غير صحيحة في «مركز المعاملات» و«الالتزامات» و«الرادار» (28/12/2026):
-- رد بالموافقة على كتاب مسجل في الموافقات كان يُطلب تسجيله ثانية (17 من 17)، وطلب لا يحتاج موافقة (استبدال وتعديل وإيقاف وتحديث واستفسار) كان يُطلب ربطه برقمها (12 من 12)،
-- وطلب كتابه عند الجهة ولم ترد كان يُعد بلا رد منا (5). ما وصل رده أو استثنته الجهة يبقى ظاهرًا. قراءة فقط، لا يمس صفًا. التراجع: 2026-12-28_v770a_down.sql
-- الطلب عند الجهة: كتبه أُرسلت وتغطي كل دروسه، ولم يصل رد ولم تستثنِ الجهة شيئًا. مصدر واحد للالتزامات والرادار
create or replace function public.req_at_agency(p_status text, p jsonb) returns boolean language sql stable set search_path to 'pg_catalog', 'public' as $f$
  select coalesce(p_status = 'بانتظار الموافقة' and case when jsonb_typeof(p->'letters') = 'array' and p->'letters' <> '[]' and jsonb_typeof(p->'acts') = 'array' then
    (select count(distinct i.v) from jsonb_array_elements(p->'letters') l(j), jsonb_array_elements(case when jsonb_typeof(l.j->'acts') = 'array' then l.j->'acts' else '[]' end) i(v)) >= jsonb_array_length(p->'acts')
    and not exists (select 1 from jsonb_array_elements(p->'letters') l(j) where l.j->'cut' is not null or exists (select 1 from public.watheqa_docs v where v.parent = l.j->>'id' and v.dir = 'in')) end, false) $f$;
revoke all on function public.req_at_agency(text, jsonb) from public, anon;
grant execute on function public.req_at_agency(text, jsonb) to authenticated, service_role;
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text; b text;
begin
  a := $a$when w.kind = 'موافقة' then 'تسجيل الموافقة'$a$;
  b := $b$when w.kind = 'موافقة' and pa.no is not null then NONE when w.kind = 'موافقة' then 'تسجيل الموافقة'$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$when w.kind = 'موافقة' then 'موافقة في وثيقة لم تُسجَّل في الموافقات'$a$;
  b := $b$when w.kind = 'موافقة' and pa.no is not null then 'موافقة على كتابنا ' || pa.no || ' المسجل في الموافقات' when w.kind = 'موافقة' then 'موافقة في وثيقة لم تُسجَّل في الموافقات'$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$when 'موافقة' then 'موافقة غير مسجلة' else$a$;
  b := $b$when 'موافقة' then case when pa.no is not null then 'رد بالموافقة' else 'موافقة غير مسجلة' end else$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$from X x join W w on x.src = 'wq' and w.id = x.wid left join TR tr$a$;
  b := $b$from X x join W w on x.src = 'wq' and w.id = x.wid left join W pw on pw.id = w.parent left join AP pa on pa.no = pw.no left join TR tr$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$when q.status = 'معتمد' and coalesce(q.data->>'doc', '') = '' then 'ربط رقم الموافقة'$a$;
  b := $b$when q.status = 'معتمد' and coalesce(q.data->>'doc', '') = '' and coalesce(q.data->>'kind', 'جديد') in ('جديد', 'تجديد', 'نشاط غير مسجل') then 'ربط رقم الموافقة'$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$when q.status = 'معتمد' and coalesce(q.data->>'doc', '') = '' then 'معتمد بلا رقم موافقة'$a$;
  b := $b$when q.status = 'معتمد' and coalesce(q.data->>'doc', '') = '' and coalesce(q.data->>'kind', 'جديد') in ('جديد', 'تجديد', 'نشاط غير مسجل') then 'معتمد بلا رقم موافقة'$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  execute d; end $do$;
do $do$ declare d text := pg_get_functiondef('public.obligations_list()'::regprocedure); a text; b text;
begin
  a := $a$where r.id ~ '(^|:)docs$' and (e->>'no' = w.no or e->>'no' = any(coalesce(w.refs, '{}'::text[]))));$a$;
  b := $b$where r.id ~ '(^|:)docs$' and (e->>'no' = w.no or e->>'no' = any(coalesce(w.refs, '{}'::text[])) or w.kind = 'موافقة' and e->>'no' = (select p.no from watheqa_docs p where p.id = w.parent)));$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$where coalesce(q.status, '') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى')
$a$;
  b := $b$where coalesce(q.status, '') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') and not req_at_agency(q.status, q.data)
$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  execute d; end $do$;
do $do$ declare d text := pg_get_functiondef('public.radar_items()'::regprocedure); a text; b text;
begin
  a := $a$where coalesce(q.status, '') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') and q.created_at$a$;
  b := $b$where coalesce(q.status, '') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') and not req_at_agency(q.status, q.data) and q.created_at$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v770a: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  execute d; end $do$;
