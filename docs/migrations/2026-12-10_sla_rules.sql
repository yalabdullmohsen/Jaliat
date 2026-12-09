-- 2026-12-10 (v246، بذور محدثة v246c: act.complete وact.periodic وتسمية act.exec بقرار المالك 1:49 ص): إعدادات مركزية للمهل (sla_rules) بدل تثبيتها في الكود — ترحيلات إضافية قابلة للتراجع.
-- اسم الترحيل في Supabase: sla_rules (ملف واحد يُطبَّق كاملًا)
-- قرار المالك 10/12/2026: كل المهل «تشغيلية استرشادية» (لا رسمية)، معتمدة مبدئيًا؛ لا يُرفض ولا يُلغى ولا يُعتمد شيء آليًا،
-- والصياغة «تجاوز المدة الاسترشادية» لا «مخالفة» ولا «متأخر عن المهلة الرسمية».
--
-- ما يضيفه:
--   أ) جدول sla_rules (قاعدة لكل قسم ومفتاح) + sla_rules_log (سجل تعديلات إلحاقي فقط: لا تعديل ولا حذف حتى للدوال المميزة).
--      القراءة لموظفي القسم (RLS: my_role() و dept_ok)، ولا منح كتابة مباشرة لأحد؛ التعديل عبر sla_set() للمدير (admin) فقط مع سبب.
--   ب) دوال مساعدة بصلاحيات المستدعي: sla_days/sla_warn/sla_esc/sla_add/sla_span، كلها بقيمة احتياطية مطابقة تُعاد إن غاب الجدول
--      أو غابت القاعدة أو لم يحن تاريخ سريانها. sla_add يحسب أيام العمل (الأحد–الخميس) ويتخطى تواريخ الاستثناء إن كانت القاعدة «أيام عمل».
--   ج) القيم المُدخلة = القيم الفعلية في الكود قبل الترحيل (لا افتراضية)، مع قرارات المالك: متابعة الكتاب 7، الموافقة 21،
--      تأكيد التنفيذ 14 من بدء النشاط (نقطة البدء قابلة للاختيار: بدء/انتهاء)، قرار الحجز قبل موعده بيوم، اعتماد المكافآت 10 بعد نهاية الشهر.
--      توحيد واحد غيّر قيمة: «متابعة الكتاب الوارد» كانت 5 في الالتزامات و7 في مركز المعاملات، فصارت 7 للاثنين (قرار المالك).
--   د) الدوال القائمة تقرأ من الجدول (ترقيع نصي مُتحقَّق من تعريفاتها الحية، كل بديل يجب أن يوجد وإلا يُلغى الترحيل):
--      radar_items, radar_sync (صياغة)، radar_sla (التصعيد من esc_days)، obligations_list, tx_rows (ومنها tx_list).
--      نطاقات الأولوية (حرج/عالٍ) ونقاط الترتيب في الرادار لم تتغير: هي درجات عرض لا مهل.
--
-- التراجع (بالترتيب):
--   1) نفّذ كتلة الترقيع (القسم د) نفسها بعد تغيير السطر «rev boolean := false» إلى «rev boolean := true» (تعيد النصوص الأصلية حرفيًا).
--   2) أعد radar_sla الأصلية:
--      create or replace function public.radar_sla(k text) returns integer language sql immutable as $f$
--        select case k when 'friday_no_khatib' then 1 when 'booking_urgent' then 1 when 'booking_stale' then 7 when 'permit_expiring' then 3
--          when 'sermon_correction' then 3 when 'coord_request' then 4 when 'approval_no_permit' then 5 when 'task_overdue' then 5
--          when 'finance_gap' then 14 when 'missing_data' then 14 else 7 end $f$;
--   3) drop function if exists public.sla_set(text, jsonb, text), public.sla_list(), public.sla_log_list(int),
--        public.sla_add(text, date, int), public.sla_span(text, date, int), public.sla_days(text, int), public.sla_warn(text, int), public.sla_esc(text, int);
--      drop table if exists public.sla_rules_log; drop table if exists public.sla_rules;
--   (لو حُذف الجدول قبل الخطوة 1 فالدوال المرقّعة تعمل بالقيم الاحتياطية المطابقة، فلا تتعطل.)

-- ============ أ) الجداول ============
create table if not exists public.sla_rules (
  dept text not null,
  key text not null,
  sort int not null default 0,
  proc text not null,                          -- نوع الإجراء
  label text not null,                         -- اسم المهلة
  start_point text not null,                   -- نقطة بدء الاحتساب (رمز)
  start_opts jsonb not null default '[]',      -- الخيارات المسموحة [{v,l}]
  days int not null check (days between -60 and 365),          -- المدة (سالبة = قبل نقطة البدء)
  day_kind text not null default 'calendar' check (day_kind in ('calendar', 'work')),  -- تقويمية أو أيام عمل (الأحد–الخميس)
  warn_days int check (warn_days between 0 and 120),            -- التنبيه المسبق (نافذة قبل الموعد)
  exceptions text not null default '',                          -- الاستثناءات (نص)
  holidays date[] not null default '{}',                        -- تواريخ مستثناة من أيام العمل
  owner_role text not null default '',                          -- المسؤول (دور)
  prio text not null default 'متوسطة' check (prio in ('عالية', 'متوسطة', 'منخفضة')),
  esc_days int check (esc_days between 0 and 120),              -- التصعيد بعد كم يومًا
  esc_to text not null default '',                              -- لمن يُصعَّد
  source text not null default '',                              -- المصدر (أين تُستعمل ومن أين أتت قيمتها)
  kind text not null default 'تشغيلية استرشادية' check (kind in ('رسمية', 'تشغيلية استرشادية')),
  approval text not null default '',                            -- حالة الاعتماد
  effective_from date not null default ((now() at time zone 'Asia/Kuwait')::date),  -- تاريخ السريان
  note text not null default '',
  updated_by uuid,
  updated_at timestamptz not null default now(),
  primary key (dept, key)
);
alter table public.sla_rules enable row level security;
create policy sla_read on public.sla_rules for select to authenticated
  using ((select my_role()) is not null and dept_ok(dept));
revoke all on public.sla_rules from anon, public, authenticated;
grant select on public.sla_rules to authenticated;

create table if not exists public.sla_rules_log (
  id bigserial primary key,
  dept text not null,
  key text not null,
  before jsonb not null,
  after jsonb not null,
  changed text[] not null,
  reason text not null check (length(btrim(reason)) >= 5),
  by_uid uuid not null,
  by_name text not null default '',
  at timestamptz not null default now()
);
create index if not exists sla_rules_log_dk on public.sla_rules_log (dept, at desc);
alter table public.sla_rules_log enable row level security;
create policy sla_log_read on public.sla_rules_log for select to authenticated
  using ((select my_role()) is not null and dept_ok(dept));
revoke all on public.sla_rules_log from anon, public, authenticated;
grant select on public.sla_rules_log to authenticated;
create or replace function public.sla_log_append_only() returns trigger language plpgsql as $$
begin raise exception 'سجل تعديلات المهل إلحاقي فقط'; end $$;
drop trigger if exists sla_log_no_change on public.sla_rules_log;
create trigger sla_log_no_change before update or delete on public.sla_rules_log for each row execute function public.sla_log_append_only();
revoke all on function public.sla_log_append_only() from public, anon, authenticated;

-- ============ القواعد الحالية بقيمها الفعلية (لكل قسم) ============
insert into public.sla_rules (dept, key, sort, proc, label, start_point, start_opts, days, warn_days, owner_role, prio, esc_days, esc_to, source, kind, approval, effective_from)
select d.code, r.key, r.sort, r.proc, r.label, r.sp, r.so::jsonb, r.days, r.warn, r.owner, r.prio, r.esc, r.esc_to, r.src,
       'تشغيلية استرشادية', 'تشغيلية استرشادية — معتمدة مبدئيًا من المالك 10/12/2026', date '2026-12-10'
from unnest(public.jl_secs()) d(code) cross join (values
  ('req.reply', 10, 'طلب منسق', 'البت في طلب المنسق (وطلبات تحديث البيانات وحسابات البوابة)', 'received', '[{"v":"received","l":"تاريخ ورود الطلب"}]', 3, null::int, 'موظف الطلبات في القسم', 'متوسطة', 4, 'المدير',
     'الرادار (طلب منسق بلا بت)، الالتزامات (طلب بلا رد)، مركز المعاملات، محرك الإجراءات (استلام الطلب)، المساعد المحلي — القيمة الفعلية 3 أيام، التصعيد 4'),
  ('act.letter', 20, 'معاملة نشاط', 'متابعة الكتاب: إعداد كتاب وثيقة للطلب', 'received', '[{"v":"received","l":"تاريخ ورود الطلب"}]', 7, null, 'موظف القسم (المراسلات)', 'متوسطة', null, 'المدير',
     'محرك الإجراءات (كتاب وثيقة) — قرار المالك 10/12/2026: 7 أيام'),
  ('act.approval', 30, 'معاملة نشاط', 'تسجيل الموافقة بعد رد الجهة المختصة', 'received', '[{"v":"received","l":"تاريخ ورود الطلب"}]', 21, null, 'موظف القسم بعد رد الجهة المختصة', 'متوسطة', null, 'المدير',
     'محرك الإجراءات (تسجيل الموافقة) — قرار المالك 10/12/2026: 21 يومًا'),
  ('permit.issue', 40, 'تصريح', 'إصدار التصريح بعد تسجيل الموافقة', 'approval_date', '[{"v":"approval_date","l":"تاريخ الموافقة"}]', 3, null, 'مُصدر التصاريح', 'عالية', 5, 'المدير',
     'الرادار (موافقة بلا تصريح)، الالتزامات، مركز المعاملات، محرك الإجراءات (إصدار التصريح) — القيمة الفعلية 3 أيام، التصعيد 5'),
  ('permit.renew', 50, 'تصريح', 'تجديد التصريح قبل انتهائه لنشاط مستمر', 'permit_end', '[{"v":"permit_end","l":"انتهاء التصريح"}]', 0, 14, 'مُصدر التصاريح', 'عالية', 3, 'المدير',
     'الرادار (تصريح ينتهي قريبًا)، مركز المعاملات (تجديد الموافقة)، محرك الإجراءات (تغطية التصريح)، المساعد المحلي — نافذة التنبيه الفعلية 14 يومًا (كان المساعد يستعمل 7 فوُحِّد)'),
  ('act.renew', 60, 'نشاط', 'تجهيز طلب تجديد النشاط قبل انتهاء فترته', 'act_end', '[{"v":"act_end","l":"انتهاء النشاط"}]', 0, 14, 'موظف القسم', 'متوسطة', null, '',
     'المساعد المحلي (ينتهي بعد … جهّز طلب التجديد) — القيمة الفعلية 14 يومًا'),
  ('act.exec', 70, 'معاملة نشاط', 'المتابعة الأولية لتنفيذ النشاط', 'start', '[{"v":"start","l":"بدء النشاط"},{"v":"end","l":"انتهاء النشاط"}]', 14, null, 'منسق الجالية وإمام المسجد', 'متوسطة', null, 'المدير',
     'محرك الإجراءات (التنفيذ وتأكيده) — قرار المالك 10/12/2026: المتابعة الأولية 14 يومًا من بداية النشاط'),
  ('act.complete', 72, 'معاملة نشاط', 'تأكيد اكتمال النشاط (إجراء مستقل مرتبط بانتهائه الفعلي)', 'act_end', '[{"v":"act_end","l":"انتهاء النشاط"}]', 14, null, 'موظف القسم', 'متوسطة', null, 'المدير',
     'قرار المالك 10/12/2026: إجراء مستقل مرتبط بانتهاء النشاط الفعلي؛ المدة 14 يومًا قيمة أولية تحتاج تأكيد المالك'),
  ('act.periodic', 74, 'معاملة نشاط', 'متابعة دورية للأنشطة الممتدة (كل مدة قابلة للضبط)', 'start', '[{"v":"start","l":"بدء النشاط"}]', 30, null, 'موظف القسم', 'منخفضة', null, '',
     'قرار المالك 10/12/2026: متابعة دورية للأنشطة الممتدة قابلة للضبط، مبدئيًا كل 30 يومًا من البداية'),
  ('approval.acts', 80, 'موافقة', 'تسجيل الأنشطة من الموافقة', 'approval_date', '[{"v":"approval_date","l":"تاريخ الموافقة"}]', 7, null, 'موظف القسم', 'متوسطة', null, '',
     'مركز المعاملات (موافقة بلا أنشطة مسجلة) — القيمة الفعلية 7 أيام'),
  ('wq.in', 90, 'كتاب وثيقة', 'متابعة الكتاب الوارد', 'letter_date', '[{"v":"letter_date","l":"تاريخ الكتاب"}]', 7, null, 'موظف وثيقة في القسم', 'متوسطة', null, '',
     'الالتزامات (كتاب وارد بلا متابعة، كانت 5) ومركز المعاملات (دراسة الكتاب، 7) — وُحِّدت على 7 بقرار المالك: متابعة الكتاب 7 أيام'),
  ('wq.out', 100, 'كتاب وثيقة', 'متابعة الرد على الكتاب الصادر', 'letter_date', '[{"v":"letter_date","l":"تاريخ الكتاب"}]', 14, null, 'موظف وثيقة في القسم', 'متوسطة', null, '',
     'مركز المعاملات (لا رد مسجل على الكتاب) — القيمة الفعلية 14 يومًا'),
  ('wq.decision', 110, 'كتاب وثيقة', 'تسجيل موافقة أو إبلاغ اعتذار وارد', 'letter_date', '[{"v":"letter_date","l":"تاريخ الكتاب"}]', 3, null, 'موظف وثيقة في القسم', 'عالية', null, '',
     'مركز المعاملات (موافقة غير مسجلة، اعتذار وارد) — القيمة الفعلية 3 أيام'),
  ('wq.archive', 120, 'كتاب وثيقة', 'حدّ الأرشفة: لا إجراء مطلوب على الكتاب بعده', 'letter_date', '[{"v":"letter_date","l":"تاريخ الكتاب"}]', 60, null, '', 'منخفضة', null, '',
     'مركز المعاملات (كتاب أقدم من 60 يومًا) — القيمة الفعلية 60 يومًا'),
  ('booking.decide', 130, 'حجز قاعة', 'قرار الحجز (تأكيد أو إلغاء)', 'booking_day', '[{"v":"booking_day","l":"موعد الحجز"}]', -1, 3, 'مسؤول القاعات', 'عالية', 1, 'المدير',
     'محرك الإجراءات (قرار الحجز) — قرار المالك: قبل موعده بيوم؛ الرادار (حجز قريب) نافذة 3 أيام، التصعيد 1'),
  ('booking.close', 140, 'حجز قاعة', 'إغلاق حجز مضى موعده دون بت', 'booking_day', '[{"v":"booking_day","l":"موعد الحجز"}]', 0, null, 'مسؤول القاعات', 'متوسطة', 7, 'المدير',
     'الرادار (حجوزات انتهى موعدها دون بت) — التصعيد الفعلي 7'),
  ('sc.decide', 150, 'تصحيح خطبة', 'قرار المدير في طلب تصحيح سجل خطبة', 'requested', '[{"v":"requested","l":"تاريخ الطلب"}]', 3, null, 'المدير', 'عالية', 3, 'المدير',
     'الرادار (طلب إلغاء سجل خطبة)، محرك الإجراءات (قرار المدير) — القيمة الفعلية 3 أيام'),
  ('rewards.sheet', 160, 'مكافآت', 'تسجيل خطب الشهر', 'month_end', '[{"v":"month_end","l":"نهاية الشهر"}]', 3, null, 'موظف الخطب', 'متوسطة', null, '',
     'محرك الإجراءات (تسجيل خطب الشهر) — القيمة الفعلية 3 أيام'),
  ('rewards.approve', 170, 'مكافآت', 'اعتماد كشف المكافآت (قرار بشري فقط)', 'month_end', '[{"v":"month_end","l":"نهاية الشهر"}]', 10, null, 'المدير', 'عالية', 14, 'المدير',
     'الالتزامات (كشف غير معتمد)، محرك الإجراءات (اعتماد الكشف)، الرادار (فجوة مكافآت، التصعيد 14) — قرار المالك: 10 أيام بعد نهاية الشهر'),
  ('task.due', 180, 'مهمة', 'إنجاز المهمة في موعدها المحدد', 'task_due', '[{"v":"task_due","l":"موعد المهمة"}]', 0, 2, 'المكلَّف بالمهمة', 'متوسطة', 5, 'المدير',
     'الرادار (مهمة متأخرة، التصعيد 5)، المساعد المحلي (تنبيه قبل يومين)'),
  ('friday.khatib', 190, 'خطب الجمعة', 'تعيين خطيب للجمعة القادمة', 'friday', '[{"v":"friday","l":"يوم الجمعة"}]', 0, 7, 'موظف الخطب', 'عالية', 1, 'المدير',
     'الرادار (مسجد بلا خطيب) — نافذة 7 أيام، التصعيد 1'),
  ('note.close', 200, 'ملاحظات', 'مراجعة الملاحظة المفتوحة أو تحويلها إلى مهمة', 'note_date', '[{"v":"note_date","l":"تاريخ الملاحظة"}]', 14, null, 'صاحب الملاحظة', 'منخفضة', null, '',
     'المساعد المحلي (مفتوحة منذ …) — القيمة الفعلية 14 يومًا'),
  ('data.missing', 210, 'بيانات', 'إكمال البيانات الجوهرية الناقصة', 'detected', '[{"v":"detected","l":"تاريخ الاكتشاف"}]', 0, null, 'موظف القسم', 'متوسطة', 14, 'المدير',
     'الرادار (بيانات ناقصة جوهرية) — التصعيد 14')
) r(key, sort, proc, label, sp, so, days, warn, owner, prio, esc, esc_to, src)
on conflict (dept, key) do nothing;

-- ============ ب) الدوال المساعدة (بصلاحيات المستدعي، قيمة احتياطية مطابقة) ============
create or replace function public.sla_days(p_key text, p_fb int) returns int
language plpgsql stable security invoker set search_path = public as $$
declare v int;
begin
  if to_regclass('public.sla_rules') is null then return p_fb; end if;
  select s.days into v from public.sla_rules s where s.dept = cur_dept() and s.key = p_key
    and s.effective_from <= (now() at time zone 'Asia/Kuwait')::date;
  return coalesce(v, p_fb);
end $$;
create or replace function public.sla_warn(p_key text, p_fb int) returns int
language plpgsql stable security invoker set search_path = public as $$
declare v int;
begin
  if to_regclass('public.sla_rules') is null then return p_fb; end if;
  select s.warn_days into v from public.sla_rules s where s.dept = cur_dept() and s.key = p_key
    and s.effective_from <= (now() at time zone 'Asia/Kuwait')::date;
  return coalesce(v, p_fb);
end $$;
create or replace function public.sla_esc(p_key text, p_fb int) returns int
language plpgsql stable security invoker set search_path = public as $$
declare v int;
begin
  if to_regclass('public.sla_rules') is null then return p_fb; end if;
  select s.esc_days into v from public.sla_rules s where s.dept = cur_dept() and s.key = p_key
    and s.effective_from <= (now() at time zone 'Asia/Kuwait')::date;
  return coalesce(v, p_fb);
end $$;
-- الموعد = نقطة البدء + المدة؛ «أيام عمل» تتخطى الجمعة والسبت وتواريخ الاستثناء (الأحد–الخميس أيام عمل في الكويت)
create or replace function public.sla_add(p_key text, p_base date, p_fb int) returns date
language plpgsql stable security invoker set search_path = public as $$
declare n int; k text; h date[]; d date := p_base; st int; lf int;
begin
  if p_base is null then return null; end if;
  if to_regclass('public.sla_rules') is not null then
    select s.days, s.day_kind, s.holidays into n, k, h from public.sla_rules s where s.dept = cur_dept() and s.key = p_key
      and s.effective_from <= (now() at time zone 'Asia/Kuwait')::date;
  end if;
  n := coalesce(n, p_fb);
  if k is distinct from 'work' then return p_base + n; end if;
  st := sign(n)::int; lf := abs(n);
  while lf > 0 loop
    d := d + st;
    if extract(isodow from d) not in (5, 6) and not (d = any(coalesce(h, '{}'::date[]))) then lf := lf - 1; end if;
  end loop;
  return d;
end $$;
create or replace function public.sla_span(p_key text, p_base date, p_fb int) returns int
language sql stable security invoker set search_path = public as $$ select public.sla_add(p_key, p_base, p_fb) - p_base $$;

-- التصعيد في الرادار من esc_days للقاعدة المقابلة لنوع البند (القيم الاحتياطية = القيم السابقة حرفيًا)
create or replace function public.radar_sla(k text) returns integer
language sql stable security invoker set search_path = public as $$
  select case k when 'friday_no_khatib' then sla_esc('friday.khatib', 1) when 'booking_urgent' then sla_esc('booking.decide', 1)
    when 'booking_stale' then sla_esc('booking.close', 7) when 'permit_expiring' then sla_esc('permit.renew', 3)
    when 'sermon_correction' then sla_esc('sc.decide', 3) when 'coord_request' then sla_esc('req.reply', 4)
    when 'approval_no_permit' then sla_esc('permit.issue', 5) when 'task_overdue' then sla_esc('task.due', 5)
    when 'finance_gap' then sla_esc('rewards.approve', 14) when 'missing_data' then sla_esc('data.missing', 14) else 7 end $$;

-- قراءة قواعد القسم الحالي وسجلها (بصلاحيات المستدعي: RLS تحكم)
create or replace function public.sla_list() returns setof public.sla_rules
language sql stable security invoker set search_path = public as $$
  select * from public.sla_rules s where s.dept = cur_dept() order by s.sort, s.key $$;
create or replace function public.sla_log_list(p_limit int default 200) returns setof public.sla_rules_log
language sql stable security invoker set search_path = public as $$
  select * from public.sla_rules_log l where l.dept = cur_dept() order by l.at desc, l.id desc limit greatest(1, least(coalesce(p_limit, 200), 1000)) $$;

-- التعديل: المدير فقط، بسبب مكتوب، وحقول محددة؛ كل تعديل يُلحق بالسجل. لا يغيّر أي بيانات تشغيلية ولا يعتمد شيئًا.
create or replace function public.sla_set(p_key text, p_patch jsonb, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  d text := cur_dept(); o public.sla_rules; n public.sla_rules; b jsonb; a jsonb; ch text[];
  allowed text[] := array['days','day_kind','warn_days','exceptions','holidays','owner_role','prio','esc_days','esc_to','start_point','kind','approval','effective_from','source','note'];
  k text;
begin
  if my_role() is distinct from 'admin' or not coalesce(dept_ok(d), false) then raise exception 'تعديل المهل للمدير فقط' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'اكتب سبب التعديل (5 أحرف على الأقل)'; end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb then raise exception 'لا تعديل'; end if;
  for k in select jsonb_object_keys(p_patch) loop
    if not (k = any(allowed)) then raise exception 'حقل غير مسموح: %', k; end if;
  end loop;
  select * into o from public.sla_rules s where s.dept = d and s.key = p_key for update;
  if not found then raise exception 'قاعدة غير موجودة'; end if;
  n := o;
  if p_patch ? 'days' then n.days := (p_patch->>'days')::int; end if;
  if p_patch ? 'day_kind' then n.day_kind := p_patch->>'day_kind'; end if;
  if p_patch ? 'warn_days' then n.warn_days := nullif(p_patch->>'warn_days', '')::int; end if;
  if p_patch ? 'esc_days' then n.esc_days := nullif(p_patch->>'esc_days', '')::int; end if;
  if p_patch ? 'exceptions' then n.exceptions := left(coalesce(p_patch->>'exceptions', ''), 500); end if;
  if p_patch ? 'holidays' then
    if jsonb_typeof(p_patch->'holidays') <> 'array' then raise exception 'تواريخ الاستثناء قائمة'; end if;
    n.holidays := coalesce((select array_agg(distinct x::date order by x::date) from jsonb_array_elements_text(p_patch->'holidays') x), '{}'::date[]);
  end if;
  if p_patch ? 'owner_role' then n.owner_role := left(btrim(coalesce(p_patch->>'owner_role', '')), 80); end if;
  if p_patch ? 'prio' then n.prio := p_patch->>'prio'; end if;
  if p_patch ? 'esc_to' then n.esc_to := left(btrim(coalesce(p_patch->>'esc_to', '')), 80); end if;
  if p_patch ? 'start_point' then
    if not exists (select 1 from jsonb_array_elements(o.start_opts) e where e->>'v' = p_patch->>'start_point') then raise exception 'نقطة بدء غير متاحة لهذه القاعدة'; end if;
    n.start_point := p_patch->>'start_point';
  end if;
  if p_patch ? 'kind' then n.kind := p_patch->>'kind'; end if;
  if p_patch ? 'approval' then n.approval := left(btrim(coalesce(p_patch->>'approval', '')), 160); end if;
  if p_patch ? 'effective_from' then n.effective_from := (p_patch->>'effective_from')::date; end if;
  if p_patch ? 'source' then n.source := left(coalesce(p_patch->>'source', ''), 600); end if;
  if p_patch ? 'note' then n.note := left(coalesce(p_patch->>'note', ''), 500); end if;
  b := to_jsonb(o) - 'updated_by' - 'updated_at'; a := to_jsonb(n) - 'updated_by' - 'updated_at';
  select array_agg(e.key order by e.key) into ch from jsonb_each(a) e where e.value is distinct from b->e.key;
  if ch is null then raise exception 'لا تغيير في القيم'; end if;
  update public.sla_rules s set days = n.days, day_kind = n.day_kind, warn_days = n.warn_days, esc_days = n.esc_days, exceptions = n.exceptions,
    holidays = n.holidays, owner_role = n.owner_role, prio = n.prio, esc_to = n.esc_to, start_point = n.start_point, kind = n.kind,
    approval = n.approval, effective_from = n.effective_from, source = n.source, note = n.note, updated_by = auth.uid(), updated_at = now()
  where s.dept = d and s.key = p_key;
  insert into public.sla_rules_log (dept, key, before, after, changed, reason, by_uid, by_name)
  values (d, p_key, b, a, ch, btrim(p_reason), auth.uid(), coalesce((select p.name from profiles p where p.id = auth.uid()), ''));
  return a;
end $$;

revoke all on function public.sla_days(text, int), public.sla_warn(text, int), public.sla_esc(text, int), public.sla_add(text, date, int),
  public.sla_span(text, date, int), public.sla_list(), public.sla_log_list(int), public.sla_set(text, jsonb, text) from public, anon;
grant execute on function public.sla_days(text, int), public.sla_warn(text, int), public.sla_esc(text, int), public.sla_add(text, date, int),
  public.sla_span(text, date, int), public.sla_list(), public.sla_log_list(int), public.sla_set(text, jsonb, text) to authenticated;

-- ============ د) ترقيع الدوال القائمة لتقرأ من الجدول ============
-- يقرأ التعريف الحي، ويستبدل كل مقطع ثابت ببديل يقرأ القاعدة مع القيمة الاحتياطية نفسها، ويرفض إن غاب أي مقطع.
-- للتراجع: غيّر rev إلى true ونفّذ الكتلة نفسها (يُطبَّق العكس بترتيب معكوس).
do $patch$
declare
  rev boolean := false;
  P jsonb := $j$[
   ["public.radar_items()", [
     ["and p.until between t and t + 14", "and p.until between t and t + sla_warn('permit.renew', 14)"],
     ["(p.until - 14)::timestamptz", "(p.until - sla_warn('permit.renew', 14))::timestamptz"],
     ["grace int := 3;", "grace int := sla_days('permit.issue', 3);"],
     ["((d.e->>'date')::date + grace)::timestamptz", "sla_add('permit.issue', (d.e->>'date')::date, 3)::timestamptz"],
     ["and (d.e->>'date')::date <= t - grace", "and sla_add('permit.issue', (d.e->>'date')::date, 3) <= t"],
     ["'موافقة بلا تصريح بعد المهلة'", "'موافقة بلا تصريح بعد المدة الاسترشادية'"],
     ["q.created_at + interval '3 days'", "q.created_at + sla_span('req.reply', (q.created_at at time zone 'Asia/Kuwait')::date, 3) * interval '1 day'"],
     ["q.created_at < now() - interval '3 days'", "q.created_at + sla_span('req.reply', (q.created_at at time zone 'Asia/Kuwait')::date, 3) * interval '1 day' < now()"],
     ["r.created_at + interval '3 days'", "r.created_at + sla_span('req.reply', (r.created_at at time zone 'Asia/Kuwait')::date, 3) * interval '1 day'"],
     ["r.created_at < now() - interval '3 days'", "r.created_at + sla_span('req.reply', (r.created_at at time zone 'Asia/Kuwait')::date, 3) * interval '1 day' < now()"],
     ["g.created_at + interval '3 days'", "g.created_at + sla_span('req.reply', (g.created_at at time zone 'Asia/Kuwait')::date, 3) * interval '1 day'"],
     ["g.created_at < now() - interval '3 days'", "g.created_at + sla_span('req.reply', (g.created_at at time zone 'Asia/Kuwait')::date, 3) * interval '1 day' < now()"],
     ["b.day between t and t + 3", "b.day between t and t + sla_warn('booking.decide', 3)"],
     ["(b.day - 3)::timestamptz", "(b.day - sla_warn('booking.decide', 3))::timestamptz"],
     ["c.requested_at < now() - interval '3 days'", "c.requested_at + sla_span('sc.decide', (c.requested_at at time zone 'Asia/Kuwait')::date, 3) * interval '1 day' < now()"],
     ["(nfri - 7)::timestamptz", "(nfri - sla_warn('friday.khatib', 7))::timestamptz"]]],
   ["public.radar_sync()", [
     ["' يوم والمهلة '", "' يوم والمدة الاسترشادية '"]]],
   ["public.obligations_list()", [
     ["wq_grace int := 5;", "wq_grace int := sla_days('wq.in', 7);"],
     ["rw_grace int := 10;", "rw_grace int := sla_days('rewards.approve', 10);"],
     ["  grace int := 3;", "  grace int := sla_days('permit.issue', 3);"],
     ["least((d.e->>'date')::date + grace,", "least(sla_add('permit.issue', (d.e->>'date')::date, 3),"],
     ["(q.created_at at time zone 'Asia/Kuwait')::date + grace", "sla_add('req.reply', (q.created_at at time zone 'Asia/Kuwait')::date, 3)"],
     ["(r.created_at at time zone 'Asia/Kuwait')::date + grace", "sla_add('req.reply', (r.created_at at time zone 'Asia/Kuwait')::date, 3)"],
     ["(g.created_at at time zone 'Asia/Kuwait')::date + grace", "sla_add('req.reply', (g.created_at at time zone 'Asia/Kuwait')::date, 3)"],
     ["w.dd + wq_grace", "sla_add('wq.in', w.dd, 7)"],
     ["((m.ym || '-01')::date + interval '1 month')::date - 1 + rw_grace", "sla_add('rewards.approve', ((m.ym || '-01')::date + interval '1 month')::date - 1, 10)"]]],
   ["public.tx_rows(text)", [
     ["then a.dt + 7 when", "then sla_add('approval.acts', a.dt, 7) when"],
     ["then a.dt + 3 when", "then sla_add('permit.issue', a.dt, 3) when"],
     ["pe.until <= td + 14", "pe.until <= td + sla_warn('permit.renew', 14)"],
     ["then w.dt + 3 when w.dir = 'out' then w.dt + 14 else w.dt + 7 end", "then sla_add('wq.decision', w.dt, 3) when w.dir = 'out' then sla_add('wq.out', w.dt, 14) else sla_add('wq.in', w.dt, 7) end"],
     ["w.dt < td - 60", "w.dt < td - sla_days('wq.archive', 60)"],
     ["'كتاب أقدم من 60 يومًا (أرشيف)'", "'كتاب أقدم من ' || sla_days('wq.archive', 60) || ' يومًا (أرشيف)'"],
     ["ow.assignee, q.dt + 3,", "ow.assignee, sla_add('req.reply', q.dt, 3),"],
     ["g.decided_by, (g.created_at at time zone 'Asia/Kuwait')::date + 3, 0,", "g.decided_by, sla_add('req.reply', (g.created_at at time zone 'Asia/Kuwait')::date, 3), 0,"]]]
  ]$j$;
  f jsonb; pr jsonb; def text; a text; b text; i int; n int;
begin
  for f in select * from jsonb_array_elements(P) loop
    def := pg_get_functiondef((f->>0)::regprocedure);
    n := jsonb_array_length(f->1);
    for i in 0 .. n - 1 loop
      pr := f->1->(case when rev then n - 1 - i else i end);
      a := case when rev then pr->>1 else pr->>0 end; b := case when rev then pr->>0 else pr->>1 end;
      if position(a in def) = 0 then raise exception 'مقطع غير موجود في %: %', f->>0, a; end if;
      def := replace(def, a, b);
    end loop;
    execute def;
  end loop;
end $patch$;
