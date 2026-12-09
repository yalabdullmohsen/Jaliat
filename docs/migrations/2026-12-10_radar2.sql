-- 2026-12-10 (v222): الرادار 2 — دورة حياة التنبيه (radar_state) ومراجعة الحجوزات (booking_reviews)، ترحيلات إضافية.
-- أسماء الترحيلات في Supabase: radar2_tables، radar2_items، radar2_sync
-- كل الدوال بصلاحيات المستدعي (security invoker)، فتمر القراءة والكتابة بسياسات RLS والأقسام (cur_dept/dept_ok) نفسها؛
-- لا تغيير على صلاحيات أو سياسات قائمة، والجدولان الجديدان لهما سياساتهما فقط.
-- الحجوزات: لا يعتمد النظام ولا يرفض ولا يلغي أي حجز، ولا يعدّل حالة الحجز الأصلية؛ «الإغلاق» قرار مراجعة مسجّل يخرجه من الرادار.
-- اختُبر بتقليد الأدوار (مدير، محرر، مطّلع من قسم آخر) داخل DO block ينتهي بـ raise exception (لا يُحفظ شيء):
--   مدير الجاليات: 3 حالات (فجوة مكافآت، بيانات ناقصة، تنبيه حجوزات مجمّع واحد بدل 23)، اللوحة: 23 انتهى موعدها، 4 ملغاة/منتهية، 1 معتمدة؛
--   إغلاق حجز → 22، السبب القصير والتاريخ المستقبلي مرفوضان، التأجيل يعمل، الحالة الزائلة تُغلق «عولجت» وتُحسب في 7 أيام،
--   العائدة بعد الإغلاق تُعلَّم متكررة؛ المطّلع من قسم آخر: صفر حالات وصفر صفوف ولا يكتب؛ المحرر لا يغلق يدويًا.
--
-- التراجع (بالترتيب):
--   drop function if exists public.booking_review_reopen(uuid, text), public.booking_review_close(uuid, text, date), public.booking_board(),
--     public.radar_stats(), public.radar_reopen(text), public.radar_close(text, text), public.radar_snooze(text, int, text),
--     public.radar_sync(), public.radar_sla(text);
--   ثم أعد تنفيذ docs/migrations/2026-12-10_radar.sql (radar_items كما في v220: حجز لكل سطر booking_stale بلا booking_urgent)؛
--   drop table if exists public.radar_state; drop table if exists public.booking_reviews;

-- أ) جدول قرارات مراجعة الحجوزات: سجل إلحاقي (لا تعديل ولا حذف). آخر قرار للحجز هو النافذ: closed يخرجه من الرادار، reopened يعيده.
-- لا يغيّر حالة الحجز الأصلية في bookings ولا يعتمد ولا يرفض ولا يلغي شيئًا.
create table if not exists public.booking_reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  dept text not null default public.cur_dept(),
  outcome text not null check (outcome in ('closed', 'reopened')),
  reason text not null check (length(btrim(reason)) >= 5),
  action_date date not null,
  by_uid uuid not null default auth.uid(),
  at timestamptz not null default now()
);
create index if not exists booking_reviews_bk on public.booking_reviews (booking_id, at desc);
alter table public.booking_reviews enable row level security;
create policy br_read on public.booking_reviews for select to authenticated
  using ((select my_role()) is not null and dept = (select cur_dept()) and (select dept_ok((select cur_dept()))));
create policy br_insert on public.booking_reviews for insert to authenticated
  with check ((select my_role()) in ('admin', 'editor') and dept = (select cur_dept()) and (select dept_ok((select cur_dept())))
              and by_uid = (select auth.uid()) and exists (select 1 from public.bookings b where b.id = booking_id));
revoke all on public.booking_reviews from anon, public;
grant select, insert on public.booking_reviews to authenticated;

-- ب) دورة حياة تنبيه الرادار: حالة لكل (قسم، مفتاح ثابت = النوع:المعرّف)
create table if not exists public.radar_state (
  dept text not null default public.cur_dept(),
  skey text not null,
  kind text not null,
  first_seen timestamptz not null default now(),   -- أول اكتشاف
  opened_at timestamptz not null default now(),    -- بداية الدورة الحالية (تتجدد عند العودة بعد الإغلاق)
  last_seen timestamptz not null default now(),    -- آخر ظهور
  status text not null default 'open' check (status in ('open', 'snoozed', 'closed')),
  snooze_until timestamptz,
  reason text,                                     -- سبب التأجيل أو الإغلاق اليدوي
  acted_by uuid, acted_at timestamptz,             -- من أجّل/أغلق ومتى
  closed_how text check (closed_how in ('resolved', 'manual')),  -- resolved = زالت فعليًا (عولجت)، manual = أغلقها مدير
  closed_at timestamptz,
  returns int not null default 0,                  -- عدد مرات العودة بعد الإغلاق (متكررة)
  primary key (dept, skey)
);
alter table public.radar_state enable row level security;
create policy rs_read on public.radar_state for select to authenticated
  using ((select my_role()) is not null and dept = (select cur_dept()) and (select dept_ok((select cur_dept()))));
create policy rs_insert on public.radar_state for insert to authenticated
  with check ((select my_role()) in ('admin', 'editor') and dept = (select cur_dept()) and (select dept_ok((select cur_dept()))));
create policy rs_update on public.radar_state for update to authenticated
  using ((select my_role()) in ('admin', 'editor') and dept = (select cur_dept()) and (select dept_ok((select cur_dept()))))
  with check ((select my_role()) in ('admin', 'editor') and dept = (select cur_dept()) and (select dept_ok((select cur_dept()))));
revoke all on public.radar_state from anon, public;
grant select, insert, update on public.radar_state to authenticated;

-- radar_items(): القاعدة 5 صارت 5أ (حجوزات قريبة) و5ب (تنبيه مجمّع)، والقاعدة 6 مقيدة بالقسم الحالي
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

  -- 5) الحجوزات (v222): لا تُحصر في «مبدئي». المعلّق = «مبدئي» أو «طلب بلا موافقة».
  -- 5أ) قريبة تحتاج تدخلًا عاجلًا: معلّقة وموعدها خلال 3 أيام (حالة لكل حجز)
  return query
  select 'booking_urgent', 'حجز قريب ينتظر الموافقة', 'موعده ' || case when b.day = t then 'اليوم' when b.day = t + 1 then 'غدًا' else 'بعد ' || (b.day - t) || ' أيام' end || ' والحالة «' || b.status || '»',
         'الحجز يوم ' || b.day || coalesce(' · ' || nullif(b.data->>'title', ''), ''),
         case when b.day - t <= 1 then 'حرج' else 'عالٍ' end,
         'القاعة قد تُشغل بلا موافقة أو تضيع على الجالية', b.created_by, 'اعتمد الحجز أو ألغه قبل موعده', 'halls', b.id::text,
         (b.day - 3)::timestamptz, b.day, false
  from bookings b where b.status in ('مبدئي', 'طلب بلا موافقة') and b.day between t and t + 3;
  -- 5ب) انتهى موعدها دون بت: تنبيه واحد مجمّع قابل للتوسيع (بدل تنبيه لكل حجز)، ويُستثنى ما أُغلق بقرار مراجعة في booking_reviews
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

  -- 6) طلبات إلغاء سجلات الخطب المعلقة (sermon_corrections) — قرار المدير
  return query
  select 'sermon_correction', 'طلب إلغاء سجل خطبة معلّق', coalesce(left(c.reason, 120), ''),
         'جمعة ' || coalesce(c.snapshot->>'fri', '') || ' · طُلب ' || (c.requested_at at time zone 'Asia/Kuwait')::date,
         case when c.requested_at < now() - interval '3 days' then 'عالٍ' else 'متوسط' end,
         'يؤثر على احتساب المكافآت', c.requested_by, 'اعتمد الطلب أو ارفضه', 'rewards', c.id::text, c.requested_at, null::date, true
  from sermon_corrections c where c.status = 'pending' and c.dept = cur_dept();  -- v222: القسم الحالي فقط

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

-- ج) المزامنة: radar_sync() بصلاحيات المستدعي. تقرأ radar_items() (RLS والأقسام) ثم:
--   الجديد يُسجل أول ظهوره، وما زال يُغلق تلقائيًا «عولجت»، وما عاد بعد إغلاقه يُفتح ويُعدّ «متكررًا».
--   الكتابة للمخوّل (admin/editor) فقط؛ المطّلع (viewer) يقرأ الحالة ولا يكتب (رؤيته للمهام جزئية فلا يُغلق شيئًا).
--   التصعيد: رفع الأولوية درجة إذا بقيت الحالة مفتوحة أكثر من مهلة نوعها. الترجيح: أولوية + أثر إداري ومالي + مهلة + خطورة + عمر + تكرار.
create or replace function public.radar_sla(k text) returns int language sql immutable as $$
  select case k when 'friday_no_khatib' then 1 when 'booking_urgent' then 1 when 'booking_stale' then 7 when 'permit_expiring' then 3
    when 'sermon_correction' then 3 when 'coord_request' then 4 when 'approval_no_permit' then 5 when 'task_overdue' then 5
    when 'finance_gap' then 14 when 'missing_data' then 14 else 7 end $$;

create or replace function public.radar_sync()
returns table(kind text, title text, reason text, evidence text, prio text, impact text, owner uuid, action text, view text, ref text,
              at timestamptz, due date, needs_mgr boolean, skey text, first_seen timestamptz, opened_at timestamptz, age_days int,
              st text, snooze_until timestamptz, st_reason text, st_by uuid, st_at timestamptz, returns int, escalated boolean,
              base_prio text, score int, why text, grp text, root text)
language plpgsql volatile security invoker set search_path = public as $$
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
end $$;

-- د) تأجيل التنبيه غير العاجل (سبب إلزامي ومدة 1-30 يومًا) وإلغاء التأجيل، وإغلاقه يدويًا (المدير فقط، غير الحرج)
create or replace function public.radar_snooze(p_skey text, p_days int, p_reason text)
returns void language plpgsql volatile security invoker set search_path = public as $$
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
end $$;

create or replace function public.radar_close(p_skey text, p_reason text)
returns void language plpgsql volatile security invoker set search_path = public as $$
declare pr text;
begin
  if my_role() is distinct from 'admin' then raise exception 'الإغلاق اليدوي للمدير فقط' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'سبب الإغلاق إلزامي (5 أحرف على الأقل)'; end if;
  select x.prio into pr from radar_sync() x where x.skey = p_skey;
  if pr is null then raise exception 'التنبيه غير موجود'; end if;
  if pr = 'حرج' then raise exception 'لا يُغلق التنبيه الحرج يدويًا، عالجه من مصدره'; end if;
  update radar_state set status = 'closed', closed_how = 'manual', closed_at = now(), snooze_until = null, reason = btrim(p_reason),
         acted_by = auth.uid(), acted_at = now() where dept = cur_dept() and skey = p_skey;
end $$;

create or replace function public.radar_reopen(p_skey text)
returns void language plpgsql volatile security invoker set search_path = public as $$
begin
  if my_role() is null or my_role() not in ('admin', 'editor') then raise exception 'غير مخوّل' using errcode = '42501'; end if;
  update radar_state set status = 'open', snooze_until = null, closed_how = null, closed_at = null, acted_by = auth.uid(), acted_at = now()
   where dept = cur_dept() and skey = p_skey and (status = 'snoozed' or closed_how = 'manual');
end $$;

-- هـ) مقياس «عولجت فعليًا»: أُغلقت تلقائيًا لزوالها وما زالت مغلقة (لم تعد) خلال 7 و30 يومًا
create or replace function public.radar_stats()
returns table(open_n int, snoozed_n int, recurring_n int, resolved_7 int, resolved_30 int, manual_30 int, avg_open_days numeric)
language sql stable security invoker set search_path = public as $$
  select count(*) filter (where status = 'open')::int, count(*) filter (where status = 'snoozed')::int,
         count(*) filter (where status <> 'closed' and returns > 0)::int,
         count(*) filter (where status = 'closed' and closed_how = 'resolved' and closed_at > now() - interval '7 days')::int,
         count(*) filter (where status = 'closed' and closed_how = 'resolved' and closed_at > now() - interval '30 days')::int,
         count(*) filter (where status = 'closed' and closed_how = 'manual' and closed_at > now() - interval '30 days')::int,
         round((avg(extract(epoch from now() - opened_at) / 86400) filter (where status <> 'closed'))::numeric, 1)
  from radar_state where dept = cur_dept() $$;

-- و) لوحة الحجوزات المصنّفة: قادمة تنتظر الموافقة، عاجلة (3 أيام)، انتهى موعدها دون بت، معتمدة، مرفوضة، ملغاة/مغلقة
create or replace function public.booking_board()
returns table(id uuid, day date, hall text, t_from time, t_to time, title text, status text, cls text,
              rv_outcome text, rv_reason text, rv_date date, rv_by uuid, rv_at timestamptz)
language sql stable security invoker set search_path = public as $$
  with t as (select (now() at time zone 'Asia/Kuwait')::date t),
  lv as (select distinct on (v.booking_id) v.* from booking_reviews v order by v.booking_id, v.at desc)
  select b.id, b.day, b.hall, b.t_from, b.t_to, coalesce(b.data->>'title', ''), b.status,
         case when b.status = 'مؤكد' then 'approved' when b.status = 'مرفوض' then 'rejected'
              when b.status in ('ملغى', 'منتهٍ') then 'closed'
              when b.status in ('مبدئي', 'طلب بلا موافقة') then
                case when lv.outcome = 'closed' then 'reviewed' when b.day < t.t then 'stale' when b.day <= t.t + 3 then 'urgent' else 'upcoming' end
              else 'other' end,
         lv.outcome, lv.reason, lv.action_date, lv.by_uid, lv.at
  from bookings b cross join t left join lv on lv.booking_id = b.id
  where my_role() is not null and b.day >= t.t - 365
  order by b.day desc, b.t_from $$;

-- ز) قرار مراجعة لحجز معلّق مضى موعده: إغلاق بسبب إلزامي وتاريخ إجراء (لا يغيّر حالة الحجز)، وإعادة فتح للمدير
create or replace function public.booking_review_close(p_id uuid, p_reason text, p_date date)
returns void language plpgsql volatile security invoker set search_path = public as $$
declare b record; t date := (now() at time zone 'Asia/Kuwait')::date;
begin
  if my_role() is null or my_role() not in ('admin', 'editor') then raise exception 'غير مخوّل' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'سبب الإغلاق إلزامي (5 أحرف على الأقل)'; end if;
  if p_date is null or p_date > t then raise exception 'تاريخ الإجراء إلزامي ولا يكون في المستقبل'; end if;
  select x.* into b from bookings x where x.id = p_id;
  if not found then raise exception 'الحجز غير موجود'; end if;
  if b.status not in ('مبدئي', 'طلب بلا موافقة') or b.day >= t then raise exception 'المراجعة للحجوزات المعلّقة التي مضى موعدها فقط'; end if;
  insert into booking_reviews (booking_id, outcome, reason, action_date) values (p_id, 'closed', btrim(p_reason), p_date);
end $$;

create or replace function public.booking_review_reopen(p_id uuid, p_reason text)
returns void language plpgsql volatile security invoker set search_path = public as $$
begin
  if my_role() is distinct from 'admin' then raise exception 'إعادة الفتح للمدير فقط' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'سبب إعادة الفتح إلزامي'; end if;
  if not exists (select 1 from bookings x where x.id = p_id) then raise exception 'الحجز غير موجود'; end if;
  insert into booking_reviews (booking_id, outcome, reason, action_date)
  values (p_id, 'reopened', btrim(p_reason), (now() at time zone 'Asia/Kuwait')::date);
end $$;

revoke all on function public.radar_sync(), public.radar_snooze(text, int, text), public.radar_close(text, text), public.radar_reopen(text),
  public.radar_stats(), public.booking_board(), public.booking_review_close(uuid, text, date), public.booking_review_reopen(uuid, text) from public, anon;
grant execute on function public.radar_sync(), public.radar_snooze(text, int, text), public.radar_close(text, text), public.radar_reopen(text),
  public.radar_stats(), public.booking_board(), public.booking_review_close(uuid, text, date), public.booking_review_reopen(uuid, text) to authenticated;
