-- 2026-12-10 (v224): لوحة القيادة التنفيذية exec_dashboard() للمدير ورئيس القسم (role = admin).
-- بصلاحيات المستدعي (security invoker): كل عدّ يمر بسياسات RLS والأقسام (dept_jl = القسم الحالي cur_dept()) فلا يرى أحد إلا ما يراه في الصفحات.
-- تعيد أعدادًا مجمّعة فقط (لا أسماء ولا أرقام مدنية ولا هواتف ولا آيبان)، ولكل رقم مصدره: src = «الجدول: الشرط» ليكون قابلًا للتحقق.
-- العدّ في الخادم على كل الصفوف (لا يعتمد على حد 1000 صف في المتصفح).
-- يربط بالموجود ولا يكرره: radar_items() للاختناقات (أكثر الأنواع وأقدمها)، finance_gaps() لفجوات المكافآت، reward_approvals.recon للفروق،
--   health_events (سياسة he_admin_read) لصحة النظام، وقواعد الرادار نفسها للتأخر والبيانات الناقصة والجمعة القادمة.
-- حالة النشاط: نسخة مطابقة لـ act_effective_core (v219) داخل الاستعلام، لأن act_effective* داخلية بلا صلاحية تنفيذ للمستخدمين (لم تُغيَّر الصلاحيات).
-- لا جداول جديدة ولا تعديل لبيانات ولا تغيير لأي صلاحية قائمة؛ دالة جديدة واحدة تُمنح لـ authenticated فقط وترفض غير المدير.
-- اسم الترحيل في Supabase: exec_dashboard، ثم تصحيحات صغيرة بالاسم exec_dashboard_fix_var وexec_dashboard_drop_act_off وexec_dashboard_src_text؛ هذا الملف هو النص النهائي المطبّق.
-- نتيجة الاختبار (10/12/2026، أعداد مجمّعة): المدير ورئيس القسم في الجاليات: 280 نشاطًا جاريًا، 3 قادمة، 25 منتهية، 113 موافقة سارية (19 تنتهي خلال 30 يومًا)، 146 تصريحًا ساريًا،
--   43 جالية و69 منسقًا نشطًا، 80 مسجد جمعة (لا ناقص للقادمة، و80 بلا سجل للجمعة الماضية 4/12)، فجوة مكافآت واحدة، نشاط واحد ناقص، 3 أنواع اختناق، 0 أحداث مفتوحة، 0 مهام مفتوحة؛
--   المدير على القسم النسائي: كلها 0 (لا بيانات فيه)؛ رئيس قسم الجاليات حين يطلب القسم النسائي: كلها 0 (RLS يمنعه)؛ الموظف واطلاع القسم النسائي: مرفوضان (42501).
-- التراجع:
--   drop function if exists public.exec_dashboard();

create or replace function public.exec_dashboard()
returns jsonb
language plpgsql stable security invoker set search_path = public as $$
declare
  t date := (now() at time zone 'Asia/Kuwait')::date;
  ts text := to_char((now() at time zone 'Asia/Kuwait')::date, 'YYYY-MM-DD');
  nfri date := t + ((5 - extract(dow from t)::int + 7) % 7);          -- الجمعة القادمة (أو اليوم إن كان جمعة)
  pfri date;                                                          -- الجمعة الماضية
  epoch date := coalesce((select left(s.value->>'since', 10)::date from settings s where s.key = 'permit_epoch'), t - 45);
  r jsonb := '{}'::jsonb;
  m jsonb;
begin
  if coalesce(my_role(), '') <> 'admin' then
    raise exception 'لوحة القيادة للمدير ورئيس القسم فقط' using errcode = '42501';
  end if;
  pfri := case when nfri = t then t - 7 else nfri - 7 end;

  -- 1) الطلبات والمعاملات (requests) والمهام (tasks)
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

  -- 2) الموافقات (refs …docs) والتصاريح (permits)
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

  -- 3) الأنشطة بالحالة المشتقة (مطابقة act_effective_core/effAct): البداية والنهاية من النشاط ثم من موافقته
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
    -- تصاريح معلّقة: نشاط له موافقة سارية بعد بدء نظام التصاريح، غير ملغى/مكتمل، بلا تصريح غير ملغى (permitNeeds)
    'pm_need',    jsonb_build_object('n', count(*) filter (where doc is not null and st0 not in ('ملغى', 'مكتمل')
                      and coalesce(doc->>'date', '') >= to_char(epoch, 'YYYY-MM-DD') and (coalesce(doc->>'end', '') = '' or (doc->>'end') >= ts)
                      and not exists (select 1 from permits p where p.act_id = b.id and not coalesce(p.revoked, false))),
                      'src', 'acts ⟵ refs(docs): موافقة سارية بتاريخ >= permit_epoch بلا تصريح في permits'),
    -- جودة البيانات: قاعدة الرادار 9 (نشاط مجدول لم ينته ينقصه حقل جوهري)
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

  -- 4) الجاليات والمنسقون (refs …comms و…coords) وتقارير المنسقين (coord_reports)
  r := r || jsonb_build_object(
    'comm_n', jsonb_build_object('n', (select count(*) from refs d, jsonb_array_elements(case when jsonb_typeof(d.data->'list') = 'array' then d.data->'list' else '[]'::jsonb end) e where d.id ~ '(^|:)comms$'),
                                 'src', 'refs(comms).list: كل الجاليات'),
    'coord_active', jsonb_build_object('n', (select count(*) from refs d, jsonb_array_elements(case when jsonb_typeof(d.data->'list') = 'array' then d.data->'list' else '[]'::jsonb end) e
                                             where d.id ~ '(^|:)coords$' and coalesce(e->>'status', '') <> 'سابق'), 'src', 'refs(coords).list: status ليست سابق'),
    'comm_norep', jsonb_build_object('n', (select count(*) from refs d, jsonb_array_elements(case when jsonb_typeof(d.data->'list') = 'array' then d.data->'list' else '[]'::jsonb end) e
                                           where d.id ~ '(^|:)comms$' and not exists (select 1 from coord_reports c where c.comm = e->>'name' and c.created_at > now() - interval '60 days')),
                                  'src', 'refs(comms).list بلا تقرير في coord_reports خلال 60 يومًا'),
    'rep_unseen', jsonb_build_object('n', (select count(*) from coord_reports c where c.seen_at is null), 'src', 'coord_reports: seen_at فارغ'));

  -- 5) خطب الجمعة (khatibs + sermons + khatib_temp + khatib_swaps): الجمعة القادمة (قاعدة الرادار 7) والماضية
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

  -- 6) المكافآت: آخر شهر معتمد (reward_approvals)، الفروق في المطابقة (recon)، الفجوات (finance_gaps)
  select jsonb_build_object(
    'rw_last', jsonb_build_object('m', ra.month, 'v', ra.version, 'n', ra.rows_n, 'src', 'reward_approvals: أحدث شهر معتمد (أعلى نسخة)'),
    'rw_recon', jsonb_build_object('n', coalesce(jsonb_array_length(case when jsonb_typeof(ra.recon) = 'array' then ra.recon end), 0), 'src', 'reward_approvals.recon لأحدث شهر معتمد'))
  into m from (select * from reward_approvals order by month desc, version desc limit 1) ra;
  r := r || coalesce(m, jsonb_build_object('rw_last', jsonb_build_object('m', null, 'n', 0, 'src', 'reward_approvals: لا اعتماد بعد'),
                                           'rw_recon', jsonb_build_object('n', 0, 'src', 'reward_approvals.recon')));
  r := r || jsonb_build_object(
    'rw_hist', jsonb_build_object('m', (select max(h.month) from reward_history h), 'src', 'reward_history: أحدث شهر في سجل الكشوف'),
    'rw_gaps', jsonb_build_object('n', (select count(*) from finance_gaps()), 'src', 'finance_gaps(): أشهر غائبة من سجل المكافآت'));

  -- 7) الاختناقات: أكثر أنواع حالات الرادار عددًا وأقدمها (radar_items بصلاحيات المستدعي)
  r := r || jsonb_build_object('bottlenecks', coalesce((
    select jsonb_agg(jsonb_build_object('kind', kind, 'n', n, 'oldest', oldest, 'crit', crit) order by n desc, oldest)
    from (select ri.kind, count(*) n, min(coalesce(ri.at::date, ri.due)) oldest, count(*) filter (where ri.prio = 'حرج') crit from radar_items() ri group by ri.kind) z), '[]'::jsonb),
    'bottlenecks_src', 'radar_items(): تجميع بالنوع، العدد وأقدم بداية (at أو due)');

  -- 8) عبء العمل: المهام المفتوحة لكل موظف (عدد فقط، بلا تقييم أداء)
  r := r || jsonb_build_object('workload', coalesce((
    select jsonb_agg(jsonb_build_object('uid', assignee, 'open', n, 'late', late) order by n desc)
    from (select k.assignee, count(*) n, count(*) filter (where k.due < t) late from tasks k
          where k.status in ('جديدة', 'تم الاستلام', 'قيد التنفيذ') and k.assignee is not null group by k.assignee) z), '[]'::jsonb),
    'workload_src', 'tasks: مفتوحة مجمّعة حسب assignee');

  -- 9) صحة النظام: الأحداث المفتوحة (health_events، يقرؤها المدير فقط بسياسة he_admin_read)
  select jsonb_build_object(
    'health_open', jsonb_build_object('n', count(*), 'src', 'health_events: status = مفتوح'),
    'health_crit', jsonb_build_object('n', count(*) filter (where h.severity = 'حرج'), 'src', 'health_events: مفتوح و severity = حرج'))
  into m from health_events h where h.status = 'مفتوح';
  r := r || m;

  return r || jsonb_build_object('at', now(), 'today', ts, 'dept', cur_dept());
end $$;

revoke all on function public.exec_dashboard() from public, anon;
grant execute on function public.exec_dashboard() to authenticated;

-- ======================= الاختبار (تقليد الأدوار، يُرجَع كل شيء بـ raise exception) =======================
-- do $$
-- declare u record; out text := ''; j jsonb;
-- begin
--   for u in select * from (values
--       ('مدير الإدارة', (select id from profiles where role='admin' and dept='all' and view_dept is null limit 1), ''),
--       ('مدير الإدارة/النسائي', (select id from profiles where role='admin' and dept='all' and view_dept is null limit 1), 'daw_w'),
--       ('رئيس القسم', (select id from profiles where role='admin' and dept='com_m' limit 1), ''),
--       ('رئيس القسم/النسائي', (select id from profiles where role='admin' and dept='com_m' limit 1), 'daw_w'),
--       ('موظف', (select id from profiles where role='editor' and dept='com_m' limit 1), ''),
--       ('اطلاع القسم النسائي', (select id from profiles where role='viewer' and dept='daw_w' limit 1), '')) v(lbl, uid, dp)
--   loop
--     perform set_config('request.jwt.claims', json_build_object('sub', u.uid, 'role', 'authenticated')::text, true);
--     perform set_config('app.dept', u.dp, true);
--     set local role authenticated;
--     begin
--       j := public.exec_dashboard();
--       out := out || format(E'\n%s [%s]: طلبات مفتوحة=%s أنشطة جارية=%s قادمة=%s منتهية=%s تصاريح معلقة=%s ناقصة=%s خطب ناقصة قادمة=%s ماضية=%s مهام=%s اختناقات=%s أحداث=%s',
--         u.lbl, j->>'dept', j->'req_open'->>'n', j->'act_run'->>'n', j->'act_up'->>'n', j->'act_ended'->>'n', j->'pm_need'->>'n', j->'dq_total'->>'n',
--         j->'fri_next_miss'->>'n', j->'fri_prev_miss'->>'n', j->'task_open'->>'n', jsonb_array_length(j->'bottlenecks'), j->'health_open'->>'n');
--     exception when others then out := out || format(E'\n%s: مرفوض (%s)', u.lbl, sqlerrm);
--     end;
--     reset role;
--   end loop;
--   raise exception 'نتيجة الاختبار:%', out;
-- end $$;
