-- v387: التصاريح حسب الدرس، وإرفاق تصريح جاهز، ومدة لا تتجاوز 6 أشهر. مطبّق على القاعدة في 16/12/2026

CREATE OR REPLACE FUNCTION public.pa_permit_pending(p_comm text, p_ids text[], p_dept text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  with td as (select (now() at time zone 'Asia/Kuwait')::date d),
  mos as (select m from refs r, jsonb_array_elements(r.data->'list') m where r.id = case when p_dept = 'com_m' then 'mosques' else p_dept || ':mosques' end or r.id = public.jl_ref('mosques')),
  a as (select 'act:' || x.id k, x.id act, x.data d, public.permit_appr_date(x.data->>'doc') ap from acts x, td
     where x.id = any(p_ids) and x.dept = p_dept and coalesce(x.data->>'doc', '') <> '' and coalesce(x.data->>'status', '') not in ('ملغى', 'مكتمل', 'مؤجل')
       and not exists (select 1 from permits p where p.act_id = x.id and not coalesce(p.revoked, false) and p.until >= td.d)
       and not exists (select 1 from settings s where s.key = 'pdone:' || x.id)),
  q as (select 'req:' || r.no || ':' || o k, null::text act, e d, (r.updated_at at time zone 'Asia/Kuwait')::date ap from requests r, jsonb_array_elements(case when jsonb_typeof(r.data->'acts') = 'array' then r.data->'acts' else '[]' end) with ordinality t(e, o), td
     where p_comm is not null and r.dept = p_dept and r.data->>'comm' = p_comm and r.status = 'معتمد' and coalesce(r.data->>'kind', 'جديد') in ('جديد', 'نشاط غير مسجل') and coalesce(r.data->>'doc', '') = '' and jsonb_typeof(r.data->'permits') is null
       and r.updated_at > now() - interval '60 days')
  select coalesce(jsonb_agg(jsonb_build_object('k', k, 'act', act, 'type', coalesce(nullif(d->>'type', ''), 'درس ديني'), 'title', d->>'title', 'lect', d->>'lect',
      'mosque', coalesce((select m->>'name' from mos where m->>'id' = d->>'mosque' limit 1), nullif(d->>'mosRaw', ''), ''), 'area', coalesce((select m->>'area' from mos where m->>'id' = d->>'mosque' limit 1), d->>'area'), 'gov', coalesce(nullif(d->>'gov', ''), (select m->>'gov' from mos where m->>'id' = d->>'mosque' limit 1)),
      'days', d->'days', 'daily', d->'daily', 'time', d->>'time', 'since', ap) order by ap desc, k), '[]')
  from (select * from a where ap >= coalesce(public.permit_epoch_day(), (select d - 45 from td)) union all select * from q) z $function$
;

CREATE OR REPLACE FUNCTION public.permit_attach(p_act text, p_path text, p_no text, p_from date, p_until date, p_url text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare a public.acts; p public.permits; o record; mn text; ar text; gv text; n text := nullif(btrim(coalesce(p_no, '')), '');
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') or not coalesce(public.perm_area_can('permits', 'add'), false) then raise exception 'غير مخوّل' using errcode = '42501'; end if;
  select * into a from public.acts where id = p_act;
  if a.id is null or a.dept is distinct from public.cur_dept() or not coalesce(public.dept_ok(a.dept), false) then raise exception 'الدرس غير موجود' using errcode = '42501'; end if;
  if coalesce(a.data->>'status', '') = 'ملغى' then raise exception 'الدرس ملغى'; end if;
  if p_path is null or p_path !~ ('^permits/' || regexp_replace(p_act, '[^A-Za-z0-9_-]', '', 'g') || '/[0-9a-f-]{36}\.(pdf|jpg|jpeg|png|webp)$') then raise exception 'ملف غير صالح'; end if;
  select coalesce((s.metadata->>'size')::bigint, 0) sz, s.metadata->>'mimetype' mt into o from storage.objects s where s.bucket_id = 'requests' and s.name = p_path;
  if o.mt is null then raise exception 'لم يصل الملف، أعد المحاولة'; end if;
  if o.mt not in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp') or o.sz > 10485760 then raise exception 'المسموح PDF أو صورة حتى 10 ميغابايت'; end if;
  if p_from is null or p_until is null or p_until < p_from then raise exception 'اكتب تاريخ بداية التصريح ونهايته'; end if;
  if p_until > (p_from + interval '6 months')::date then raise exception 'مدة التصريح لا تتجاوز 6 أشهر'; end if;
  if coalesce(p_url, '') !~ '^https://nybuospfwbbtejvjivhd\.supabase\.co/storage/v1/object/sign/requests/permits/' or position(p_path in p_url) = 0 or length(p_url) > 2000 then raise exception 'تعذّر تجهيز رابط الملف'; end if;
  if n is not null and exists (select 1 from public.permits x where x.no = n) then raise exception 'رقم التصريح مسجل من قبل'; end if;
  select m->>'name', m->>'area', m->>'gov' into mn, ar, gv from public.refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques') and m->>'id' = a.data->>'mosque' limit 1;
  insert into public.permits (no, data, act_id, until, dept, issued_by) values (coalesce(n, 'EXT-' || to_char(now() at time zone 'Asia/Kuwait', 'YYYYMMDD') || '-' || upper(substr(md5(p_path), 1, 4))),
    jsonb_strip_nulls(jsonb_build_object('ext_path', p_path, 'ext_url', p_url, 'ext_type', o.mt, 'kind', coalesce(nullif(a.data->>'type', ''), 'درس ديني'), 'topic', a.data->>'title', 'sheikh', a.data->>'lect', 'comm', a.data->>'comm',
      'mosque', concat_ws('، ', 'مسجد ' || regexp_replace(coalesce(mn, a.data->>'mosRaw', ''), '^مسجد\s+', ''), ar, 'محافظة ' || coalesce(nullif(a.data->>'gov', ''), gv)),
      'days', a.data->'days', 'time', a.data->>'time', 'date', p_from::text, 'note', 'تصريح مرفق من خارج النظام')), a.id, p_until, a.dept, auth.uid()) returning * into p;
  return to_jsonb(p);
end $function$
;

CREATE OR REPLACE FUNCTION public.permits_max6()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare s date := case when coalesce(new.data->>'date', '') ~ '^\d{4}-\d{2}-\d{2}$' then (new.data->>'date')::date else (coalesce(new.issued_at, now()) at time zone 'Asia/Kuwait')::date end;
begin
  if new.until is not null and new.until > (s + interval '6 months')::date then raise exception 'مدة التصريح لا تتجاوز 6 أشهر'; end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.portal_me_permits(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc_nr(p_s); me jsonb := portal_me(p_s); ids text[]; td date := (now() at time zone 'Asia/Kuwait')::date;
begin
  select coalesce(array_agg(x->>'id'), '{}') into ids from jsonb_array_elements(coalesce(me->'acts', '[]')) x;
  return jsonb_build_object('ok', true, 'pending', public.pa_permit_pending(case when a.role = 'شيخ' then null else a.comm end, ids, a.dept), 'permits', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'no', p.no, 'code', p.code, 'act', p.act_id,
      'kind', coalesce(nullif(p.data->>'kind', ''), ac.data->>'type', 'درس ديني'),
      'place', p.data->>'mosque', 'topic', coalesce(nullif(p.data->>'topic', ''), ac.data->>'title'), 'sheikh', p.data->>'sheikh', 'lang', p.data->>'lang',
      'date', p.data->>'date', 'days', coalesce(ac.data->'days', p.data->'days'), 'daily', ac.data->'daily', 'time', coalesce(nullif(ac.data->>'time', ''), p.data->>'time'), 'dur', p.data->>'dur',
      'ext', nullif(p.data->>'ext_path', '') is not null, 'url', case when coalesce(p.revoked, false) then null else p.data->>'ext_url' end,
      'issued', (p.issued_at at time zone 'Asia/Kuwait')::date, 'until', p.until,
      'status', case when coalesce(p.revoked, false) then 'ملغى' when p.until < td then 'منتهٍ' else 'ساري' end) order by p.until desc), '[]')
    from permits p left join acts ac on ac.id = p.act_id where p.until >= td - 365
      and (p.act_id = any(ids) or (a.role = 'شيخ' and coalesce(p.act_id, '') = '' and pa_lect_match(p.data->>'sheikh', a.name)))));
end $function$
;

CREATE OR REPLACE FUNCTION public.req_file_ok(p_name text, p_owner text DEFAULT NULL::text, p_write boolean DEFAULT false)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare me uuid := auth.uid(); r text; s1 text; s2 text; linked boolean := false; ok boolean := false; d text;
begin
  if me is null or p_name is null then return false; end if;
  r := public.my_role();
  if r is null then return false; end if;
  s1 := split_part(p_name, '/', 1); s2 := split_part(p_name, '/', 2);
  -- (1) مجلد طلب قائم
  for d in select q.dept from public.requests q where q.id::text = s1 loop
    linked := true; ok := ok or public.dept_ok(d); end loop;
  if p_write then
    -- B9_10: الرفع مقصور على مسار مرتبط بسجل من نطاق قسم الرافع، أو مجلد طلب جديد بصيغة الواجهة. كل مسار آخر مرفوض.
    -- (1) مجلد طلب قائم: مدير/محرر والطلب في نطاقه
    if linked then return r in ('admin', 'editor') and ok; end if;
    -- v387 (7) تصريح جاهز يُرفق على نشاط من قسم الرافع
    if s1 = 'permits' then return r in ('admin', 'editor') and p_name ~ '^permits/[A-Za-z0-9_-]{1,60}/[0-9a-f-]{36}\.(pdf|jpg|jpeg|png|webp)$' and exists (select 1 from public.acts x where regexp_replace(x.id, '[^A-Za-z0-9_-]', '', 'g') = s2 and x.dept = public.cur_dept() and public.dept_ok(x.dept)); end if;
    -- (6) مجلد حساب بوابة: الحساب موجود ومن نطاقه (كان مفتوحًا لأي محرر، ومنها حسابات قسم آخر)
    if s1 = 'portal' then
      return r in ('admin', 'editor') and exists (select 1 from public.portal_accounts a where a.id::text = s2 and public.dept_ok(a.dept));
    end if;
    -- (2)(3)(4)(5) مسار يذكره سجل قائم (مرفقات طلب، تسجيل خطبة، صورة زيارة، وسائط واتساب): يجب أن يكون السجل من نطاقه
    for d in select q.dept from public.requests q where jsonb_typeof(q.files) = 'array' and q.files ? p_name
             union all select x.dept from public.sermon_recs x where x.path = p_name
             union all select v.dept from public.visits v where v.photo = p_name
             union all select m.dept from public.wa_messages m where jsonb_typeof(m.media) = 'array' and m.media @> jsonb_build_array(jsonb_build_object('path', p_name)) loop
      linked := true; ok := ok or public.dept_ok(d); end loop;
    if linked then return ok and (r in ('admin', 'editor') or s1 = 'visits'); end if;
    -- صورة زيارة جديدة (سياسة «members upload visit photos»: أي عضو فعّال)؛ الصيغة مقيّدة
    if s1 = 'visits' then return p_name ~ '^visits/[A-Za-z0-9_.-]{1,120}(/[A-Za-z0-9_.-]{1,120}){0,2}$' and p_name !~ '\.\.'; end if;
    -- مجلد طلب جديد: الواجهة ترفع <uuid جديد>/<رقم>.<امتداد> ثم تنشئ الطلب بالمعرّف نفسه في قسم الرافع.
    -- إلى أن يُنشأ الطلب لا يقرأ الملف إلا رافعه أو مدير الإدارة العامة (فرع القراءة أدناه).
    return r in ('admin', 'editor') and p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9]{1,3}\.[a-z0-9]{1,8}$';
  end if;
  -- (2) مذكور في مرفقات طلب  (3) تسجيل خطبة  (4) صورة زيارة  (5) وسائط واتساب  (6) مرفق حساب بوابة
  for d in select q.dept from public.requests q where jsonb_typeof(q.files) = 'array' and q.files ? p_name
           union all select x.dept from public.sermon_recs x where x.path = p_name
           union all select v.dept from public.visits v where v.photo = p_name
           union all select m.dept from public.wa_messages m where jsonb_typeof(m.media) = 'array' and m.media @> jsonb_build_array(jsonb_build_object('path', p_name))
           union all select pm.dept from public.permits pm where s1 = 'permits' and pm.data->>'ext_path' = p_name
           union all select a.dept from public.portal_accounts a where s1 = 'portal' and a.id::text = s2 loop
    linked := true; ok := ok or public.dept_ok(d); end loop;
  if linked then return ok; end if;
  -- غير مرتبط بسجل: رافعه أو مدير الإدارة العامة فقط
  return (p_owner is not null and p_owner = me::text) or (r = 'admin' and public.my_dept() = 'all');
end $function$
;

CREATE OR REPLACE FUNCTION public.req_portal_push_trg()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c text := new.data->>'comm'; n text := 'طلب رقم ط-' || new.no; pm int;
begin
  if coalesce(new.data->>'src','') <> 'portal' or c is null then return new; end if;
  if new.status is distinct from old.status then
    select count(*) into pm from permits p join acts a on a.id = p.act_id where (nullif(new.data->>'doc','') is not null and a.data->>'doc' = new.data->>'doc') or coalesce(new.data->'permits' ? p.id::text, false);
    perform portal_notify(c,
      case new.status when 'معتمد' then 'تمت الموافقة على طلبكم' when 'مرفوض' then 'لم يُعتمد طلبكم' when 'بانتظار الموافقة' then 'جارٍ اتخاذ اللازم' else 'تحديث على طلبكم' end,
      case when new.data->>'kind' in ('تعديل', 'إيقاف') and new.status = 'معتمد' and coalesce(new.data->>'reply','') <> '' then n || ': ' || left(new.data->>'reply', 200) when new.data->>'kind' = 'استبدال خطيب' and new.status = 'معتمد' then n || ': تم اعتماد استبدال الخطيب للجمع المطلوبة.' when new.data->>'kind' = 'حجز قاعة' and coalesce(new.data->>'reply','') <> '' then n || ': ' || left(new.data->>'reply', 200) else case new.status when 'بانتظار الموافقة' then n || ': اتخذ القسم اللازم ورفع الطلب للموافقة، ويصلكم إشعار عند صدورها.'
        when 'معتمد' then n || ': تمت الموافقة' || case when pm > 0 then '، والتصريح متاح في «التصاريح» بالبوابة.' else '، ويصلكم التصريح فور إصداره.' end
        else n || '، الحالة: ' || new.status end end);
  elsif coalesce(new.data->>'reply','') <> '' and new.data->>'reply' is distinct from old.data->>'reply' then
    perform portal_notify(c, 'ردّ جديد من قسم الجاليات', n || ': ' || left(new.data->>'reply', 120));
  end if;
  return new; end $function$
;

drop trigger if exists permits_max6 on public.permits;
create trigger permits_max6 before insert or update of until, data on public.permits for each row execute function public.permits_max6();
revoke all on function public.pa_permit_pending(text, text[], text) from public, anon, authenticated;
grant execute on function public.pa_permit_pending(text, text[], text) to jl_portal;
revoke all on function public.permit_attach(text, text, text, date, date, text) from public, anon;
grant execute on function public.permit_attach(text, text, text, date, date, text) to authenticated;
