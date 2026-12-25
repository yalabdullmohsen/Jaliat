-- تراجع v712 وv712b: يعيد الدوال كما كانت. لا يحذف perm_limits إن كان فيها تقييد.
drop trigger if exists a00_safe_save on public.refs; drop trigger if exists a00_safe_save on public.acts; drop trigger if exists a00_safe_save on public.khatibs; drop trigger if exists a00_safe_save on public.notes; drop trigger if exists a_act_number on public.acts;
CREATE OR REPLACE FUNCTION public.perm_area_can(p_area text, p_op text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select auth.uid() is not null and (
    coalesce((select public.my_role() = 'admin'), false)                                   -- المديرون (ومنهم المالك والمدير العام) بلا تقييد
    or not exists (select 1 from public.perm_keys k where k.area = p_area)                  -- منطقة غير مُكتلجة: لا تقييد
    or not exists (select 1 from public.perm_keys k where k.area = p_area and public.has_perm(k.key))  -- غير محكوم: سلوك الدور كما هو
    or coalesce((select public.has_perm(k.key) from public.perm_keys k where k.area = p_area and k.op = p_op limit 1), false)
  )
$function$;

CREATE OR REPLACE FUNCTION public.act_edit_approve(p_req uuid, p_mosque text DEFAULT NULL::text, p_comm text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.requests := private.req_staff(p_req, array['تعديل', 'إيقاف']); d jsonb; ed text;
begin
  if not coalesce(public.perm_area_can('requests', 'edit'), false) or not coalesce(public.perm_area_can('acts', 'edit'), false) then raise exception 'لا تملك صلاحية تعديل الأنشطة' using errcode = '42501'; end if;
  select * into r from public.requests where id = p_req for update;
  if not found or r.dept is distinct from public.cur_dept() or not coalesce(public.dept_ok(r.dept), false)
     or not coalesce(r.data->>'kind' in ('تعديل','إيقاف'), false) then
    raise exception 'الطلب غير موجود' using errcode = '42501';
  end if;
  if r.status in ('معتمد','مكتمل','مرفوض','ملغى') then raise exception 'الطلب مُغلق من قبل'; end if;
  if not coalesce(private.injaz_can_officially_approve(r.dept), false) then
    raise exception 'الاعتماد الرسمي لرئيس القسم المكلّف أو مدير النظام فقط' using errcode = '42501';
  end if;
  d := r.data;
  if nullif(p_mosque, '') is not null then d := jsonb_set(d, '{edit,mosque_id}', to_jsonb(p_mosque)); end if;
  if nullif(p_comm, '') is not null then d := jsonb_set(d, '{edit,to_comm}', to_jsonb(p_comm)); end if;
  ed := case when d->>'kind' = 'إيقاف' then 'stop' else d->'edit'->>'ed' end;
  d := d || jsonb_build_object('reply', case ed when 'stop' then 'تم إيقاف النشاط في النظام.' when 'notmine' then 'تم تصحيح النشاط، ولم يعد مسجلًا ضمن أنشطتكم.' when 'mine' then 'تم تسجيل النشاط ضمن أنشطتكم.' else 'تم تعديل النشاط بالبيانات المطلوبة.' end, 'done', jsonb_build_object('at', now(), 'by', auth.uid()));
  if jsonb_typeof(d->'ack') is distinct from 'object' then d := d || jsonb_build_object('ack', jsonb_build_object('at', now(), 'by', auth.uid(), 'via', 'done')); end if;
  update public.requests set data = d, status = 'معتمد', updated_at = now() where id = r.id returning * into r;
  return jsonb_build_object('req', (select to_jsonb(q) from public.requests q where q.id = r.id), 'act', (select to_jsonb(a) from public.acts a where a.id = r.data->>'act_ref' and a.dept = r.dept));
end $function$;

CREATE OR REPLACE FUNCTION public.subst_approve(p_req uuid, p_kh text DEFAULT NULL::text, p_cid text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.requests := private.subst_staff(p_req); d jsonb; c text := nullif(regexp_replace(coalesce(p_cid, ''), '\s', '', 'g'), '');
begin
  if not coalesce(public.perm_area_can('requests', 'edit'), false) or not coalesce(public.perm_area_can('sermons', 'add'), false) then raise exception 'لا تملك صلاحية اعتماد الاستبدال' using errcode = '42501'; end if;
  if not coalesce(private.injaz_can_officially_approve(r.dept), false) then
    raise exception 'الاعتماد الرسمي لرئيس القسم المكلّف أو مدير النظام فقط' using errcode = '42501';
  end if;
  if r.status = 'معتمد' then raise exception 'الطلب معتمد من قبل'; end if;
  if c is not null then if c !~ '^\d{12}$' then raise exception 'الرقم المدني 12 رقمًا'; end if;
    insert into private.subst_civil (req_id, cid, by_staff) values (r.id, c, true) on conflict (req_id) do update set cid = excluded.cid, by_staff = true, at = now(); end if;
  d := r.data; if nullif(p_kh, '') is not null then d := jsonb_set(d, '{acts,0,kh_id}', to_jsonb(p_kh)); end if;
  d := d || jsonb_build_object('reply', 'تم اعتماد استبدال الخطيب للجمع المطلوبة.', 'done', jsonb_build_object('at', now(), 'by', auth.uid()));
  if coalesce(d->'ack', 'null') = 'null' then d := d || jsonb_build_object('ack', jsonb_build_object('at', now(), 'by', auth.uid(), 'via', 'done')); end if;
  update public.requests set data = d, status = 'معتمد', updated_at = now() where id = r.id;
  return (select to_jsonb(q) from public.requests q where q.id = r.id);
end $function$;

CREATE OR REPLACE FUNCTION private.injaz_requests_approval_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  old_kind text;
  new_kind text := new.data->>'kind';
  old_hall boolean := false;
  new_hall boolean := coalesce(new_kind = 'حجز قاعة' and new.data->>'src' = 'portal', false);
begin
  if new.status is distinct from 'معتمد' then return new; end if;
  if tg_op = 'UPDATE' then
    old_kind := old.data->>'kind';
    old_hall := coalesce(old_kind = 'حجز قاعة' and old.data->>'src' = 'portal', false);
    if old.status = 'معتمد' and new.dept is not distinct from old.dept
       and new_kind is not distinct from old_kind and old_hall = new_hall then return new; end if;
    if new.dept is distinct from old.dept or old_hall <> new_hall or (new_kind is distinct from old_kind
      and (new_kind in ('حجز قاعة','استبدال خطيب','تعديل','إيقاف','تحديث بيانات')
        or old_kind in ('حجز قاعة','استبدال خطيب','تعديل','إيقاف','تحديث بيانات'))) then
      raise exception 'احفظ نوع الطلب وقسمه أولًا قبل تسجيل القرار' using errcode = '42501';
    end if;
  end if;
  -- Booking owns both sides of its confirmation/synchronization policy.
  if new_hall then return new; end if;
  if not coalesce(private.injaz_can_officially_approve(new.dept), false) then
    raise exception 'الاعتماد الرسمي لرئيس القسم المكلّف أو مدير النظام فقط' using errcode = '42501';
  end if;
  if new_kind in ('تعديل','إيقاف') and
     (not coalesce(public.perm_area_can('requests','edit'), false)
      or not coalesce(public.perm_area_can('acts','edit'), false)) then
    raise exception 'لا تملك صلاحية تعديل الأنشطة' using errcode = '42501';
  end if;
  if new_kind = 'استبدال خطيب' and
     (not coalesce(public.perm_area_can('requests','edit'), false)
      or not coalesce(public.perm_area_can('sermons','add'), false)) then
    raise exception 'لا تملك صلاحية اعتماد الاستبدال' using errcode = '42501';
  end if;
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION public.injaz_approval_policy()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare d text:=public.cur_dept_strict();
begin
 if auth.uid() is null or public.my_role() is null or d is null or not coalesce(d=any(public.jl_secs()),false) or not coalesce(public.dept_ok(d),false)
 then raise exception 'اختر قسمًا متاحًا لحسابك.' using errcode='42501'; end if;
 return jsonb_build_object('dept',d,'required',true,
   'can_approve',private.injaz_can_officially_approve(d),
   'approver_role',private.injaz_official_approver_role(d),'head_available',exists(
     select 1 from public.dept_heads h join public.profiles p on p.id=h.user_id
      where h.dept=d and h.ended_at is null and p.dept=d and p.active and p.role in ('editor','admin')));
end
$function$;

CREATE OR REPLACE FUNCTION public.jln_daily_notify()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare td date := (now() at time zone 'Asia/Kuwait')::date; d record; n int; b record; r record;
begin
  for d in select x->>'no' no, x->>'subj' subj, x->>'comm' comm, (x->>'end')::date e from refs, jsonb_array_elements(data->'list') x where refs.id = public.jl_ref('docs') and coalesce(x->>'end','') ~ '^\d{4}-\d{2}-\d{2}$' loop
    if d.e - td in (14, 7, 3, 1, 0) then
      select count(*) into n from acts where data->>'doc' = d.no and public.act_effective_status(data, dept, td) not in ('ملغى','مؤجل','منتهٍ');
      if n > 0 then perform notify_team('doc_expiring', case when d.e = td then 'تنتهي اليوم الموافقة ' || d.no else 'الموافقة ' || d.no || ' تنتهي بعد ' || (d.e - td) || ' يوم' end, coalesce(d.comm,'') || ' — ' || n || ' نشاط مرتبط بها — جدّد قبل الانتهاء', '#doc:' || d.no, null); end if;
    end if;
  end loop;
  for b in select * from bookings where day = td and status <> 'ملغى' loop
    perform notify(b.created_by, 'booking_today', 'تذكير: حجز اليوم ' || to_char(b.t_from, 'HH12:MI'), coalesce(nullif(b.data->>'title',''), b.data->>'comm', ''), '#bk:' || b.id);
  end loop;
  for b in select * from bookings where status = 'مبدئي' and day between td and td + 3 loop
    perform notify(b.created_by, 'booking_today', 'حجز مبدئي يحتاج تأكيد', to_char(b.day, 'DD/MM/YYYY') || ' — ' || coalesce(b.data->>'title',''), '#bk:' || b.id);
  end loop;
  if extract(dow from td) = 6 then
    select count(*) into n from khatibs k where not exists (select 1 from sermons s where s.kh_id = k.id::text and s.fri = td - 1);
    if n > 0 and td - 1 >= public.trk_since('rewards', date '2027-01-01') then perform notify_admins('sermon_missing', n || ' خطبة غير مسجلة لجمعة أمس', 'سجّلها من صفحة مكافآت الخطباء', '#rewards', null); end if;
  end if;
  select count(*) into n from requests where status = 'جديد' and created_at < now() - interval '2 days';
  if n > 0 then perform notify_admins('request_waiting', n || ' طلب وارد بانتظار المراجعة', 'أكثر من يومين بدون إجراء', '#inbox', null); end if;
  for r in select * from requests where data->'ack' is null and status not in ('مرفوض') and created_at < now() - interval '1 day' and created_at > now() - interval '10 days' loop
    perform notify(r.created_by, 'request_ack', 'لم يُؤكد استلام الطلب ط-' || r.no || ' للمنسق', coalesce(r.data->>'org', r.data->>'comm', ''), '#req:' || r.id);
  end loop;
end $function$;

CREATE OR REPLACE FUNCTION public.obligations_list()
 RETURNS TABLE(kind text, title text, reason text, ref text, ref_date date, due date, owner uuid, owner_label text, action text, view text)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  t date := (now() at time zone 'Asia/Kuwait')::date;
  hz date := t + 31;
  epoch date := trk_since('approvals', coalesce((select left(s.value->>'since', 10)::date from settings s where s.key = 'permit_epoch'), t - 45));
  grace int := sla_days('permit.issue', 3);
  wq_grace int := sla_days('wq.in', 7);
  rw_grace int := sla_days('rewards.approve', 10);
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
         least(sla_at((select sla_rule('permit.issue', 3)), (d.e->>'date')::date), min(case when (a.data->>'start') ~ '^\d{4}-\d{2}-\d{2}$' then (a.data->>'start')::date end)),
         null::uuid, 'من يملك صلاحية إصدار التصاريح', 'أصدر التصاريح من صفحة التصاريح', 'permits'
  from refs r cross join lateral jsonb_array_elements(r.data->'list') d(e)
  join acts a on a.data->>'doc' = d.e->>'no' and a.data->>'status' = 'مجدول'
  where r.id ~ '(^|:)docs$' and (d.e->>'date') ~ '^\d{4}-\d{2}-\d{2}$' and (d.e->>'date')::date >= epoch
    and (coalesce(d.e->>'end', '') = '' or (d.e->>'end') >= t::text)
    and not exists (select 1 from permits p where p.act_id = a.id and not coalesce(p.revoked, false))
  group by d.e
  having least(sla_at((select sla_rule('permit.issue', 3)), (d.e->>'date')::date), min(case when (a.data->>'start') ~ '^\d{4}-\d{2}-\d{2}$' then (a.data->>'start')::date end)) <= hz;

  -- 3) أشهر المكافآت غير المعتمدة
  return query
  select 'reward_month', 'كشف مكافآت شهر غير معتمد',
         count(*) || ' خطبة مسجلة في الشهر بلا كشف معتمد',
         m.ym, (m.ym || '-01')::date, sla_at((select sla_rule('rewards.approve', 10)), ((m.ym || '-01')::date + interval '1 month')::date - 1),
         null::uuid, 'رئيس القسم (اعتماد الكشف)', 'راجع الكشف واعتمده من صفحة المكافآت', 'rewards'
  from (select to_char(s.fri, 'YYYY-MM') ym from sermons s where s.dept = d and s.fri <= t and s.fri >= (select trk_since('rewards', date '2026-10-01'))) m
  -- B14_01 (PERF-02): مجموعتا الأشهر تُحسبان مرة واحدة (InitPlan) بدل إعادة مسح reward_history لكل خطبة. المعنى نفسه حرفيًا:
  -- NOT EXISTS (شهر مطابق) ⇔ الشهر ليس في مجموعة الأشهر غير الفارغة (m.ym لا يكون NULL لأنه to_char لتاريخ غير فارغ).
  where m.ym <> all (coalesce((select array_agg(distinct ra.month) from reward_approvals ra where ra.dept = d and ra.month is not null), '{}'::text[]))
    and m.ym <> all (coalesce((select array_agg(distinct h.month) from reward_history h where h.dept = d and h.month is not null), '{}'::text[]))
  group by m.ym
  having sla_at((select sla_rule('rewards.approve', 10)), ((m.ym || '-01')::date + interval '1 month')::date - 1) <= hz;

  -- 4) طلبات بلا رد
  return query
  select 'request_reply', 'طلب منسق بلا رد', 'الحالة: ' || coalesce(nullif(q.status, ''), 'جديد'),
         'ط-' || coalesce(q.no::text, left(q.id::text, 8)), (q.created_at at time zone 'Asia/Kuwait')::date,
         sla_at((select sla_rule('req.reply', 3)), (q.created_at at time zone 'Asia/Kuwait')::date),
         null::uuid, 'موظف الطلبات في القسم', 'افتح الطلب وقرّر أو أكّد الاستلام', 'inbox'
  from requests q
  where coalesce(q.status, '') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى')
    and sla_at((select sla_rule('req.reply', 3)), (q.created_at at time zone 'Asia/Kuwait')::date) <= hz;
  return query
  select 'request_reply', 'طلب تحديث بيانات بلا رد', 'بانتظار الموافقة أو الرفض',
         left(r.id::text, 8), (r.created_at at time zone 'Asia/Kuwait')::date, sla_at((select sla_rule('req.reply', 3)), (r.created_at at time zone 'Asia/Kuwait')::date),
         null::uuid, 'موظف البوابة في القسم', 'راجع الطلب في «تحديث البيانات»', 'portal'
  from portal_profile_requests r where r.status = 'pending';
  return query
  select 'request_reply', 'طلب حساب بوابة بلا رد', 'بانتظار الاعتماد أو الرفض',
         left(g.id::text, 8), (g.created_at at time zone 'Asia/Kuwait')::date, sla_at((select sla_rule('req.reply', 3)), (g.created_at at time zone 'Asia/Kuwait')::date),
         null::uuid, 'موظف البوابة في القسم', 'اعتمد الحساب أو ارفضه', 'portal'
  from portal_signups g where g.status = 'pending';

  -- 5) كتب وثيقة واردة بلا متابعة
  return query
  select 'wq_no_follow', case when w.approval then 'كتاب موافقة وارد غير مسجل' else 'كتاب وارد بلا متابعة' end,
         'حالته في وثيقة: ' || coalesce(nullif(w.action_state, ''), 'بلا حالة'),
         coalesce(nullif(w.no, ''), w.id), w.dd, sla_at((select sla_rule('wq.in', 7)), w.dd),
         null::uuid, 'موظف وثيقة في القسم', case when w.approval then 'سجّل الموافقة ثم أصدر التصاريح' else 'تابع الكتاب أو سجّله منجزًا' end, 'watheqa'
  from (select x.*, to_date(substring(x.doc_date from '\d{2}/\d{2}/\d{4}'), 'DD/MM/YYYY') dd from watheqa_docs x
        where x.dir = 'in' and x.doc_date ~ '\d{2}/\d{2}/\d{4}') w
  where w.dd >= (select trk_since('correspondence', date '2026-10-01')) and sla_at((select sla_rule('wq.in', 7)), w.dd) <= hz
    and coalesce(w.action_state, '') <> 'تم الرد'
    and not exists (select 1 from wq_track k where k.wq_id = w.id)
    and not exists (select 1 from wq_notify n where n.wq_id = w.id)
    and not exists (select 1 from refs r cross join lateral jsonb_array_elements(r.data->'list') e
                    where r.id ~ '(^|:)docs$' and (e->>'no' = w.no or e->>'no' = any(coalesce(w.refs, '{}'::text[]))));
end $function$;

CREATE OR REPLACE FUNCTION public.radar_items()
 RETURNS TABLE(kind text, title text, reason text, evidence text, prio text, impact text, owner uuid, action text, view text, ref text, at timestamp with time zone, due date, needs_mgr boolean)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  t date := (now() at time zone 'Asia/Kuwait')::date;
  epoch date := trk_since('approvals', coalesce((select left(s.value->>'since', 10)::date from settings s where s.key = 'permit_epoch'), t - 45));
  grace int := sla_days('permit.issue', 3);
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
         (p.until - (select sla_warn('permit.renew', 14)))::timestamptz, p.until, false
  from permits p join acts a on a.id = p.act_id
  where not coalesce(p.revoked, false) and p.until between t and t + (select sla_warn('permit.renew', 14))
    and a.data->>'status' = 'مجدول' and (coalesce(a.data->>'end', '') = '' or (a.data->>'end') > p.until::text)
    and not exists (select 1 from permits q where q.act_id = p.act_id and not coalesce(q.revoked, false) and q.until > p.until);

  -- 2) موافقات بلا تصريح بعد المهلة
  return query
  select 'approval_no_permit', 'موافقة بلا تصريح بعد المدة الاسترشادية',
         'مضى ' || (t - (d.e->>'date')::date) || ' يوم على الموافقة ولم يصدر تصريح لـ ' || count(a.id) || ' نشاط',
         'الموافقة ' || (d.e->>'no') || ' بتاريخ ' || (d.e->>'date') || coalesce(' · ' || nullif(d.e->>'comm', ''), ''),
         case when t - (d.e->>'date')::date > 7 then 'عالٍ' else 'متوسط' end,
         'نشاط معتمد يعمل بلا تصريح يمكن التحقق منه', null::uuid, 'أصدر التصاريح من صفحة التصاريح', 'permits', d.e->>'no',
         sla_at((select sla_rule('permit.issue', 3)), (d.e->>'date')::date)::timestamptz, null::date, false
  from refs r cross join lateral jsonb_array_elements(r.data->'list') d(e)
  join acts a on a.data->>'doc' = d.e->>'no' and a.data->>'status' = 'مجدول'
  where r.id ~ '(^|:)docs$' and (d.e->>'date') ~ '^\d{4}-\d{2}-\d{2}$'
    and (d.e->>'date')::date >= epoch and sla_at((select sla_rule('permit.issue', 3)), (d.e->>'date')::date) <= t
    and (coalesce(d.e->>'end', '') = '' or (d.e->>'end') >= t::text)
    and not exists (select 1 from permits p where p.act_id = a.id and not coalesce(p.revoked, false))
  group by d.e;

  -- 3) طلبات منسقين بلا بت أكثر من 3 أيام
  return query
  select 'coord_request', 'طلب منسق بلا بت',
         'مضى ' || (t - (q.created_at at time zone 'Asia/Kuwait')::date) || ' يوم بلا قرار',
         'طلب رقم ' || coalesce(q.no::text, '') || ' · الحالة: ' || coalesce(q.status, 'جديد') || coalesce(' · ' || nullif(q.data->>'comm', ''), ''),
         case when q.created_at < now() - interval '7 days' then 'عالٍ' else 'متوسط' end,
         'تأخر الرد على المنسق يعطّل نشاط الجالية', null::uuid, 'افتح الطلب وقرّر', 'inbox', q.id::text, q.created_at + sla_len((select sla_rule('req.reply', 3)), (q.created_at at time zone 'Asia/Kuwait')::date) * interval '1 day', null::date, false
  from requests q
  where coalesce(q.status, '') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') and q.created_at + sla_len((select sla_rule('req.reply', 3)), (q.created_at at time zone 'Asia/Kuwait')::date) * interval '1 day' < now();
  return query
  select 'coord_request', 'طلب تعديل بيانات منسق بلا بت', 'مضى ' || (t - (r.created_at at time zone 'Asia/Kuwait')::date) || ' يوم بلا قرار',
         'الجالية: ' || coalesce(r.comm, ''), case when r.created_at < now() - interval '7 days' then 'عالٍ' else 'متوسط' end,
         'بيانات المنسق في النظام قد تكون قديمة', null::uuid, 'راجع الطلب واعتمده أو ارفضه', 'portal', r.id::text, r.created_at + sla_len((select sla_rule('req.reply', 3)), (r.created_at at time zone 'Asia/Kuwait')::date) * interval '1 day', null::date, false
  from portal_profile_requests r where r.status = 'pending' and r.created_at + sla_len((select sla_rule('req.reply', 3)), (r.created_at at time zone 'Asia/Kuwait')::date) * interval '1 day' < now();
  return query
  select 'coord_request', 'طلب حساب في البوابة بلا بت', 'مضى ' || (t - (g.created_at at time zone 'Asia/Kuwait')::date) || ' يوم بلا قرار',
         'الجالية: ' || coalesce(nullif(g.comm, ''), g.comm_new, ''), case when g.created_at < now() - interval '7 days' then 'عالٍ' else 'متوسط' end,
         'المنسق لا يستطيع دخول البوابة', null::uuid, 'اعتمد الحساب أو ارفضه', 'portal', g.id::text, g.created_at + sla_len((select sla_rule('req.reply', 3)), (g.created_at at time zone 'Asia/Kuwait')::date) * interval '1 day', null::date, false
  from portal_signups g where g.status = 'pending' and g.created_at + sla_len((select sla_rule('req.reply', 3)), (g.created_at at time zone 'Asia/Kuwait')::date) * interval '1 day' < now();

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
         (b.day - (select sla_warn('booking.decide', 3)))::timestamptz, b.day, false
  from bookings b where b.status in ('مبدئي', 'طلب بلا موافقة') and b.day between t and t + (select sla_warn('booking.decide', 3));
  -- 5ب) حجوزات انتهى موعدها دون بت: تنبيه واحد مجمّع
  return query
  select 'booking_stale', 'حجوزات انتهى موعدها دون بت', count(*) || ' حجز مضى موعده وما زال معلّقًا بلا قرار',
         concat_ws(' · ', nullif(count(*) filter (where b.status = 'طلب بلا موافقة') || ' طلب بلا موافقة', '0 طلب بلا موافقة'),
                          nullif(count(*) filter (where b.status = 'مبدئي') || ' مبدئي', '0 مبدئي'), 'الأقدم ' || min(b.day), 'الأحدث ' || max(b.day)),
         case when count(*) >= 10 then 'عالٍ' else 'متوسط' end,
         'سجل القاعات لا يعكس ما حدث فعلًا', null::uuid, 'راجع كل حجز وأغلقه بسبب وتاريخ الإجراء', 'halls', 'history',
         (max(b.day) + 1)::timestamptz, null::date, false
  from bookings b where b.status in ('مبدئي', 'طلب بلا موافقة') and b.day < t and b.day >= (select trk_since('bookings', date '2026-10-20'))
    and not exists (select 1 from booking_reviews v where v.booking_id = b.id and v.outcome = 'closed'
                    and v.at = (select max(w.at) from booking_reviews w where w.booking_id = b.id))
  having count(*) > 0;

  -- 6) طلبات إلغاء سجلات الخطب المعلقة (القسم الحالي فقط)
  return query
  select 'sermon_correction', 'طلب إلغاء سجل خطبة معلّق', coalesce(left(c.reason, 120), ''),
         'جمعة ' || coalesce(c.snapshot->>'fri', '') || ' · طُلب ' || (c.requested_at at time zone 'Asia/Kuwait')::date,
         case when c.requested_at + sla_len((select sla_rule('sc.decide', 3)), (c.requested_at at time zone 'Asia/Kuwait')::date) * interval '1 day' < now() then 'عالٍ' else 'متوسط' end,
         'يؤثر على احتساب المكافآت', c.requested_by, 'اعتمد الطلب أو ارفضه', 'rewards', c.id::text, c.requested_at, null::date, true
  from sermon_corrections c where c.status = 'pending' and c.dept = cur_dept();

  -- 7) الجمعة القادمة بلا خطيب
  return query
  select 'friday_no_khatib', 'مسجد بلا خطيب في الجمعة القادمة',
         case when coalesce(k.data->>'pri', '') = '' then 'لا خطيب أساسي ولا مؤقت مسجل' else 'اعتذار الخطيب بلا بديل' end,
         'جمعة ' || nfri || ' · ' || coalesce(nullif(k.data->>'mosque', ''), k.id),
         case when nfri - t <= 2 then 'حرج' else 'عالٍ' end,
         'خطبة جمعة بلا خطيب', null::uuid, 'عيّن خطيبًا بديلًا', 'fsched', k.id, (nfri - (select sla_warn('friday.khatib', 7)))::timestamptz, nfri, false
  from khatibs k
  where coalesce(k.data->>'mosque', '') <> ''
    and not exists (select 1 from sermons s where s.kh_id = k.id and s.fri = nfri and coalesce(s.who, '') <> 'none')
    and ((coalesce(k.data->>'pri', '') = '' and not exists (select 1 from khatib_temp m where m.kh_id = k.id and nfri between m.d_from and m.d_to))
      or exists (select 1 from khatib_swaps w where w.kh_id = k.id and w.fri = nfri and coalesce(w.sub_name, '') = ''));

  -- 6ب) تصريح قائم لنشاط ملغى: مراجعة بشرية فقط، لا إلغاء تلقائي للتصريح ولا تعديل للنشاط
  return query
  select 'permit_cancelled_act', 'تصريح قائم لنشاط ملغى',
         'النشاط ملغى والتصريح ' || coalesce(p.no, '') || ' غير ملغى وساري حتى ' || p.until,
         'التصريح ' || coalesce(p.no, '') || ' · النشاط ' || a.id || coalesce(' · ' || nullif(a.data->>'comm', ''), ''),
         'عالٍ', 'تصريح ساري لنشاط لا يُقام، يحتاج قرارًا بشريًا', p.issued_by,
         'راجع مع المخوّل: ألغِ التصريح يدويًا إن أُلغي النشاط فعلًا، أو صحّح حالة النشاط', 'permits', p.id::text,
         a.updated_at, p.until, false
  from permits p join acts a on a.id = p.act_id
  where not coalesce(p.revoked, false) and p.until >= t and a.data->>'status' = 'ملغى';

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

  -- 10) تعارض نسخة مع مصدرها: قرار بشري
  return query
  select 'data_conflict', 'تعارض بين السجلات يحتاج مراجعة', count(*) || ' تعارض في ' || count(distinct c.kind) || ' أنواع', left(string_agg(distinct c.title, ' · '), 300),
         case when bool_or(c.kind in ('permit_over', 'sermon_dupe', 'sermon_rate')) then 'عالٍ' else 'متوسط' end,
         'المعلومة نفسها مختلفة بين سجلين', null::uuid, 'راجع التعارضات وصحّح السجل الأصلي', 'fix', 'conflicts', null::timestamptz, null::date, false
  from source_conflicts() c having count(*) > 0;

  -- 11) مراجعات وثيقة المفتوحة
  return query
  select 'wqx_review', 'كتب وثيقة تنتظر المراجعة', q.n || ' اقتراح ربط أو نتيجة بلا قرار', 'الأقدم ' || (q.oldest at time zone 'Asia/Kuwait')::date,
         case when q.oldest < now() - interval '7 days' then 'عالٍ' else 'متوسط' end,
         'ردود وموافقات لم تُربط بمعاملاتها', null::uuid, 'افتح قسم المراجعة في مركز وثيقة', 'watheqa', 'review', q.oldest, null::date, false
  from wqx_review_pending() q where q.n > 0;
end $function$;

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
                            a.data->>'status' = 'مجدول' and (coalesce(a.data->>'end', '') = '' or a.data->>'end' >= td::text)
                              and a.id not in (select c->>'act' from jsonb_array_elements(public.staff_lesson_cover()) c where c->>'by' is not null) live from acts a), /* درس جُدِّد بنشاط أحدث وتصريح ساري: لا متابعة تجديد ولا تصريح له */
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
      join W v on v.id = y.id join X xx on xx.ref = y.ref where v.id is distinct from xx.wid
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
        from (select distinct on (e.ref, e.t, e.id) e.* from E e where e.id is not null order by e.ref, e.t, e.id, case e.st when 'مؤكد' then 0 else 1 end, e.via) d group by d.ref),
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
      case when a.en < td::text then null when coalesce(s.nall, 0) = 0 then sla_at((select sla_rule('approval.acts', 7)), a.dt) when s.npend > 0 then sla_at((select sla_rule('permit.issue', 3)), a.dt) when pe.until <= td + (select sla_warn('permit.renew', 14)) then pe.until end due,
      coalesce(w.natt, 0) natt, coalesce(l.lk, '[]'::jsonb) links,
      case when a.en < td::text and s.nlive > 0 then 'متابعة التجديد' when a.en < td::text then NONE when coalesce(s.nall, 0) = 0 then 'تسجيل الأنشطة من الموافقة'
           when s.npend > 0 then 'إصدار التصريح' when pe.until <= td + (select sla_warn('permit.renew', 14)) then 'تجديد الموافقة قبل انتهاء التصريح' else NONE end next_step,
      case when a.en < td::text and s.nlive > 0 then coalesce('wq:' || w.id, 'doc:' || a.no) when a.en < td::text then null when coalesce(s.nall, 0) = 0 then coalesce('wq:' || w.id, 'doc:' || a.no)
           when s.npend > 0 then 'pact:' || s.pend_act when pe.until <= td + (select sla_warn('permit.renew', 14)) then 'permit:' || pe.pid end next_tok,
      case when a.en < td::text and s.nlive > 0 then 'انتهت الموافقة ولها ' || s.nlive || ' نشاط ما زال مجدولًا' when a.en < td::text then 'انتهت مدة الموافقة'
           when coalesce(s.nall, 0) = 0 then 'لا نشاط في النظام يحمل رقم هذه الموافقة' when s.npend > 0 then s.npend || ' نشاط جارٍ بلا تصريح'
           when pe.until <= td + (select sla_warn('permit.renew', 14)) then 'أقرب تصريح ينتهي ' || pe.until else 'الأنشطة لها تصاريح سارية' end why,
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
      case when w.kind in ('موافقة', 'رفض') then sla_at((select sla_rule('wq.decision', 3)), w.dt) when w.dir = 'out' then sla_at((select sla_rule('wq.out', 14)), w.dt) else sla_at((select sla_rule('wq.in', 7)), w.dt) end,
      w.natt, coalesce(l.lk, '[]'::jsonb),
      case when tr.state = 'done' or w.status = 'مكتمل' or w.dt is null or w.dt < td - (select sla_days('wq.archive', 60)) then NONE
           when w.kind = 'موافقة' then 'تسجيل الموافقة'
           when w.kind = 'رفض' and coalesce(w.action_state, '') <> 'تم الرد' then 'إبلاغ المنسق بالاعتذار'
           when w.dir = 'out' and w.kind in ('طلب', 'صادر') and coalesce(w.action_state, '') <> 'تم الرد'
                and not exists (select 1 from W v where v.parent = w.id) and not exists (select 1 from WR wr where wr.rno = w.no) then 'متابعة الرد على الكتاب'
           when w.dir = 'in' and coalesce(w.action_state, '') in ('غير مقروء', 'لم يُتخذ إجراء') then 'دراسة الكتاب واتخاذ إجراء'
           else NONE end,
      'wq:' || w.id,
      case when tr.state = 'done' then 'وُسم منجزًا في متابعة الكتب' when w.status = 'مكتمل' then 'مكتمل في وثيقة'
           when w.dt is null or w.dt < td - (select sla_days('wq.archive', 60)) then 'كتاب أقدم من ' || (select sla_days('wq.archive', 60)) || ' يومًا (أرشيف)'
           when w.kind = 'موافقة' then 'موافقة في وثيقة لم تُسجَّل في الموافقات'
           when w.kind = 'رفض' then 'اعتذار وارد'
           when w.dir = 'out' and w.kind in ('طلب', 'صادر') then 'لا رد مسجل على الكتاب'
           else 'حالته في وثيقة: ' || coalesce(nullif(w.action_state, ''), nullif(w.status, ''), 'جديد') end,
      w.id
    from X x join W w on x.src = 'wq' and w.id = x.wid left join TR tr on tr.wq_id = w.id left join OW ow on ow.ref = x.ref left join L l on l.ref = x.ref
    union all
    select x.ref, 'ط-' || coalesce(q.no::text, ''), x.src, 'طلب منسق',
      concat_ws(' · ', nullif(q.data->>'org', ''), nullif(q.data->>'comm', ''), nullif(q.data->>'coord', '')),
      coalesce(nullif(q.data->>'subj', ''), 'طلب منسق'), q.dt, coalesce(q.status, 'جديد'), ow.assignee, sla_at((select sla_rule('req.reply', 3)), q.dt),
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
      g.decided_by, sla_at((select sla_rule('req.reply', 3)), (g.created_at at time zone 'Asia/Kuwait')::date), 0, '[]'::jsonb,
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
end $function$;

update public.sla_rules set label = 'تجهيز طلب تجديد النشاط قبل انتهاء فترته', owner_role = 'موظف القسم' where key = 'act.renew';
update public.sla_rules set label = 'تجديد التصريح قبل انتهائه لنشاط مستمر' where key = 'permit.renew';

drop trigger if exists req_kind_lock on public.requests;
drop function if exists private.req_kind_lock();
CREATE OR REPLACE FUNCTION public.kh_staff_save(p_id text, p_data jsonb, p_bank jsonb, p_rev timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  d text := public.cur_dept_strict();
  k public.khatibs%rowtype;
  fields constant text[] := array['n','mosque','area','gov','comm','label','note','pri','pph','pid','bak','bph','bid'];
  patch jsonb;
  next_data jsonb;
  c1 text;
  c2 text;
  b jsonb;
  cid text;
  nm text;
  prev_bank_cid text;
  bank_rows jsonb := '[]'::jsonb;
begin
  if auth.uid() is null or d is distinct from 'com_m'
     or not coalesce(public.dept_ok(d),false)
     or coalesce(public.my_role(),'') not in ('admin','editor')
     or not coalesce(public.perm_area_can('khatibs',case when p_id is null then 'add' else 'edit' end),false)
  then raise exception 'لا تملك صلاحية حفظ بيانات الخطيب.' using errcode='42501'; end if;

  if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>30000
     or jsonb_typeof(p_bank) is distinct from 'array' or octet_length(p_bank::text)>4000
     or (p_id is not null and (p_id='' or length(p_id)>100))
  then raise exception 'بيانات الحفظ غير صالحة.' using errcode='22023'; end if;
  if jsonb_array_length(p_bank)>2
  then raise exception 'بيانات الحفظ غير صالحة.' using errcode='22023'; end if;
  if jsonb_array_length(p_bank)>0 and not coalesce(public.has_perm('iban_edit'),false)
  then raise exception 'لا تملك صلاحية تعديل الحساب البنكي.' using errcode='42501'; end if;

  select coalesce(jsonb_object_agg(e.key,e.value),'{}'::jsonb) into patch
    from jsonb_each(p_data) e where e.key=any(fields);
  if exists(select 1 from jsonb_each(patch) e where e.key<>'n' and jsonb_typeof(e.value)<>'string')
  then raise exception 'بيانات الخطيب غير صالحة.' using errcode='22023'; end if;
  if p_id is not null then
    select * into k from public.khatibs where id=p_id and dept=d for update;
    if not found then raise exception 'سجل الخطيب غير متاح.' using errcode='P0002'; end if;
    if p_rev is null or k.updated_at is distinct from p_rev
    then raise exception 'تغيّر سجل الخطيب. أعد فتحه.' using errcode='40001'; end if;
  end if;
  next_data := coalesce(k.data,'{}'::jsonb) || patch;
  if p_id is not null then
    next_data := (next_data - 'n') || case when k.data ? 'n' then jsonb_build_object('n',k.data->'n') else '{}'::jsonb end;
  end if;
  c1 := btrim(coalesce(next_data->>'pid',''));
  c2 := btrim(coalesce(next_data->>'bid',''));
  if btrim(coalesce(next_data->>'mosque',''))='' or btrim(coalesce(next_data->>'pri',''))=''
     or (c1<>'' and c1 !~ '^[0-9]{12}$') or (c2<>'' and c2 !~ '^[0-9]{12}$')
     or (c2<>'' and btrim(coalesce(next_data->>'bak',''))='')
  then raise exception 'راجع الاسم والمسجد والرقم المدني.' using errcode='22023'; end if;
  if c1<>'' and c1=c2
  then raise exception 'لا تستخدم الرقم المدني نفسه للخطيبين.' using errcode='23505'; end if;

  for b in select * from jsonb_array_elements(p_bank) loop
    if jsonb_typeof(b) is distinct from 'object' or jsonb_typeof(b->'iban') is distinct from 'string'
       or nullif(btrim(b->>'iban'),'') is null
    then raise exception 'بيانات الحساب البنكي غير صالحة.' using errcode='22023'; end if;
    cid := coalesce(b->>'cid','');
    if cid='' or (cid<>c1 and cid<>c2) or cid=prev_bank_cid
    then raise exception 'بيانات الحساب البنكي غير صالحة.' using errcode='22023'; end if;
    prev_bank_cid := cid;
    nm := case when cid=c1 then next_data->>'pri' else next_data->>'bak' end;
    bank_rows := bank_rows || jsonb_build_array(jsonb_build_object('cid',cid,'name',nm,'iban',b->>'iban','bank',b->>'bank'));
  end loop;

  perform set_config('jaliyat.kh_civil_link_review','no',true);
  if p_id is null then
    insert into public.khatibs(data,dept) values(next_data,d) returning * into k;
  elsif k.data is distinct from next_data then
    update public.khatibs set data=next_data where id=p_id and dept=d and updated_at=p_rev returning * into k;
    if not found then raise exception 'تغيّر سجل الخطيب. أعد فتحه.' using errcode='40001'; end if;
  end if;
  if jsonb_array_length(bank_rows)>0 then
    if coalesce(public.bank_upsert(bank_rows),0)<>jsonb_array_length(bank_rows) then
      raise exception 'تعذّر ربط البيانات البنكية بالسجل.' using errcode='42501';
    end if;
  end if;

  return jsonb_build_object('id',k.id,'data',k.data,'dept',k.dept,'updated_at',k.updated_at,'updated_by',k.updated_by,
    'link_review',current_setting('jaliyat.kh_civil_link_review',true)='yes');
end
$function$;
