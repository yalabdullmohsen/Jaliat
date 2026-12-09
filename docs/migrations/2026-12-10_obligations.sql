-- 2026-12-10 (v231): مركز الالتزامات والاستحقاقات obligations_list() — استحقاقات قادمة ومتأخرة مشتقة من البيانات الحقيقية بقواعد ثابتة (لا ذكاء اصطناعي).
-- بصلاحيات المستدعي (security invoker): كل استعلام يمر بسياسات RLS والأقسام نفسها، فلا يرى أحد إلا ما يراه في الصفحات.
-- قاعدة ثابتة: انتهاء الموعد لا يُعدّ تنفيذًا؛ البند يبقى «متأخرًا» حتى يوجد دليل التنفيذ في البيانات (تصريح، اعتماد، قرار، متابعة).
-- النافذة: كل متأخر + ما يستحق خلال 31 يومًا. المخرجات بلا أرقام مدنية ولا هواتف ولا آيبان.
-- الأعمدة: kind النوع، title الوصف، reason السبب، ref المعرّف (الدليل)، ref_date تاريخ الدليل، due الاستحقاق،
--          owner المسؤول (معرّف موظف إن وُجد)، owner_label صفة المسؤول، action الإجراء المقترح، view الصفحة.
-- اسم الترحيل في Supabase: obligations_list
-- التراجع:
--   drop function if exists public.obligations_list();

create or replace function public.obligations_list()
returns table(kind text, title text, reason text, ref text, ref_date date, due date,
              owner uuid, owner_label text, action text, view text)
language plpgsql stable security invoker set search_path = public as $$
declare
  t date := (now() at time zone 'Asia/Kuwait')::date;
  hz date := t + 31;                                                -- أفق القادم
  epoch date := coalesce((select left(s.value->>'since', 10)::date from settings s where s.key = 'permit_epoch'), t - 45);
  grace int := 3;                                                   -- مهلة إصدار التصريح بعد الموافقة، ومهلة الرد على الطلبات (أيام)
  wq_grace int := 5;                                                -- مهلة متابعة كتاب وثيقة وارد (أيام)
  rw_grace int := 10;                                               -- مهلة اعتماد كشف المكافآت بعد نهاية الشهر (أيام)
  d text := cur_dept();
begin
  if my_role() is null then return; end if;

  -- 1) انتهاء التصاريح: آخر تصريح ساري لنشاط مجدول ينتهي قبل نهاية النشاط (أو انتهى ولم يُجدَّد = متأخر)
  return query
  select 'permit_expiry', 'انتهاء تصريح نشاط جارٍ',
         case when p.until < t then 'انتهى التصريح والنشاط مستمر بلا تصريح جديد' else 'ينتهي التصريح والنشاط مستمر بعده' end,
         coalesce(nullif(p.no, ''), p.id::text), p.until, p.until,
         p.issued_by, 'مُصدر التصريح', 'جدّد الموافقة أو أصدر تصريحًا جديدًا', 'permits'
  from permits p join acts a on a.id = p.act_id
  where not coalesce(p.revoked, false) and p.until <= hz
    and a.data->>'status' = 'مجدول' and (coalesce(a.data->>'end', '') = '' or (a.data->>'end') > p.until::text)
    and not exists (select 1 from permits q where q.act_id = p.act_id and not coalesce(q.revoked, false) and q.until > p.until);

  -- 2) أنشطة معتمدة بلا تصريح: موافقة مسجلة (بعد بدء نظام التصاريح) لها أنشطة مجدولة بلا أي تصريح.
  --    الاستحقاق = الأسبق من (تاريخ الموافقة + المهلة) وبداية أول نشاط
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

  -- 3) أشهر المكافآت غير المعتمدة: شهر فيه خطب مسجلة للقسم بلا كشف معتمد (reward_approvals) ولا سجل صرف (reward_history)
  --    الاستحقاق = نهاية الشهر + المهلة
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

  -- 4) طلبات بلا رد بعد المهلة (أو تقترب منها): طلبات المنسقين، تحديث البيانات، طلبات الحساب. الاستحقاق = الإنشاء + المهلة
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

  -- 5) كتب وثيقة واردة بلا متابعة: لا رد في وثيقة، ولا قيد متابعة (wq_track)، ولا إبلاغ منسق (wq_notify)، ولا تسجيل موافقة في الوثائق.
  --    الاستحقاق = تاريخ الكتاب + المهلة. من 1/10/2026 (بداية تتبع الكتب في النظام)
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
end $$;

revoke all on function public.obligations_list() from public, anon;
grant execute on function public.obligations_list() to authenticated;
