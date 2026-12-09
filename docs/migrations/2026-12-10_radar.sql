-- 2026-12-10 (v220): الرادار الإداري radar_items() — حالات تحتاج تدخلًا بقواعد ثابتة (لا ذكاء اصطناعي).
-- بصلاحيات المستدعي (security invoker): كل استعلام يمر بسياسات RLS نفسها (dept_jl = القسم الحالي، والأقسام)، فلا يرى أحد إلا ما يراه في الصفحات.
-- كل قاعدة فرع مستقل (return query) بتعليق يشرحها؛ لإضافة قاعدة: انسخ فرعًا وغيّر النوع والشرط.
-- المخرجات بلا أرقام مدنية ولا هواتف ولا آيبان: المسؤول معرّف موظف (owner) والواجهة تعرض اسمه.
-- الأعمدة: kind النوع، title الوصف، reason السبب، evidence الدليل، prio (حرج/عالٍ/متوسط)، impact الأثر، owner المسؤول،
--          action الإجراء المقترح، view الصفحة، ref معرّف السجل، at بداية الحالة (للجديد منذ آخر دخول)، due موعدها، needs_mgr قرار للمدير.
-- اسم الترحيل في Supabase: radar_items
-- التراجع:
--   drop function if exists public.radar_items();

create or replace function public.radar_items()
returns table(kind text, title text, reason text, evidence text, prio text, impact text, owner uuid,
              action text, view text, ref text, at timestamptz, due date, needs_mgr boolean)
language plpgsql stable security invoker set search_path = public as $$
declare
  t date := (now() at time zone 'Asia/Kuwait')::date;
  epoch date := coalesce((select left(s.value->>'since', 10)::date from settings s where s.key = 'permit_epoch'), t - 45);
  grace int := 3;                                                   -- مهلة إصدار التصريح بعد الموافقة (أيام)
  nfri date := t + ((5 - extract(dow from t)::int + 7) % 7);         -- الجمعة القادمة (أو اليوم إن كان جمعة)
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

  -- 2) موافقات بلا تصريح بعد المهلة (موافقة سارية بعد بدء نظام التصاريح، لها أنشطة جارية بلا تصريح)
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

  -- 3) طلبات منسقين لم يُبت فيها أكثر من 3 أيام (الطلبات، تعديل البيانات، طلبات الحساب)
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

  -- 5) حجوزات قاعات مضى تاريخها دون بت (مبدئي أو طلب بلا موافقة)
  return query
  select 'booking_stale', 'حجز قاعة مضى تاريخه دون بت', 'الحالة ما زالت «' || b.status || '» بعد موعده',
         'الحجز يوم ' || b.day || coalesce(' · ' || nullif(b.data->>'title', ''), ''), 'متوسط',
         'سجل القاعات لا يعكس ما حدث فعلًا', b.created_by, 'أكّد الحجز أو ألغه', 'halls', b.id::text, (b.day + 1)::timestamptz, b.day, false
  from bookings b where b.status in ('مبدئي', 'طلب بلا موافقة') and b.day < t;

  -- 6) طلبات إلغاء سجلات الخطب المعلقة (sermon_corrections) — قرار المدير
  return query
  select 'sermon_correction', 'طلب إلغاء سجل خطبة معلّق', coalesce(left(c.reason, 120), ''),
         'جمعة ' || coalesce(c.snapshot->>'fri', '') || ' · طُلب ' || (c.requested_at at time zone 'Asia/Kuwait')::date,
         case when c.requested_at < now() - interval '3 days' then 'عالٍ' else 'متوسط' end,
         'يؤثر على احتساب المكافآت', c.requested_by, 'اعتمد الطلب أو ارفضه', 'rewards', c.id::text, c.requested_at, null::date, true
  from sermon_corrections c where c.status = 'pending';

  -- 7) الجمعة القادمة بلا خطيب مسجل: مسجد بلا خطيب أساسي ولا مؤقت، أو اعتذار بلا بديل (خلال 7 أيام)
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

  -- 8) فجوات المكافآت finance_gaps(): شهر غائب من سجل المكافآت — قرار المدير
  return query
  select 'finance_gap', 'شهر غائب من سجل المكافآت', g.status, 'الشهر ' || g.ym || coalesce(' · ' || nullif(g.note, ''), ''),
         case when g.status like 'غير محسوم%' then 'عالٍ' else 'متوسط' end,
         'احتمال مكافآت غير مصروفة أو غير موثقة', null::uuid, 'راجع الشهر وحدد حالته', 'rewards', g.ym, null::timestamptz, null::date, true
  from finance_gaps() g;

  -- 9) بيانات ناقصة جوهرية في الأنشطة الجارية (مجمّعة، والتفصيل في صفحة البيانات الناقصة)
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
end $$;

revoke all on function public.radar_items() from public, anon;
grant execute on function public.radar_items() to authenticated;
