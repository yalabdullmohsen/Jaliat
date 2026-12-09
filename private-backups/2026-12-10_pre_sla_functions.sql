-- نسخة احتياطية لتعريفات الدوال قبل ترحيلي المهل (sla_rules وtracking_epochs)، 10/12/2026، من pg_get_functiondef على الإنتاج.
-- كل تعريف تحقق تطابقه بـ md5 مع القاعدة. للاسترجاع: نفّذ الملف كاملًا (create or replace فقط، لا حذف).

-- public.radar_items()  md5=d44ebdf6a98a6992efbf291376a6e465
CREATE OR REPLACE FUNCTION public.radar_items()
 RETURNS TABLE(kind text, title text, reason text, evidence text, prio text, impact text, owner uuid, action text, view text, ref text, at timestamp with time zone, due date, needs_mgr boolean)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  t date := (now() at time zone 'Asia/Kuwait')::date;
  epoch date := coalesce((select left(s.value->>'since', 10)::date from settings s where s.key = 'permit_epoch'), t - 45);
  grace int := 3;
  nfri date := t + ((5 - extract(dow from t)::int + 7) % 7);
begin
  if my_role() is null then return; end if;

  -- 1) تصاريح تنتهي خلال 14 يومًا لنشاط جارٍ يستمر بعدها
  return query
  select 'permit_expiring', 'تصريح ينتهي قريبًا لنشاط جارٍ',
         'ينتهي التصريح خلال ' || (p.until - t) || ' يوم والنشاط مستمر',
         'التصريح ' || coalesce(p.no, '') || ' ينتهي ' || p.until || coalesce(' · ' || nullif(a.data->>'mosque', ''), ''),
         case when p.until - t <= 3 then 'حرج' when p.until - t <= 7 then 'عالٍ' else 'متوسط' end,
         'يتوقف النشاط نظاميًا بانتهاء التصريح', p.issued_by, 'جدّد الموافقة أو أصدر تصريحًا جديدًا', 'acts', a.id,
         (p.until - 14)::timestamptz, p.until, false
  from permits p join acts a on a.id = p.act_id
  where not coalesce(p.revoked, false) and p.until between t and t + 14
    and a.data->>'status' = 'مجدول' and (coalesce(a.data->>'end', '') = '' or (a.data->>'end') > p.until::text)
    and not exists (select 1 from permits q where q.act_id = p.act_id and not coalesce(q.revoked, false) and q.until > p.until);

  -- 2) موافقات بلا تصريح بعد المهلة
  return query
  select 'approval_no_permit', 'موافقة بلا تصريح بعد المهلة',
         'مضى ' || (t - (d.e->>'date')::date) || ' يوم على الموافقة ولم يصدر تصريح لـ ' || count(a.id) || ' نشاط',
         'الموافقة ' || (d.e->>'no') || ' بتاريخ ' || (d.e->>'date') || coalesce(' · ' || nullif(d.e->>'comm', ''), ''),
         case when t - (d.e->>'date')::date > 7 then 'عالٍ' else 'متوسط' end,
         'نشاط معتمد يعمل بلا تصريح يمكن التحقق منه', null::uuid, 'أصدر التصاريح من صفحة التصاريح', 'permits', d.e->>'no',
         ((d.e->>'date')::date + grace)::timestamptz, null::date, false
  from refs r cross join lateral jsonb_array_elements(r.data->'list') d(e)
  join acts a on a.data->>'doc' = d.e->>'no' and a.data->>'status' = 'مجدول'
  where r.id ~ '(^|:)docs$' and (d.e->>'date') ~ '^\d{4}-\d{2}-\d{2}$'
    and (d.e->>'date')::date >= epoch and (d.e->>'date')::date <= t - grace
    and (coalesce(d.e->>'end', '') = '' or (d.e->>'end') >= t::text)
    and not exists (select 1 from permits p where p.act_id = a.id and not coalesce(p.revoked, false))
  group by d.e;

  -- 3) طلبات منسقين بلا بت أكثر من 3 أيام
  return query
  select 'coord_request', 'طلب منسق بلا بت',
         'مضى ' || (t - (q.created_at at time zone 'Asia/Kuwait')::date) || ' يوم بلا قرار',
         'طلب رقم ' || coalesce(q.no::text, '') || ' · الحالة: ' || coalesce(q.status, 'جديد') || coalesce(' · ' || nullif(q.data->>'comm', ''), ''),
         case when q.created_at < now() - interval '7 days' then 'عالٍ' else 'متوسط' end,
         'تأخر الرد على المنسق يعطّل نشاط الجالية', null::uuid, 'افتح الطلب وقرّر', 'inbox', q.id::text, q.created_at + interval '3 days', null::date, false
  from requests q
  where coalesce(q.status, '') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') and q.created_at < now() - interval '3 days';
  return query
  select 'coord_request', 'طلب تعديل بيانات منسق بلا بت', 'مضى ' || (t - (r.created_at at time zone 'Asia/Kuwait')::date) || ' يوم بلا قرار',
         'الجالية: ' || coalesce(r.comm, ''), case when r.created_at < now() - interval '7 days' then 'عالٍ' else 'متوسط' end,
         'بيانات المنسق في النظام قد تكون قديمة', null::uuid, 'راجع الطلب واعتمده أو ارفضه', 'portal', r.id::text, r.created_at + interval '3 days', null::date, false
  from portal_profile_requests r where r.status = 'pending' and r.created_at < now() - interval '3 days';
  return query
  select 'coord_request', 'طلب حساب في البوابة بلا بت', 'مضى ' || (t - (g.created_at at time zone 'Asia/Kuwait')::date) || ' يوم بلا قرار',
         'الجالية: ' || coalesce(nullif(g.comm, ''), g.comm_new, ''), case when g.created_at < now() - interval '7 days' then 'عالٍ' else 'متوسط' end,
         'المنسق لا يستطيع دخول البوابة', null::uuid, 'اعتمد الحساب أو ارفضه', 'portal', g.id::text, g.created_at + interval '3 days', null::date, false
  from portal_signups g where g.status = 'pending' and g.created_at < now() - interval '3 days';

  -- 4) مهام متأخرة
  return query
  select 'task_overdue', 'مهمة متأخرة', 'تجاوزت موعدها بـ ' || (t - k.due) || ' يوم',
         'المهمة رقم ' || coalesce(k.no::text, '') || ': ' || left(coalesce(k.title, ''), 80) || ' · الحالة: ' || k.status,
         case when t - k.due > 7 or k.prio = 'عالية' then 'عالٍ' else 'متوسط' end,
         'تأخر إنجاز عمل مكلَّف', k.assignee, case when k.waiting = 'mgr' then 'رد المدير مطلوب لإكمالها' else 'تابع المكلَّف أو عدّل الموعد' end,
         'tasks', k.id::text, (k.due + 1)::timestamptz, k.due, k.waiting = 'mgr'
  from tasks k where k.status in ('جديدة', 'تم الاستلام', 'قيد التنفيذ') and k.due < t;

  -- 5أ) حجوزات قريبة (خلال 3 أيام) تنتظر الموافقة
  return query
  select 'booking_urgent', 'حجز قريب ينتظر الموافقة', 'موعده ' || case when b.day = t then 'اليوم' when b.day = t + 1 then 'غدًا' else 'بعد ' || (b.day - t) || ' أيام' end || ' والحالة «' || b.status || '»',
         'الحجز يوم ' || b.day || coalesce(' · ' || nullif(b.data->>'title', ''), ''),
         case when b.day - t <= 1 then 'حرج' else 'عالٍ' end,
         'القاعة قد تُشغل بلا موافقة أو تضيع على الجالية', b.created_by, 'اعتمد الحجز أو ألغه قبل موعده', 'halls', b.id::text,
         (b.day - 3)::timestamptz, b.day, false
  from bookings b where b.status in ('مبدئي', 'طلب بلا موافقة') and b.day between t and t + 3;
  -- 5ب) حجوزات انتهى موعدها دون بت: تنبيه واحد مجمّع
  return query
  select 'booking_stale', 'حجوزات انتهى موعدها دون بت', count(*) || ' حجز مضى موعده وما زال معلّقًا بلا قرار',
         concat_ws(' · ', nullif(count(*) filter (where b.status = 'طلب بلا موافقة') || ' طلب بلا موافقة', '0 طلب بلا موافقة'),
                          nullif(count(*) filter (where b.status = 'مبدئي') || ' مبدئي', '0 مبدئي'), 'الأقدم ' || min(b.day), 'الأحدث ' || max(b.day)),
         case when count(*) >= 10 then 'عالٍ' else 'متوسط' end,
         'سجل القاعات لا يعكس ما حدث فعلًا', null::uuid, 'راجع كل حجز وأغلقه بسبب وتاريخ الإجراء', 'halls', 'history',
         (max(b.day) + 1)::timestamptz, null::date, false
  from bookings b where b.status in ('مبدئي', 'طلب بلا موافقة') and b.day < t
    and not exists (select 1 from booking_reviews v where v.booking_id = b.id and v.outcome = 'closed'
                    and v.at = (select max(w.at) from booking_reviews w where w.booking_id = b.id))
  having count(*) > 0;

  -- 6) طلبات إلغاء سجلات الخطب المعلقة (القسم الحالي فقط)
  return query
  select 'sermon_correction', 'طلب إلغاء سجل خطبة معلّق', coalesce(left(c.reason, 120), ''),
         'جمعة ' || coalesce(c.snapshot->>'fri', '') || ' · طُلب ' || (c.requested_at at time zone 'Asia/Kuwait')::date,
         case when c.requested_at < now() - interval '3 days' then 'عالٍ' else 'متوسط' end,
         'يؤثر على احتساب المكافآت', c.requested_by, 'اعتمد الطلب أو ارفضه', 'rewards', c.id::text, c.requested_at, null::date, true
  from sermon_corrections c where c.status = 'pending' and c.dept = cur_dept();

  -- 7) الجمعة القادمة بلا خطيب
  return query
  select 'friday_no_khatib', 'مسجد بلا خطيب في الجمعة القادمة',
         case when coalesce(k.data->>'pri', '') = '' then 'لا خطيب أساسي ولا مؤقت مسجل' else 'اعتذار الخطيب بلا بديل' end,
         'جمعة ' || nfri || ' · ' || coalesce(nullif(k.data->>'mosque', ''), k.id),
         case when nfri - t <= 2 then 'حرج' else 'عالٍ' end,
         'خطبة جمعة بلا خطيب', null::uuid, 'عيّن خطيبًا بديلًا', 'fsched', k.id, (nfri - 7)::timestamptz, nfri, false
  from khatibs k
  where coalesce(k.data->>'mosque', '') <> ''
    and not exists (select 1 from sermons s where s.kh_id = k.id and s.fri = nfri and coalesce(s.who, '') <> 'none')
    and ((coalesce(k.data->>'pri', '') = '' and not exists (select 1 from khatib_temp m where m.kh_id = k.id and nfri between m.d_from and m.d_to))
      or exists (select 1 from khatib_swaps w where w.kh_id = k.id and w.fri = nfri and coalesce(w.sub_name, '') = ''));

  -- 8) فجوات المكافآت
  return query
  select 'finance_gap', 'شهر غائب من سجل المكافآت', g.status, 'الشهر ' || g.ym || coalesce(' · ' || nullif(g.note, ''), ''),
         case when g.status like 'غير محسوم%' then 'عالٍ' else 'متوسط' end,
         'احتمال مكافآت غير مصروفة أو غير موثقة', null::uuid, 'راجع الشهر وحدد حالته', 'rewards', g.ym, null::timestamptz, null::date, true
  from finance_gaps() g;

  -- 9) بيانات ناقصة جوهرية
  return query
  select 'missing_data', 'أنشطة جارية ببيانات جوهرية ناقصة', count(*) || ' نشاط ينقصه المسجد أو المحاضر أو الوقت أو الأيام',
         concat_ws(' · ', nullif(count(*) filter (where coalesce(a.data->>'mosque', '') = '') || ' بلا مسجد', '0 بلا مسجد'),
                          nullif(count(*) filter (where coalesce(a.data->>'lect', '') = '') || ' بلا محاضر', '0 بلا محاضر'),
                          nullif(count(*) filter (where coalesce(a.data->>'time', '') = '') || ' بلا وقت', '0 بلا وقت'),
                          nullif(count(*) filter (where not coalesce((a.data->>'daily')::boolean, false) and coalesce(jsonb_array_length(case when jsonb_typeof(a.data->'days') = 'array' then a.data->'days' end), 0) = 0) || ' بلا أيام', '0 بلا أيام')),
         case when count(*) > 20 then 'عالٍ' else 'متوسط' end,
         'تعارضات وتصاريح وتقارير غير دقيقة', null::uuid, 'أكمل البيانات', 'fix', '', null::timestamptz, null::date, false
  from acts a
  where a.data->>'status' = 'مجدول' and (coalesce(a.data->>'end', '') = '' or (a.data->>'end') >= t::text)
    and (coalesce(a.data->>'mosque', '') = '' or coalesce(a.data->>'lect', '') = '' or coalesce(a.data->>'time', '') = ''
      or (not coalesce((a.data->>'daily')::boolean, false) and coalesce(jsonb_array_length(case when jsonb_typeof(a.data->'days') = 'array' then a.data->'days' end), 0) = 0))
  having count(*) > 0;
end $function$
;

-- public.radar_sync()  md5=b97aac6c9a2e2b9798a4e341e833c321
CREATE OR REPLACE FUNCTION public.radar_sync()
 RETURNS TABLE(kind text, title text, reason text, evidence text, prio text, impact text, owner uuid, action text, view text, ref text, at timestamp with time zone, due date, needs_mgr boolean, skey text, first_seen timestamp with time zone, opened_at timestamp with time zone, age_days integer, st text, snooze_until timestamp with time zone, st_reason text, st_by uuid, st_at timestamp with time zone, returns integer, escalated boolean, base_prio text, score integer, why text, grp text, root text)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
declare
  r text := my_role(); d text := cur_dept(); t date := (now() at time zone 'Asia/Kuwait')::date; j jsonb;
begin
  if r is null or not coalesce(dept_ok(d), false) then return; end if;
  select coalesce(jsonb_agg(distinct (to_jsonb(x) || jsonb_build_object('skey', x.kind || ':' || coalesce(x.ref, '')))), '[]'::jsonb)
    into j from radar_items() x;
  if r in ('admin', 'editor') then
    update radar_state s set status = 'open', snooze_until = null where s.dept = d and s.status = 'snoozed' and s.snooze_until <= now();
    insert into radar_state as s (dept, skey, kind)
      select distinct on (e->>'skey') d, e->>'skey', e->>'kind' from jsonb_array_elements(j) e
    on conflict (dept, skey) do update set last_seen = now(),
      returns    = s.returns + case when s.status = 'closed' and s.closed_how = 'resolved' then 1 else 0 end,
      opened_at  = case when s.status = 'closed' and s.closed_how = 'resolved' then now() else s.opened_at end,
      closed_at  = case when s.status = 'closed' and s.closed_how = 'resolved' then null else s.closed_at end,
      status     = case when s.status = 'closed' and s.closed_how = 'resolved' then 'open' else s.status end,
      closed_how = case when s.status = 'closed' and s.closed_how = 'resolved' then null else s.closed_how end;
    update radar_state s set status = 'closed', closed_how = 'resolved', closed_at = now(), snooze_until = null
      where s.dept = d and not (s.status = 'closed' and s.closed_how = 'resolved')
        and not exists (select 1 from jsonb_array_elements(j) e where e->>'skey' = s.skey);
  end if;
  return query
  with it as (select x.*, e->>'skey' as k from jsonb_array_elements(j) e cross join lateral jsonb_to_record(e) as x(kind text, title text, reason text,
                evidence text, prio text, impact text, owner uuid, action text, view text, ref text, at timestamptz, due date, needs_mgr boolean)),
  z as (
    select it.*, s.first_seen fs, coalesce(s.opened_at, now()) oa, coalesce(s.status, 'open') sst, s.snooze_until su, s.reason sr,
           s.acted_by sb, s.acted_at sa, coalesce(s.returns, 0) rt,
           greatest(0, t - (coalesce(s.opened_at, now()) at time zone 'Asia/Kuwait')::date) ag,
           (case it.prio when 'حرج' then 3 when 'عالٍ' then 2 else 1 end) br
    from it left join radar_state s on s.dept = d and s.skey = it.k),
  e as (select z.*, (z.sst = 'open' and z.ag > radar_sla(z.kind) and z.br < 3) esc,
               (z.kind in ('finance_gap', 'sermon_correction')) fin,
               (z.kind in ('friday_no_khatib', 'permit_expiring', 'booking_urgent')) sev,
               case when z.due is null then null else z.due - t end dd from z)
  select e.kind, e.title, e.reason, e.evidence,
         case when e.esc then (case e.br when 2 then 'حرج' else 'عالٍ' end) else e.prio end,
         e.impact, e.owner, e.action, e.view, e.ref, e.at, e.due, e.needs_mgr, e.k, coalesce(e.fs, now()), e.oa, e.ag,
         e.sst, e.su, e.sr, e.sb, e.sa, e.rt, e.esc, e.prio,
         ((e.br + e.esc::int) * 100 + 30 * e.needs_mgr::int + 25 * e.fin::int + 20 * e.sev::int
           + case when e.dd is null then 0 when e.dd < 0 then 20 when e.dd <= 3 then 30 when e.dd <= 7 then 15 else 0 end
           + least(e.ag, 20) + 10 * least(e.rt, 3))::int,
         concat_ws('، ', 'أولوية ' || e.prio,
           case when e.esc then 'صُعّدت درجة: مفتوحة ' || e.ag || ' يوم والمهلة ' || radar_sla(e.kind) end,
           case when e.needs_mgr then 'أثر إداري: قرار المدير' end,
           case when e.fin then 'أثر مالي' end,
           case when e.dd < 0 then 'تجاوزت موعدها' when e.dd = 0 then 'موعدها اليوم' when e.dd <= 3 then 'موعدها خلال ' || e.dd || ' يوم' when e.dd <= 7 then 'موعدها هذا الأسبوع' end,
           case when e.sev then 'خطورة تشغيلية' end,
           case when e.rt > 0 then 'متكررة: عادت ' || e.rt || ' مرة بعد إغلاقها' end),
         case when e.kind = 'task_overdue' then e.kind || ':' || coalesce(e.owner::text, '') else e.kind end,
         case e.kind when 'approval_no_permit' then 'تأخر إصدار التصاريح بعد الموافقات، تُصدر من صفحة التصاريح دفعة واحدة'
           when 'permit_expiring' then 'تصاريح متقاربة الانتهاء، جدّد موافقاتها معًا'
           when 'coord_request' then 'تراكم طلبات المنسقين بلا بت'
           when 'task_overdue' then 'تراكم مهام متأخرة على المكلَّف نفسه'
           when 'friday_no_khatib' then 'نقص خطباء للجمعة نفسها'
           when 'finance_gap' then 'أشهر غير محسومة في سجل المكافآت'
           when 'booking_urgent' then 'حجوزات قريبة لم يُبت فيها'
           when 'sermon_correction' then 'طلبات إلغاء خطب تنتظر قرار المدير' else '' end
  from e order by 26 desc;
end $function$
;

-- public.radar_sla(text)  md5=a79e1657ac2e229618d97037e17807f3
CREATE OR REPLACE FUNCTION public.radar_sla(k text)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case k when 'friday_no_khatib' then 1 when 'booking_urgent' then 1 when 'booking_stale' then 7 when 'permit_expiring' then 3
    when 'sermon_correction' then 3 when 'coord_request' then 4 when 'approval_no_permit' then 5 when 'task_overdue' then 5
    when 'finance_gap' then 14 when 'missing_data' then 14 else 7 end $function$
;

-- public.obligations_list()  md5=66fdcb3053d9b9cbf26c19c19e1f9e72
CREATE OR REPLACE FUNCTION public.obligations_list()
 RETURNS TABLE(kind text, title text, reason text, ref text, ref_date date, due date, owner uuid, owner_label text, action text, view text)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  t date := (now() at time zone 'Asia/Kuwait')::date;
  hz date := t + 31;
  epoch date := coalesce((select left(s.value->>'since', 10)::date from settings s where s.key = 'permit_epoch'), t - 45);
  grace int := 3;
  wq_grace int := 5;
  rw_grace int := 10;
  d text := cur_dept();
begin
  if my_role() is null then return; end if;

  -- 1) انتهاء التصاريح
  return query
  select 'permit_expiry', 'انتهاء تصريح نشاط جارٍ',
         case when p.until < t then 'انتهى التصريح والنشاط مستمر بلا تصريح جديد' else 'ينتهي التصريح والنشاط مستمر بعده' end,
         coalesce(nullif(p.no, ''), p.id::text), p.until, p.until,
         p.issued_by, 'مُصدر التصريح', 'جدّد الموافقة أو أصدر تصريحًا جديدًا', 'permits'
  from permits p join acts a on a.id = p.act_id
  where not coalesce(p.revoked, false) and p.until <= hz
    and a.data->>'status' = 'مجدول' and (coalesce(a.data->>'end', '') = '' or (a.data->>'end') > p.until::text)
    and not exists (select 1 from permits q where q.act_id = p.act_id and not coalesce(q.revoked, false) and q.until > p.until);

  -- 2) أنشطة معتمدة بلا تصريح
  return query
  select 'approval_no_permit', 'نشاط معتمد بلا تصريح',
         count(a.id) || ' نشاط مجدول بالموافقة ولم يصدر له تصريح',
         d.e->>'no', (d.e->>'date')::date,
         least((d.e->>'date')::date + grace, min(case when (a.data->>'start') ~ '^\d{4}-\d{2}-\d{2}$' then (a.data->>'start')::date end)),
         null::uuid, 'من يملك صلاحية إصدار التصاريح', 'أصدر التصاريح من صفحة التصاريح', 'permits'
  from refs r cross join lateral jsonb_array_elements(r.data->'list') d(e)
  join acts a on a.data->>'doc' = d.e->>'no' and a.data->>'status' = 'مجدول'
  where r.id ~ '(^|:)docs$' and (d.e->>'date') ~ '^\d{4}-\d{2}-\d{2}$' and (d.e->>'date')::date >= epoch
    and (coalesce(d.e->>'end', '') = '' or (d.e->>'end') >= t::text)
    and not exists (select 1 from permits p where p.act_id = a.id and not coalesce(p.revoked, false))
  group by d.e
  having least((d.e->>'date')::date + grace, min(case when (a.data->>'start') ~ '^\d{4}-\d{2}-\d{2}$' then (a.data->>'start')::date end)) <= hz;

  -- 3) أشهر المكافآت غير المعتمدة
  return query
  select 'reward_month', 'كشف مكافآت شهر غير معتمد',
         count(*) || ' خطبة مسجلة في الشهر بلا كشف معتمد',
         m.ym, (m.ym || '-01')::date, ((m.ym || '-01')::date + interval '1 month')::date - 1 + rw_grace,
         null::uuid, 'رئيس القسم (اعتماد الكشف)', 'راجع الكشف واعتمده من صفحة المكافآت', 'rewards'
  from (select to_char(s.fri, 'YYYY-MM') ym from sermons s where s.dept = d and s.fri <= t) m
  where not exists (select 1 from reward_approvals ra where ra.month = m.ym and ra.dept = d)
    and not exists (select 1 from reward_history h where h.month = m.ym and h.dept = d)
  group by m.ym
  having ((m.ym || '-01')::date + interval '1 month')::date - 1 + rw_grace <= hz;

  -- 4) طلبات بلا رد
  return query
  select 'request_reply', 'طلب منسق بلا رد', 'الحالة: ' || coalesce(nullif(q.status, ''), 'جديد'),
         'ط-' || coalesce(q.no::text, left(q.id::text, 8)), (q.created_at at time zone 'Asia/Kuwait')::date,
         (q.created_at at time zone 'Asia/Kuwait')::date + grace,
         null::uuid, 'موظف الطلبات في القسم', 'افتح الطلب وقرّر أو أكّد الاستلام', 'inbox'
  from requests q
  where coalesce(q.status, '') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى')
    and (q.created_at at time zone 'Asia/Kuwait')::date + grace <= hz;
  return query
  select 'request_reply', 'طلب تحديث بيانات بلا رد', 'بانتظار الموافقة أو الرفض',
         left(r.id::text, 8), (r.created_at at time zone 'Asia/Kuwait')::date, (r.created_at at time zone 'Asia/Kuwait')::date + grace,
         null::uuid, 'موظف البوابة في القسم', 'راجع الطلب في «تحديث البيانات»', 'portal'
  from portal_profile_requests r where r.status = 'pending';
  return query
  select 'request_reply', 'طلب حساب بوابة بلا رد', 'بانتظار الاعتماد أو الرفض',
         left(g.id::text, 8), (g.created_at at time zone 'Asia/Kuwait')::date, (g.created_at at time zone 'Asia/Kuwait')::date + grace,
         null::uuid, 'موظف البوابة في القسم', 'اعتمد الحساب أو ارفضه', 'portal'
  from portal_signups g where g.status = 'pending';

  -- 5) كتب وثيقة واردة بلا متابعة
  return query
  select 'wq_no_follow', case when w.approval then 'كتاب موافقة وارد غير مسجل' else 'كتاب وارد بلا متابعة' end,
         'حالته في وثيقة: ' || coalesce(nullif(w.action_state, ''), 'بلا حالة'),
         coalesce(nullif(w.no, ''), w.id), w.dd, w.dd + wq_grace,
         null::uuid, 'موظف وثيقة في القسم', case when w.approval then 'سجّل الموافقة ثم أصدر التصاريح' else 'تابع الكتاب أو سجّله منجزًا' end, 'watheqa'
  from (select x.*, to_date(substring(x.doc_date from '\d{2}/\d{2}/\d{4}'), 'DD/MM/YYYY') dd from watheqa_docs x
        where x.dir = 'in' and x.doc_date ~ '\d{2}/\d{2}/\d{4}') w
  where w.dd >= date '2026-10-01' and w.dd + wq_grace <= hz
    and coalesce(w.action_state, '') <> 'تم الرد'
    and not exists (select 1 from wq_track k where k.wq_id = w.id)
    and not exists (select 1 from wq_notify n where n.wq_id = w.id)
    and not exists (select 1 from refs r cross join lateral jsonb_array_elements(r.data->'list') e
                    where r.id ~ '(^|:)docs$' and (e->>'no' = w.no or e->>'no' = any(coalesce(w.refs, '{}'::text[]))));
end $function$
;

-- public.tx_rows(text)  md5=05a12b507da139dad6222a29ad3c942d
CREATE OR REPLACE FUNCTION public.tx_rows(p_ref text DEFAULT NULL::text)
 RETURNS TABLE(ref text, no text, src text, kind text, party text, subj text, at date, status text, owner uuid, due date, late integer, natt integer, links jsonb, next_step text, next_tok text, why text, open boolean, wid text)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
declare
  td date := (now() at time zone 'Asia/Kuwait')::date;
  NONE constant text := 'لا إجراء مطلوب';
begin
  if my_role() is null then return; end if;
  return query
  with
  W as materialized (select v.id, v.no, v.kind, v.dir, v.refs, v.links, v.parent, v.subj, v.sender, v.to_whom, v.status, v.action_state,
                            case when jsonb_typeof(v.att_meta) = 'array' then jsonb_array_length(v.att_meta) else 0 end natt,
                            coalesce(tx_d(v.doc_date), tx_d(v.created)) dt from watheqa_docs v),
  WR as materialized (select w.id, r2 rno from W w, unnest(w.refs) r2),
  TR as materialized (select distinct on (k.wq_id) k.wq_id, k.state, k.by_user from wq_track k order by k.wq_id, k.at desc),
  AP as materialized (select distinct on (e->>'no') e->>'no' no, tx_d(e->>'date') dt, nullif(e->>'end', '') en, e->>'comm' comm, e->>'subj' subj
                      from refs r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.data->'list') = 'array' then r.data->'list' else '[]'::jsonb end) e
                      where r.id ~ '(^|:)docs$' and coalesce(e->>'no', '') <> ''),
  A as materialized (select a.id, a.data, a.data->>'doc' doc,
                            concat_ws(' · ', coalesce(nullif(a.data->>'title', ''), nullif(a.data->>'type', ''), 'نشاط'), nullif(split_part(a.data->>'mosque', '،', 1), ''), nullif(a.data->>'lect', '')) label,
                            a.data->>'status' = 'مجدول' and (coalesce(a.data->>'end', '') = '' or a.data->>'end' >= td::text) live from acts a),
  P as materialized (select p.id, p.no, p.act_id, p.until, coalesce(p.revoked, false) revoked from permits p),
  B as materialized (select b.id, b.day, b.status, b.data from bookings b),
  K as materialized (select k.id, k.no, k.title, k.link, k.status, k.assignee, k.due, k.status in ('جديدة', 'تم الاستلام', 'قيد التنفيذ') op from tasks k),
  G as materialized (select g.task_id, g.permit_id, g.preset->>'act_id' act_id from permit_grants g where g.task_id is not null),
  Q as materialized (select q.*, coalesce(tx_d(q.data->>'date'), (q.created_at at time zone 'Asia/Kuwait')::date) dt from requests q),
  X as materialized (
    select x.* from (
      select 'ap:' || a.no ref, 'approval'::text src, a.no ano, (select w.id from W w where w.no = a.no order by w.dt desc nulls last limit 1) wid, null::uuid rq, a.comm, a.dt from AP a
      union all select 'wq:' || w.id, 'wq', w.no, w.id, null, null, w.dt from W w where not exists (select 1 from AP a where a.no = w.no)
      union all select 'rq:' || q.id, 'request', nullif(q.data->>'doc', ''), null, q.id, q.data->>'comm', q.dt from Q q) x
    where p_ref is null or x.ref = p_ref),
  XA as materialized (select x.ref, a.id, a.label, a.live, 'رقم الموافقة في النشاط'::text via from X x join A a on a.doc = x.ano where x.ano is not null
                      union select x.ref, a.id, a.label, a.live, 'النشاط مربوط في الكتاب' from X x join W w on w.id = x.wid join A a on a.id = any(w.links)),
  XP as materialized (select xa.ref, p.* from XA xa join P p on p.act_id = xa.id),
  E as (
    select xa.ref, 'act' t, xa.id, xa.label, 'مؤكد' st, xa.via from XA xa
    union all select xp.ref, 'permit', xp.id::text, 'تصريح ' || coalesce(xp.no, '') || case when xp.revoked then ' (ملغى)' else ' حتى ' || coalesce(xp.until::text, '') end, 'مؤكد', 'تصريح النشاط' from XP xp
    union all select x.ref, 'booking', b.id::text, coalesce(nullif(b.data->>'title', ''), 'حجز قاعة') || ' · ' || b.day || ' · ' || coalesce(b.status, ''), 'مؤكد', 'الحجز مربوط بالكتاب'
      from X x join B b on b.data->>'watheqa_id' = x.wid or (x.ano is not null and (b.data->>'watheqa_no' = x.ano or b.data->'watheqa_docs' ? x.ano))
    union all select x.ref, 'task', k.id::text, 'مهمة ' || coalesce(k.no::text, '') || ': ' || left(coalesce(k.title, ''), 70), 'مؤكد', 'مهمة الكتاب'
      from X x join K k on k.link = '#wq:' || x.wid or (x.rq is not null and k.link = '#req:' || x.rq)
    union all select y.ref, 'task', k.id::text, 'مهمة ' || coalesce(k.no::text, '') || ': ' || left(coalesce(k.title, ''), 70), 'مؤكد', 'مهمة إصدار التصريح'
      from (select xp.ref, g.task_id from XP xp join G g on g.permit_id = xp.id union select xa.ref, g.task_id from XA xa join G g on g.act_id = xa.id) y join K k on k.id = y.task_id
    union all select y.ref, 'wq', v.id, coalesce(v.kind, 'كتاب') || ' ' || coalesce(v.no, ''), 'مؤكد', y.via from (
        select x.ref, w.parent id, 'الكتاب الأصل'::text via from X x join W w on w.id = x.wid where w.parent is not null
        union all select x.ref, v.id, 'كتاب لاحق (رد أو متابعة)' from X x join W v on v.parent = x.wid
        union all select x.ref, l, 'مربوط في الكتاب' from X x join W w on w.id = x.wid cross join unnest(w.links) l
        union all select x.ref, wr.id, 'يذكر الرقم مرجعًا' from X x join WR wr on wr.rno = x.ano
        union all select x.ref, v.id, 'مرجع في الكتاب' from X x join WR wr on wr.id = x.wid join W v on v.no = wr.rno
        union all select x.ref, v.id, 'كتاب الموافقة في وثيقة' from X x join W v on v.no = x.ano where x.src = 'request') y
      join W v on v.id = y.id where v.id is distinct from (select x.wid from X x where x.ref = y.ref)
    union all select y.ref, 'approval', a.no, 'موافقة ' || a.no || coalesce(' · ' || nullif(a.comm, ''), ''), 'مؤكد', y.via from (
        select x.ref, wr.rno no, 'مرجع في الكتاب'::text via from X x join WR wr on wr.id = x.wid
        union all select x.ref, x.ano, 'رقم الموافقة في الطلب' from X x where x.src = 'request' and x.ano is not null) y
      join AP a on a.no = y.no where y.ref <> 'ap:' || a.no
    union all select x.ref, 'request', q.id::text, 'طلب منسق ط-' || coalesce(q.no::text, ''), 'مؤكد', 'رقم الموافقة في الطلب'
      from X x join Q q on q.data->>'doc' = x.ano where x.ano is not null and q.id is distinct from x.rq
    union all select x.ref, 'wq', v.id, coalesce(v.kind, 'كتاب') || ' ' || coalesce(v.no, ''), 'مقترح', 'رقم المرجع بترتيب معكوس'
      from X x join WR wr on wr.id = x.wid join W v on v.no = split_part(wr.rno, '-', 2) || '-' || split_part(wr.rno, '-', 1) where wr.rno ~ '^\d+-\d+$' and v.id <> x.wid
    union all select s.ref, 'act', s.id, s.label, 'مقترح', 'نفس الجالية بلا رقم موافقة' from (
        select x.ref, a.id, a.label, row_number() over (partition by x.ref order by a.id) rn from X x join A a
          on a.data->>'comm' = trim(split_part(x.comm, ' - ', 1)) and coalesce(a.doc, '') = '' and a.live
        where x.src = 'approval' and nullif(trim(split_part(x.comm, ' - ', 1)), '') is not null and not exists (select 1 from XA xa where xa.ref = x.ref)) s where s.rn <= 5
    union all select s.ref, 'approval', s.no, s.label, 'مقترح', 'موافقة لاحقة لنفس الجالية' from (
        select x.ref, a.no, 'موافقة ' || a.no || coalesce(' · ' || nullif(a.comm, ''), '') label, row_number() over (partition by x.ref order by a.dt) rn
        from X x join AP a on split_part(a.comm, ' - ', 1) = x.comm and a.dt between x.dt and x.dt + 60
        where x.src = 'request' and x.ano is null and nullif(x.comm, '') is not null) s where s.rn <= 3
  ),
  L as (select d.ref, jsonb_agg(jsonb_build_object('t', d.t, 'id', d.id, 'label', d.label, 'st', d.st, 'via', d.via)
                 order by case d.st when 'مؤكد' then 0 else 1 end, array_position(array['approval','wq','request','act','permit','booking','task'], d.t), d.label) lk
        from (select distinct on (e.ref, e.t, e.id) e.* from E e where e.id is not null order by e.ref, e.t, e.id, case e.st when 'مؤكد' then 0 else 1 end) d group by d.ref),
  S as (select xa.ref, count(*) filter (where xa.via = 'رقم الموافقة في النشاط') nall,
               count(*) filter (where xa.live and xa.via = 'رقم الموافقة في النشاط') nlive,
               count(*) filter (where xa.live and xa.via = 'رقم الموافقة في النشاط' and not exists (select 1 from P p where p.act_id = xa.id and not p.revoked)) npend,
               min(xa.id) filter (where xa.live and xa.via = 'رقم الموافقة في النشاط' and not exists (select 1 from P p where p.act_id = xa.id and not p.revoked)) pend_act
        from XA xa group by xa.ref),
  PE as (select distinct on (xp.ref) xp.ref, xp.id pid, xp.until from XP xp where not xp.revoked and xp.until >= td order by xp.ref, xp.until),
  OW as (select distinct on (y.ref) y.ref, k.assignee from (
            select e.ref, e.id::uuid kid from E e where e.t = 'task' and e.st = 'مؤكد') y join K k on k.id = y.kid where k.op order by y.ref, k.due nulls last),
  R as (
    select x.ref, a.no, x.src, 'موافقة'::text kind, a.comm party, coalesce(nullif(a.subj, ''), 'موافقة') subj, coalesce(a.dt, w.dt) at,
      case when a.en < td::text then 'منتهية' when coalesce(s.nall, 0) = 0 then 'بلا أنشطة مسجلة' when s.npend > 0 then 'بانتظار التصريح' else 'سارية' end status,
      coalesce(ow.assignee, tr.by_user) owner,
      case when a.en < td::text then null when coalesce(s.nall, 0) = 0 then a.dt + 7 when s.npend > 0 then a.dt + 3 when pe.until <= td + 14 then pe.until end due,
      coalesce(w.natt, 0) natt, coalesce(l.lk, '[]'::jsonb) links,
      case when a.en < td::text and s.nlive > 0 then 'متابعة التجديد' when a.en < td::text then NONE when coalesce(s.nall, 0) = 0 then 'تسجيل الأنشطة من الموافقة'
           when s.npend > 0 then 'إصدار التصريح' when pe.until <= td + 14 then 'تجديد الموافقة قبل انتهاء التصريح' else NONE end next_step,
      case when a.en < td::text and s.nlive > 0 then coalesce('wq:' || w.id, 'doc:' || a.no) when a.en < td::text then null when coalesce(s.nall, 0) = 0 then coalesce('wq:' || w.id, 'doc:' || a.no)
           when s.npend > 0 then 'pact:' || s.pend_act when pe.until <= td + 14 then 'permit:' || pe.pid end next_tok,
      case when a.en < td::text and s.nlive > 0 then 'انتهت الموافقة ولها ' || s.nlive || ' نشاط ما زال مجدولًا' when a.en < td::text then 'انتهت مدة الموافقة'
           when coalesce(s.nall, 0) = 0 then 'لا نشاط في النظام يحمل رقم هذه الموافقة' when s.npend > 0 then s.npend || ' نشاط جارٍ بلا تصريح'
           when pe.until <= td + 14 then 'أقرب تصريح ينتهي ' || pe.until else 'الأنشطة لها تصاريح سارية' end why,
      x.wid
    from X x join AP a on x.src = 'approval' and a.no = x.ano
    left join W w on w.id = x.wid left join TR tr on tr.wq_id = x.wid
    left join S s on s.ref = x.ref left join PE pe on pe.ref = x.ref left join OW ow on ow.ref = x.ref left join L l on l.ref = x.ref
    union all
    select x.ref, w.no, x.src,
      case w.kind when 'وارد' then 'كتاب وارد' when 'صادر' then 'كتاب صادر' when 'طلب' then 'كتاب طلب' when 'رد' then 'رد وارد' when 'رفض' then 'اعتذار وارد'
                  when 'داخلي' then 'مذكرة داخلية' when 'موافقة' then 'موافقة غير مسجلة' else coalesce(w.kind, 'كتاب') end,
      trim(regexp_replace(regexp_replace(coalesce(case when w.dir = 'out' then w.to_whom else w.sender end, ''), '#?\d{7,}', '', 'g'),
           '^\s*(السيد|السيدة)?\s*(الفاضل|الفاضلة)?\s*|\s*(المحترم|المحترمة)\s*$', '', 'g')),
      left(coalesce(w.subj, ''), 200), w.dt,
      case when tr.state = 'done' then 'منجز' when w.status = 'مكتمل' then 'مكتمل' when tr.state = 'follow' then 'قيد المتابعة'
           else coalesce(nullif(w.action_state, ''), nullif(w.status, ''), 'جديد') end,
      coalesce(ow.assignee, tr.by_user),
      case when w.kind in ('موافقة', 'رفض') then w.dt + 3 when w.dir = 'out' then w.dt + 14 else w.dt + 7 end,
      w.natt, coalesce(l.lk, '[]'::jsonb),
      case when tr.state = 'done' or w.status = 'مكتمل' or w.dt is null or w.dt < td - 60 then NONE
           when w.kind = 'موافقة' then 'تسجيل الموافقة'
           when w.kind = 'رفض' and coalesce(w.action_state, '') <> 'تم الرد' then 'إبلاغ المنسق بالاعتذار'
           when w.dir = 'out' and w.kind in ('طلب', 'صادر') and coalesce(w.action_state, '') <> 'تم الرد'
                and not exists (select 1 from W v where v.parent = w.id) and not exists (select 1 from WR wr where wr.rno = w.no) then 'متابعة الرد على الكتاب'
           when w.dir = 'in' and coalesce(w.action_state, '') in ('غير مقروء', 'لم يُتخذ إجراء') then 'دراسة الكتاب واتخاذ إجراء'
           else NONE end,
      'wq:' || w.id,
      case when tr.state = 'done' then 'وُسم منجزًا في متابعة الكتب' when w.status = 'مكتمل' then 'مكتمل في وثيقة'
           when w.dt is null or w.dt < td - 60 then 'كتاب أقدم من 60 يومًا (أرشيف)'
           when w.kind = 'موافقة' then 'موافقة في وثيقة لم تُسجَّل في الموافقات'
           when w.kind = 'رفض' then 'اعتذار وارد'
           when w.dir = 'out' and w.kind in ('طلب', 'صادر') then 'لا رد مسجل على الكتاب'
           else 'حالته في وثيقة: ' || coalesce(nullif(w.action_state, ''), nullif(w.status, ''), 'جديد') end,
      w.id
    from X x join W w on x.src = 'wq' and w.id = x.wid left join TR tr on tr.wq_id = w.id left join OW ow on ow.ref = x.ref left join L l on l.ref = x.ref
    union all
    select x.ref, 'ط-' || coalesce(q.no::text, ''), x.src, 'طلب منسق',
      concat_ws(' · ', nullif(q.data->>'org', ''), nullif(q.data->>'comm', ''), nullif(q.data->>'coord', '')),
      coalesce(nullif(q.data->>'subj', ''), 'طلب منسق'), q.dt, coalesce(q.status, 'جديد'), ow.assignee, q.dt + 3,
      case when jsonb_typeof(q.files) = 'array' then jsonb_array_length(q.files) else 0 end, coalesce(l.lk, '[]'::jsonb),
      case when coalesce(q.status, 'جديد') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') then 'البت في الطلب'
           when q.status = 'معتمد' and coalesce(q.data->>'doc', '') = '' then 'ربط رقم الموافقة' else NONE end,
      'req:' || q.id,
      case when coalesce(q.status, 'جديد') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') then 'الطلب بحالة «' || coalesce(q.status, 'جديد') || '»'
           when q.status = 'معتمد' and coalesce(q.data->>'doc', '') = '' then 'معتمد بلا رقم موافقة' else 'أُغلق الطلب' end,
      null::text
    from X x join Q q on x.src = 'request' and q.id = x.rq left join OW ow on ow.ref = x.ref left join L l on l.ref = x.ref
    union all
    select 'pp:' || g.id, 'ت-' || left(g.id::text, 6), 'profile', 'تعديل بيانات منسق', coalesce(g.comm, ''),
      'طلب تعديل بيانات ' || case when g.khatib then 'خطيب' else 'منسق' end, (g.created_at at time zone 'Asia/Kuwait')::date,
      case g.status when 'pending' then 'بانتظار البت' when 'approved' then 'معتمد' when 'rejected' then 'مرفوض' else coalesce(g.status, '') end,
      g.decided_by, (g.created_at at time zone 'Asia/Kuwait')::date + 3, 0, '[]'::jsonb,
      case when g.status = 'pending' then 'اعتماد التعديل أو رفضه' else NONE end, 'portal',
      case when g.status = 'pending' then 'طلب تعديل بلا قرار' else 'تم البت' end, null::text
    from portal_profile_requests g where p_ref is null or p_ref = 'pp:' || g.id
  )
  -- أي رقم من 8 خانات فأكثر (رقم مدني أو هاتف في موضوع الكتاب) يُحجب في المخرجات
  select r.ref, r.no, r.src, r.kind, regexp_replace(r.party, '\d{8,}', '•••', 'g'), regexp_replace(r.subj, '\d{8,}', '•••', 'g'), r.at, r.status, r.owner,
         case when r.next_step <> NONE then r.due end,
         case when r.next_step <> NONE and r.due < td then td - r.due else 0 end,
         r.natt, r.links, r.next_step, case when r.next_step <> NONE then r.next_tok end, r.why, r.next_step <> NONE, r.wid
  from R r;
end $function$
;

-- public.tx_list_cls(jsonb)  md5=0b5c83685e402c6540421e6b3f873a26
CREATE OR REPLACE FUNCTION public.tx_list_cls(p_filter jsonb DEFAULT '{}'::jsonb)
 RETURNS TABLE(ref text, no text, src text, kind text, party text, subj text, at date, status text, owner uuid, due date, late integer, natt integer, links jsonb, next_step text, next_tok text, why text, open boolean, wid text, nconf integer, nsug integer, cls text, closed jsonb)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with f as (select coalesce(p_filter, '{}'::jsonb) j),
  q as (select array_remove(regexp_split_to_array(tx_norm(trim(f.j->>'q')), '\s+'), '') w from f),
  c as (select td, coalesce((select left(s.value->>'since', 10)::date from settings s where s.key = 'permit_epoch'), td - 45) ep
        from (select (now() at time zone 'Asia/Kuwait')::date td) z),
  ac as (select distinct on (x.ref) x.ref, x.action, x.reason, x.by, x.at from tx_admin_close x
         where x.dept = cur_dept() order by x.ref, x.at desc, x.id desc),
  b as (select r.*, ac.action ac_action, ac.reason ac_reason, ac.by ac_by, ac.at ac_at,
               case when r.src = 'approval' and r.status in ('بانتظار التصريح', 'بلا أنشطة مسجلة') then
                 (select tx_d(e->>'end') from refs x cross join lateral jsonb_array_elements(case when jsonb_typeof(x.data->'list') = 'array' then x.data->'list' else '[]'::jsonb end) e
                  where x.id ~ '(^|:)docs$' and e->>'no' = r.no and coalesce(e->>'end', '') <> '' limit 1) end ap_end
        from tx_rows(nullif((select j->>'ref' from f), '')) r left join ac on ac.ref = r.ref),
  k as (select b.*, c.td, c.ep,
          case when b.ac_action = 'close' then 'closed'
               when b.src = 'approval' and b.status in ('بانتظار التصريح', 'بلا أنشطة مسجلة') and b.ap_end < c.td then 'expired'
               when b.src = 'approval' and b.open and b.status in ('بانتظار التصريح', 'بلا أنشطة مسجلة') and b.at < c.ep then 'hist'
               when b.late > 0 then 'late' when b.open then 'open' else 'done' end k
        from b, c),
  r as (select k.ref, k.no, k.src, k.kind, k.party, k.subj, k.at,
          case k.k when 'closed' then 'مغلقة إداريًا' when 'expired' then 'منتهية' when 'hist' then 'تاريخية — تحتاج إغلاقًا إداريًا' else k.status end status,
          k.owner,
          case when k.k in ('closed', 'expired', 'hist') then null else k.due end due,
          case when k.k in ('closed', 'expired', 'hist') then 0 else k.late end late,
          k.natt, k.links,
          case k.k when 'closed' then 'لا إجراء مطلوب' when 'expired' then 'لا إجراء مطلوب' when 'hist' then 'مراجعة وإغلاق إداري' else k.next_step end next_step,
          case when k.k in ('closed', 'expired') then null else k.next_tok end next_tok,
          case k.k when 'closed' then 'أُغلقت إداريًا: ' || k.ac_reason
                   when 'expired' then 'انتهت مدة الموافقة'
                   when 'hist' then 'موافقة سابقة لبدء تتبع التصاريح في النظام (' || to_char(k.ep, 'YYYY-MM-DD') || ')، فلا تُعد متأخرة. الحالة في البيانات: ' || k.why
                   else k.why end why,
          case when k.k in ('closed', 'expired') then false else k.open end open,
          k.wid,
          case when k.k = 'expired' then 'done' else k.k end cls,
          case when k.ac_action = 'close' then jsonb_build_object('reason', k.ac_reason, 'by', k.ac_by, 'at', k.ac_at)
               when k.ac_action = 'reopen' then jsonb_build_object('reopened', true, 'reason', k.ac_reason, 'by', k.ac_by, 'at', k.ac_at) end closed
        from k)
  select r.ref, r.no, r.src, r.kind, r.party, r.subj, r.at, r.status, r.owner, r.due, r.late, r.natt, r.links, r.next_step, r.next_tok, r.why, r.open, r.wid,
         (select count(*)::int from jsonb_array_elements(r.links) e where e->>'st' = 'مؤكد'),
         (select count(*)::int from jsonb_array_elements(r.links) e where e->>'st' = 'مقترح'),
         r.cls, r.closed
  from r, f, q
  where (coalesce(f.j->>'src', '') = '' or r.src = f.j->>'src')
    and (coalesce(f.j->>'status', '') = '' or r.status = f.j->>'status')
    and (not coalesce((f.j->>'late')::boolean, false) or r.late > 0)
    and (not coalesce((f.j->>'open')::boolean, false) or r.open)
    and (coalesce(f.j->>'cls', '') = '' or r.cls = f.j->>'cls')
    and (r.cls <> 'closed' or f.j->>'cls' = 'closed' or coalesce((f.j->>'closed')::boolean, false) or coalesce(f.j->>'ref', '') <> '')
    and (coalesce(f.j->>'owner', '') = '' or r.owner = case when f.j->>'owner' = 'me' then auth.uid() else (f.j->>'owner')::uuid end)
    and (coalesce(array_length(q.w, 1), 0) = 0 or (select bool_and(tx_norm(concat_ws(' ', r.no, r.kind, r.party, r.subj, r.status, r.next_step)) like '%' || x || '%') from unnest(q.w) x))
  order by r.late desc, case r.cls when 'hist' then 1 else 0 end, r.open desc, r.at desc nulls last, r.ref
  limit greatest(1, least(coalesce((p_filter->>'limit')::int, 1500), 5000))
$function$
;

-- public.exec_dashboard()  md5=56b5232b418d047f614529e8557293fb
CREATE OR REPLACE FUNCTION public.exec_dashboard()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  t date := (now() at time zone 'Asia/Kuwait')::date;
  ts text := to_char((now() at time zone 'Asia/Kuwait')::date, 'YYYY-MM-DD');
  nfri date := t + ((5 - extract(dow from t)::int + 7) % 7);
  pfri date;
  epoch date := coalesce((select left(s.value->>'since', 10)::date from settings s where s.key = 'permit_epoch'), t - 45);
  r jsonb := '{}'::jsonb;
  m jsonb;
begin
  if coalesce(my_role(), '') <> 'admin' then
    raise exception 'لوحة القيادة للمدير ورئيس القسم فقط' using errcode = '42501';
  end if;
  pfri := case when nfri = t then t - 7 else nfri - 7 end;

  select jsonb_build_object(
    'req_new',   jsonb_build_object('n', count(*) filter (where coalesce(q.status, 'جديد') = 'جديد'), 'src', 'requests: status = جديد'),
    'req_open',  jsonb_build_object('n', count(*) filter (where coalesce(q.status, '') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى')), 'src', 'requests: status ليست معتمد/مرفوض/مكتمل/ملغى'),
    'req_done',  jsonb_build_object('n', count(*) filter (where q.status in ('معتمد', 'مكتمل')), 'src', 'requests: status = معتمد أو مكتمل'),
    'req_rej',   jsonb_build_object('n', count(*) filter (where q.status = 'مرفوض'), 'src', 'requests: status = مرفوض'),
    'req_late',  jsonb_build_object('n', count(*) filter (where coalesce(q.status, '') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') and q.created_at < now() - interval '3 days'),
                                    'src', 'requests: مفتوح و created_at أقدم من 3 أيام (قاعدة الرادار)'),
    'req_wait',  jsonb_build_object('n', count(*) filter (where q.status = 'بانتظار الموافقة'), 'src', 'requests: status = بانتظار الموافقة'))
  into m from requests q;
  r := r || m;
  r := r || jsonb_build_object(
    'portal_pending', jsonb_build_object('n', (select count(*) from portal_profile_requests p where p.status = 'pending') + (select count(*) from portal_signups g where g.status = 'pending'),
                                         'src', 'portal_profile_requests + portal_signups: status = pending'));
  select jsonb_build_object(
    'task_open', jsonb_build_object('n', count(*) filter (where k.status in ('جديدة', 'تم الاستلام', 'قيد التنفيذ')), 'src', 'tasks: status في جديدة/تم الاستلام/قيد التنفيذ'),
    'task_late', jsonb_build_object('n', count(*) filter (where k.status in ('جديدة', 'تم الاستلام', 'قيد التنفيذ') and k.due < t), 'src', 'tasks: مفتوحة و due < اليوم'),
    'task_mgr',  jsonb_build_object('n', count(*) filter (where k.status in ('جديدة', 'تم الاستلام', 'قيد التنفيذ') and k.waiting = 'mgr'), 'src', 'tasks: مفتوحة و waiting = mgr'))
  into m from tasks k;
  r := r || m;

  select jsonb_build_object(
    'ap_valid', jsonb_build_object('n', count(*) filter (where coalesce(e->>'end', '') = '' or (e->>'end') >= ts), 'src', 'refs(docs).list: end فارغ أو >= اليوم'),
    'ap_soon',  jsonb_build_object('n', count(*) filter (where (e->>'end') ~ '^\d{4}-\d{2}-\d{2}$' and (e->>'end') >= ts and (e->>'end')::date - t <= 30), 'src', 'refs(docs).list: end خلال 30 يومًا'))
  into m from refs d cross join lateral jsonb_array_elements(case when jsonb_typeof(d.data->'list') = 'array' then d.data->'list' else '[]'::jsonb end) e
  where d.id ~ '(^|:)docs$';
  r := r || m;
  select jsonb_build_object(
    'pm_valid', jsonb_build_object('n', count(*) filter (where p.until >= t), 'src', 'permits: غير ملغى و until >= اليوم'),
    'pm_soon',  jsonb_build_object('n', count(*) filter (where p.until between t and t + 14), 'src', 'permits: غير ملغى و until خلال 14 يومًا'))
  into m from permits p where not coalesce(p.revoked, false);
  r := r || m;

  with a as (
    select a.id, a.data, coalesce(a.data->>'status', '') st0,
           coalesce(nullif(a.data->>'start', ''), nullif(dc.e->>'start', ''), '') collate "C" s,
           coalesce(nullif(a.data->>'end', ''), nullif(dc.e->>'end', ''), '') collate "C" en,
           dc.e doc
    from acts a
    left join lateral (select x e from refs rr, jsonb_array_elements(rr.data->'list') x
                       where rr.id = case when coalesce(a.dept, 'com_m') = 'com_m' then 'docs' else a.dept || ':docs' end
                         and x->>'no' = a.data->>'doc' limit 1) dc on true),
  b as (
    select a.*, case when st0 in ('ملغى', 'مؤجل', 'مكتمل') then st0
                     when s = '' or en = '' then 'بلا تاريخ'
                     when s > (ts collate "C") then 'قادم'
                     when en < (ts collate "C") then 'منتهٍ'
                     when en ~ '^\d{4}-\d{1,2}-\d{1,2}$' and to_date(en, 'YYYY-MM-DD') - t <= 30 then 'ينتهي قريباً'
                     else 'جارٍ' end st
    from a)
  select jsonb_build_object(
    'act_up',     jsonb_build_object('n', count(*) filter (where st = 'قادم'), 'src', 'acts: الحالة المشتقة = قادم'),
    'act_run',    jsonb_build_object('n', count(*) filter (where st in ('جارٍ', 'ينتهي قريباً')), 'src', 'acts: الحالة المشتقة = جارٍ أو ينتهي قريباً'),
    'act_soon',   jsonb_build_object('n', count(*) filter (where st = 'ينتهي قريباً'), 'src', 'acts: الحالة المشتقة = ينتهي قريباً (<= 30 يومًا)'),
    'act_ended',  jsonb_build_object('n', count(*) filter (where st = 'منتهٍ'), 'src', 'acts: الحالة المشتقة = منتهٍ'),
    'act_nodate', jsonb_build_object('n', count(*) filter (where st = 'بلا تاريخ'), 'src', 'acts: بلا بداية أو نهاية في النشاط وموافقته'),
    'pm_need',    jsonb_build_object('n', count(*) filter (where doc is not null and st0 not in ('ملغى', 'مكتمل')
                      and coalesce(doc->>'date', '') >= to_char(epoch, 'YYYY-MM-DD') and (coalesce(doc->>'end', '') = '' or (doc->>'end') >= ts)
                      and not exists (select 1 from permits p where p.act_id = b.id and not coalesce(p.revoked, false))),
                      'src', 'acts ⟵ refs(docs): موافقة سارية بتاريخ >= permit_epoch بلا تصريح في permits'),
    'dq_total',   jsonb_build_object('n', count(*) filter (where st0 = 'مجدول' and (coalesce(data->>'end', '') = '' or (data->>'end') >= ts) and (
                      coalesce(data->>'mosque', '') = '' or coalesce(data->>'lect', '') = '' or coalesce(data->>'time', '') = ''
                      or (not coalesce((data->>'daily')::boolean, false) and coalesce(jsonb_array_length(case when jsonb_typeof(data->'days') = 'array' then data->'days' end), 0) = 0))),
                      'src', 'acts: مجدول ولم ينته وينقصه المسجد أو المحاضر أو الوقت أو الأيام'),
    'dq_mosque',  jsonb_build_object('n', count(*) filter (where st0 = 'مجدول' and (coalesce(data->>'end', '') = '' or (data->>'end') >= ts) and coalesce(data->>'mosque', '') = ''), 'src', 'acts: مجدول ولم ينته و mosque فارغ'),
    'dq_lect',    jsonb_build_object('n', count(*) filter (where st0 = 'مجدول' and (coalesce(data->>'end', '') = '' or (data->>'end') >= ts) and coalesce(data->>'lect', '') = ''), 'src', 'acts: مجدول ولم ينته و lect فارغ'),
    'dq_time',    jsonb_build_object('n', count(*) filter (where st0 = 'مجدول' and (coalesce(data->>'end', '') = '' or (data->>'end') >= ts) and coalesce(data->>'time', '') = ''), 'src', 'acts: مجدول ولم ينته و time فارغ'),
    'dq_days',    jsonb_build_object('n', count(*) filter (where st0 = 'مجدول' and (coalesce(data->>'end', '') = '' or (data->>'end') >= ts)
                      and not coalesce((data->>'daily')::boolean, false) and coalesce(jsonb_array_length(case when jsonb_typeof(data->'days') = 'array' then data->'days' end), 0) = 0),
                      'src', 'acts: مجدول ولم ينته وبلا أيام وغير يومي'),
    'comm_live',  jsonb_build_object('n', count(distinct nullif(data->>'comm', '')) filter (where st in ('جارٍ', 'ينتهي قريباً')), 'src', 'acts: جاليات مميزة (data.comm) لها نشاط جارٍ'))
  into m from b;
  r := r || m;

  r := r || jsonb_build_object(
    'comm_n', jsonb_build_object('n', (select count(*) from refs d, jsonb_array_elements(case when jsonb_typeof(d.data->'list') = 'array' then d.data->'list' else '[]'::jsonb end) e where d.id ~ '(^|:)comms$'),
                                 'src', 'refs(comms).list: كل الجاليات'),
    'coord_active', jsonb_build_object('n', (select count(*) from refs d, jsonb_array_elements(case when jsonb_typeof(d.data->'list') = 'array' then d.data->'list' else '[]'::jsonb end) e
                                             where d.id ~ '(^|:)coords$' and coalesce(e->>'status', '') <> 'سابق'), 'src', 'refs(coords).list: status ليست سابق'),
    'comm_norep', jsonb_build_object('n', (select count(*) from refs d, jsonb_array_elements(case when jsonb_typeof(d.data->'list') = 'array' then d.data->'list' else '[]'::jsonb end) e
                                           where d.id ~ '(^|:)comms$' and not exists (select 1 from coord_reports c where c.comm = e->>'name' and c.created_at > now() - interval '60 days')),
                                  'src', 'refs(comms).list بلا تقرير في coord_reports خلال 60 يومًا'),
    'rep_unseen', jsonb_build_object('n', (select count(*) from coord_reports c where c.seen_at is null), 'src', 'coord_reports: seen_at فارغ'));

  select jsonb_build_object(
    'fri_next', to_char(nfri, 'YYYY-MM-DD'), 'fri_prev', to_char(pfri, 'YYYY-MM-DD'),
    'fri_slots',   jsonb_build_object('n', count(*), 'src', 'khatibs: mosque غير فارغ'),
    'fri_next_miss', jsonb_build_object('n', count(*) filter (where
                       not exists (select 1 from sermons s where s.kh_id = k.id and s.fri = nfri and coalesce(s.who, '') <> 'none')
                       and ((coalesce(k.data->>'pri', '') = '' and not exists (select 1 from khatib_temp mt where mt.kh_id = k.id and nfri between mt.d_from and mt.d_to))
                         or exists (select 1 from khatib_swaps w where w.kh_id = k.id and w.fri = nfri and coalesce(w.sub_name, '') = ''))),
                       'src', 'khatibs: الجمعة القادمة بلا خطيب أساسي/مؤقت أو اعتذار بلا بديل (قاعدة الرادار)'),
    'fri_prev_rec',  jsonb_build_object('n', count(*) filter (where exists (select 1 from sermons s where s.kh_id = k.id and s.fri = pfri)), 'src', 'sermons: fri = الجمعة الماضية لمساجد khatibs'),
    'fri_prev_miss', jsonb_build_object('n', count(*) filter (where not exists (select 1 from sermons s where s.kh_id = k.id and s.fri = pfri)), 'src', 'khatibs بلا سجل في sermons للجمعة الماضية'))
  into m from khatibs k where coalesce(k.data->>'mosque', '') <> '';
  r := r || m;
  r := r || jsonb_build_object('fri_next_ok', jsonb_build_object('n', (r->'fri_slots'->>'n')::int - (r->'fri_next_miss'->>'n')::int, 'src', 'khatibs: fri_slots ناقص fri_next_miss'));

  select jsonb_build_object(
    'rw_last', jsonb_build_object('m', ra.month, 'v', ra.version, 'n', ra.rows_n, 'src', 'reward_approvals: أحدث شهر معتمد (أعلى نسخة)'),
    'rw_recon', jsonb_build_object('n', coalesce(jsonb_array_length(case when jsonb_typeof(ra.recon) = 'array' then ra.recon end), 0), 'src', 'reward_approvals.recon لأحدث شهر معتمد'))
  into m from (select * from reward_approvals order by month desc, version desc limit 1) ra;
  r := r || coalesce(m, jsonb_build_object('rw_last', jsonb_build_object('m', null, 'n', 0, 'src', 'reward_approvals: لا اعتماد بعد'),
                                           'rw_recon', jsonb_build_object('n', 0, 'src', 'reward_approvals.recon')));
  r := r || jsonb_build_object(
    'rw_hist', jsonb_build_object('m', (select max(h.month) from reward_history h), 'src', 'reward_history: أحدث شهر في سجل الكشوف'),
    'rw_gaps', jsonb_build_object('n', (select count(*) from finance_gaps()), 'src', 'finance_gaps(): أشهر غائبة من سجل المكافآت'));

  r := r || jsonb_build_object('bottlenecks', coalesce((
    select jsonb_agg(jsonb_build_object('kind', kind, 'n', n, 'oldest', oldest, 'crit', crit) order by n desc, oldest)
    from (select ri.kind, count(*) n, min(coalesce(ri.at::date, ri.due)) oldest, count(*) filter (where ri.prio = 'حرج') crit from radar_items() ri group by ri.kind) z), '[]'::jsonb),
    'bottlenecks_src', 'radar_items(): تجميع بالنوع، العدد وأقدم بداية (at أو due)');

  r := r || jsonb_build_object('workload', coalesce((
    select jsonb_agg(jsonb_build_object('uid', assignee, 'open', n, 'late', late) order by n desc)
    from (select k.assignee, count(*) n, count(*) filter (where k.due < t) late from tasks k
          where k.status in ('جديدة', 'تم الاستلام', 'قيد التنفيذ') and k.assignee is not null group by k.assignee) z), '[]'::jsonb),
    'workload_src', 'tasks: مفتوحة مجمّعة حسب assignee');

  select jsonb_build_object(
    'health_open', jsonb_build_object('n', count(*), 'src', 'health_events: status = مفتوح'),
    'health_crit', jsonb_build_object('n', count(*) filter (where h.severity = 'حرج'), 'src', 'health_events: مفتوح و severity = حرج'))
  into m from health_events h where h.status = 'مفتوح';
  r := r || m;

  return r || jsonb_build_object('at', now(), 'today', ts, 'dept', cur_dept());
end $function$
;

-- public.tx_admin_close(text,text)  md5=2e6b86db016218dd0ff13c365c246e90
CREATE OR REPLACE FUNCTION public.tx_admin_close(p_ref text, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r text := btrim(coalesce(p_ref, '')); why text := btrim(coalesce(p_reason, '')); d text := cur_dept();
  ok boolean := false; last text; k text; v text;
begin
  if auth.uid() is null or my_role() is null or my_role() not in ('admin', 'editor') then
    raise exception 'الإغلاق الإداري للمدير أو المحرر في القسم' using errcode = '42501'; end if;
  if not dept_ok(d) then raise exception 'القسم غير متاح لك' using errcode = '42501'; end if;
  if length(why) < 5 then raise exception 'سبب الإغلاق إلزامي (5 أحرف على الأقل)'; end if;
  if r !~ '^(ap|wq|rq|pp):.+' then raise exception 'مرجع معاملة غير صالح'; end if;
  k := split_part(r, ':', 1); v := substr(r, length(k) + 2);
  if k = 'ap' then
    ok := exists (select 1 from refs x cross join lateral jsonb_array_elements(case when jsonb_typeof(x.data->'list') = 'array' then x.data->'list' else '[]'::jsonb end) e
                  where x.id = case when d = 'com_m' then 'docs' else d || ':docs' end and e->>'no' = v);
  elsif k = 'wq' then ok := exists (select 1 from watheqa_docs w where w.id = v and w.dept = d);
  elsif k = 'rq' then ok := exists (select 1 from requests q where q.id::text = v and q.dept = d);
  elsif k = 'pp' then ok := exists (select 1 from portal_profile_requests g where g.id::text = v and g.dept = d);
  end if;
  if not ok then raise exception 'المعاملة غير موجودة في قسمك'; end if;
  select c.action into last from tx_admin_close c where c.dept = d and c.ref = r order by c.at desc, c.id desc limit 1;
  if last = 'close' then raise exception 'المعاملة مغلقة إداريًا من قبل'; end if;
  insert into tx_admin_close (ref, action, reason, by, dept) values (r, 'close', why, auth.uid(), d);
  return jsonb_build_object('ref', r, 'action', 'close', 'at', now());
end $function$
;

-- public.radar_snooze(text,integer,text)  md5=15c64da737ce72fed4c4470d31d58497
CREATE OR REPLACE FUNCTION public.radar_snooze(p_skey text, p_days integer, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare pr text;
begin
  if my_role() is null or my_role() not in ('admin', 'editor') then raise exception 'غير مخوّل' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'سبب التأجيل إلزامي (5 أحرف على الأقل)'; end if;
  if p_days is null or p_days < 1 or p_days > 30 then raise exception 'مدة التأجيل من يوم إلى 30 يومًا'; end if;
  select x.prio into pr from radar_sync() x where x.skey = p_skey;
  if pr is null then raise exception 'التنبيه غير موجود'; end if;
  if pr = 'حرج' then raise exception 'لا يؤجَّل التنبيه الحرج'; end if;
  update radar_state set status = 'snoozed', snooze_until = now() + make_interval(days => p_days), reason = btrim(p_reason),
         acted_by = auth.uid(), acted_at = now() where dept = cur_dept() and skey = p_skey;
end $function$
;

