-- v778a: «سجل إنجاز الموظفين» من كل المصادر الفعلية (أمر يوسف 28/12/2026)، لا من المهام وحدها.
-- إجراء واحد = موظف + نوع + معاملة في اليوم: عشر حفظات للنشاط نفسه إجراء واحد. وما كُتب في معاملة قاعدة واحدة أو أكثر من 10 سجلات في الدقيقة «دفعة» واحدة.
-- لا يُحسب ما ينفذه النظام وحده (التصريح التلقائي، المهام المجدولة) ولا مزامنة وثيقة. الموظف يرى سجله وحده، ومدير القسم موظفي قسمه.
-- لا مبالغ ولا آيبان ولا نص تعليق في العناوين. التراجع: 2026-12-28_v778a_down.sql

-- حدثان لم يكن منفذهما محفوظًا: إلغاء التصريح، وتسجيل الحجز أو تغيير حالته
create or replace function private.deed_audit() returns trigger language plpgsql security definer set search_path to 'public', 'pg_catalog' as $$
declare a text; s text; d text;
begin
  if auth.uid() is null then return null; end if;
  begin
    if tg_table_name = 'permits' then
      if not coalesce(old.revoked, false) and coalesce(new.revoked, false) then a := 'REVOKE'; end if;
      s := concat_ws(' · ', new.no, new.data->>'sheikh', nullif(split_part(coalesce(new.data->>'mosque', ''), '،', 1), ''));
    else
      a := case when tg_op = 'INSERT' then 'INSERT' when new.status is distinct from old.status then 'STATUS' end;
      s := concat_ws(' · ', nullif(new.data->>'title', ''), new.day::text, new.status);
    end if;
    if a is not null then insert into public.audit(tbl, row_id, action, summary, dept) values (tg_table_name, new.id::text, a, left(s, 200), coalesce(new.dept, 'com_m')); end if;
  exception when others then null;   -- التوثيق لا يوقف عمل الموظف أبدًا
  end;
  return null;
end $$;
revoke all on function private.deed_audit() from public, anon, authenticated;
drop trigger if exists zz_deed_audit on public.permits;
create trigger zz_deed_audit after update of revoked on public.permits for each row execute function private.deed_audit();
drop trigger if exists zz_deed_audit on public.bookings;
create trigger zz_deed_audit after insert or update of status on public.bookings for each row execute function private.deed_audit();

create or replace function public.staff_deeds(p_from date, p_to date) returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_catalog' as $$
declare me uuid := auth.uid(); adm boolean := coalesce(public.my_role(), '') = 'admin'; sec text := public.cur_dept();
  s timestamptz := p_from::timestamp at time zone 'Asia/Kuwait'; e timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Kuwait';
begin
  if me is null or public.my_role() is null then raise exception 'غير مصرح' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then raise exception 'المدة غير صالحة'; end if;
  return (with
  pp as materialized (select p.id, p.name, p.title, p.role from public.profiles p where p.active and (p.id = me or adm and (public.dept_ok(coalesce(p.dept, 'com_m')) or sec = 'com_m' and p.dept = 'all' and p.role = 'admin'))),
  ev(u, at, kind, ref, tok, title) as (
    select p.issued_by, p.issued_at, 'permit_issue', p.id::text, 'permit:' || p.id, concat_ws(' · ', p.no, p.data->>'sheikh', nullif(split_part(coalesce(p.data->>'mosque', ''), '،', 1), '')) from permits p where not p.data ? 'auto'
    union all select x.decided_by, x.decided_at, 'permit_decide', x.id::text, case when x.permit_id is not null then 'permit:' || x.permit_id when x.reply_id is not null then 'wq:' || x.reply_id end, concat_ws(' · ', x.reply_no, coalesce(x.detail->>'lect', left(x.detail->>'lbl', 60))) from permit_auto x
    union all select l.by_uid, l.at, case when l.status = 'جديد' then 'req_new' else 'req_do' end, l.req_id::text, 'req:' || l.req_id, concat_ws(' · ', 'ط-' || q.no, nullif(coalesce(nullif(q.data->>'comm', ''), q.data->>'org'), ''), l.status) from request_log l left join requests q on q.id = l.req_id
    -- قبل حفظ المنفذ في سجل الحالات: القرار المحفوظ في الطلب نفسه
    union all select (q.data->'decided'->>'by')::uuid, (q.data->'decided'->>'at')::timestamptz, 'req_do', q.id::text, 'req:' || q.id, concat_ws(' · ', 'ط-' || q.no, nullif(coalesce(nullif(q.data->>'comm', ''), q.data->>'org'), ''), q.data->'decided'->>'status') from requests q
      where q.data->'decided'->>'by' ~ '^[0-9a-f]{8}-[0-9a-f-]{27}$' and q.data->'decided'->>'at' ~ '^\d{4}-\d{2}-\d{2}T'
    union all select o.created_by, o.created_at, 'letter', o.id::text, case when o.official_doc is not null then 'wq:' || o.official_doc when o.req_id is not null then 'req:' || o.req_id end, left(o.subj, 120) from watheqa_outbox o
    union all select n.sent_by, n.sent_at, 'wq_tell', n.wq_id, 'wq:' || n.wq_id, concat_ws(' · ', w.no, n.coord, n.comm) from wq_notify n left join watheqa_docs w on w.id = n.wq_id
    union all select k.by_user, k.at, 'wq_done', k.wq_id, 'wq:' || k.wq_id, concat_ws(' · ', w.no, left(w.subj, 90)) from wq_track k left join watheqa_docs w on w.id = k.wq_id where k.state = 'done'
    union all select a.user_id, a.at,
      case when a.tbl = 'acts' then case upper(a.action) when 'INSERT' then 'act_new' when 'DELETE' then 'act_del' else 'act_edit' end when a.tbl = 'refs' then 'ref_' || regexp_replace(a.row_id, '^.*:', '')
           when a.tbl = 'khatibs' then 'kh' when a.tbl = 'sermons' then 'sermon' when a.tbl = 'notes' then 'note' when a.tbl = 'permits' then 'permit_revoke' when a.tbl = 'bookings' then 'booking'
           when a.tbl = 'sermon_recs' then 'rec' when a.tbl in ('portal_accounts', 'portal_pin_requests') then 'pin' when a.tbl = 'portal_signups' then 'acct_tell' when a.tbl = 'khatib_bank' then 'iban' else 'other' end,
      case when a.tbl = 'sermons' then a.row_id || left(a.summary, 16) else a.row_id end,
      case a.tbl when 'acts' then case when upper(a.action) <> 'DELETE' then 'act:' || a.row_id end when 'khatibs' then 'kh:' || a.row_id when 'notes' then 'note:' || a.row_id when 'permits' then 'permit:' || a.row_id when 'bookings' then 'bk:' || a.row_id
                 when 'refs' then regexp_replace(a.row_id, '^.*:', '') when 'sermons' then 'rewards' end,
      case when a.tbl = 'refs' then null when a.tbl = 'khatib_bank' then 'حساب بنكي لخطيب' when a.tbl in ('portal_accounts', 'portal_pin_requests', 'portal_signups') then regexp_replace(a.summary, '^[^·]*·\s*', '') else left(a.summary, 140) end
      from audit a where a.at >= s and a.at < e and a.user_id is not null and a.row_id is distinct from 'bulk' and not (a.tbl = 'notes' and a.row_id like 'sys:%') and a.tbl <> 'dept_items'
    union all select t.assignee, t.done_at, 'task_done', t.id::text, 'task:' || t.id, 'م-' || t.no || ' · ' || left(t.title, 120) from tasks t where t.status = 'منجزة'
    union all select t.assigner, t.created_at, 'task_give', t.id::text, 'task:' || t.id, 'م-' || t.no || ' · ' || left(t.title, 120) from tasks t where t.assigner is distinct from t.assignee and t.status is distinct from 'منجزة' or t.assigner is distinct from t.assignee and t.done_at > t.created_at + interval '1 minute'
    union all select q.to_id, q.answered_at, 'question', q.id::text, 'q:' || q.id, 'سؤال رقم ' || q.no from questions q
    union all select g.decided_by, g.decided_at, 'acct', g.id::text, 'portal', concat_ws(' · ', g.name, coalesce(nullif(g.comm, ''), g.comm_new)) from portal_signups g
    union all select a.added_by, a.created_at, 'acct', 'a' || a.id, 'portal', concat_ws(' · ', a.name, a.comm) from portal_accounts a where not exists (select 1 from portal_signups g where g.decided_by = a.added_by and g.decided_at = a.created_at)
    union all select r.decided_by, r.decided_at, 'acct', 's' || r.id, 'users', concat_ws(' · ', 'حساب موظف', r.name) from account_requests r
    union all select r.decided_by, r.decided_at, 'profile', r.id::text, 'portal', concat_ws(' · ', r.old_data->>'name', r.comm) from portal_profile_requests r
    union all select r.reviewed_by, r.reviewed_at, 'rec', r.id::text, 'sermrec', concat_ws(' · ', r.khatib, r.mosque, r.fri::text) from sermon_recs r
    union all select r.asked_by, r.created_at, 'rec', 'q' || r.id, 'sermrec', concat_ws(' · ', 'طلب تسجيل', r.label) from rec_requests r
    union all select r.approved_by, r.approved_at, 'reward', 'a' || r.id, 'rewards', 'اعتماد كشف شهر ' || r.month from reward_approvals r
    union all select r.by_user, r.at, 'reward', 'r' || r.id, 'rewards', 'إعادة كشف شهر ' || r.month from reward_sheet_returns r
    union all select r.resolved_by, r.resolved_at, 'reward', 'd' || r.id, 'rewards', 'معالجة ملاحظات كشف شهر ' || r.month from reward_sheet_returns r
    union all select r.reviewed_by, r.reviewed_at, 'reward', 'm' || r.month || r.dept, 'rewards', 'مراجعة كشف شهر ' || r.month from reward_month_review r
    union all select r.adjusted_by, r.adjusted_at, 'reward', 'j' || r.id, 'rewards', 'تعديل موثق في كشف شهر ' || r.month from reward_adjustments r
    union all select r.by_user, r.at, 'reward', 'f' || r.month || r.dept, 'rewards', 'حسم مراجعة شهر ' || r.month from finance_month_review r
    union all select c.requested_by, c.requested_at, 'reward', 'c' || c.id, 'rewards', 'طلب تصحيح خطبة' from sermon_corrections c
    union all select c.decided_by, c.decided_at, 'reward', 'cd' || c.id, 'rewards', 'قرار تصحيح خطبة' from sermon_corrections c
    union all select l.by, l.at, 'iban', l.id::text, 'iban', 'مراجعة آيبان: ' || l.status from iban_review_log l
    union all select b.updated_by, b.updated_at, 'iban', 'b' || b.cid, 'iban', 'حساب بنكي: ' || coalesce(b.name, 'خطيب') from khatib_bank b
    union all select w.created_by, w.created_at, 'sub', 'w' || w.id, 'swaps', concat_ws(' · ', 'بديل', w.sub_name, 'جمعة ' || w.fri) from khatib_swaps w
    union all select t.created_by, t.created_at, 'sub', 't' || t.id, 'fsched', concat_ws(' · ', 'خطيب مؤقت', t.name) from khatib_temp t
    union all select t.created_by, t.created_at, 'sub', 'r' || t.id, 'fsched', concat_ws(' · ', 'خطيب احتياط', t.name, t.comm) from khatib_reserve t
    union all select r.sent_by, r.sent_at, 'remind', r.doc_no || coalesce(r.kind, ''), 'doc:' || r.doc_no, concat_ws(' · ', r.doc_no, r.coord) from renew_reminders r
    union all select w.sent_by, w.sent_at, 'remind', w.id::text, null, concat_ws(' · ', w.name, w.comm) from wa_sends w
    union all select d.issued_by, d.issued_at, 'circ', d.id::text, 'circ:' || d.id, left(d.title, 120) from decisions d where not coalesce(d.cancelled, false)
    union all select c.by, c.at, 'circ', 'd' || c.id, null, 'مسودة: ' || left(c.title, 110) from circ_drafts c
    union all select r.author, r.created_at, 'circ', 'r' || r.id, null, 'توصية: ' || left(r.title, 110) from recommendations r
    union all select v.by_uid, v.at, 'booking', v.booking_id::text, 'bk:' || v.booking_id, concat_ws(' · ', nullif(b.data->>'title', ''), b.day::text, 'إغلاق مراجعة') from booking_reviews v left join bookings b on b.id = v.booking_id
    union all select c.by, c.at, 'close', c.id::text, 'tx:' || c.ref, concat_ws(' · ', 'إغلاق إداري', regexp_replace(c.ref, '^[a-z]+:', '')) from tx_admin_close c
    union all select f.updated_by, f.updated_at, 'topic', f.fri::text || f.dept, 'fsched', 'موضوع جمعة ' || f.fri from friday_topics f
    union all select t.created_by, t.created_at, 'attend', t.id::text, 'act:' || t.act_id, 'حضور يوم ' || t.day from attendance t
    union all select v.user_id, v.at, 'attend', v.id::text, 'act:' || v.act_id, 'زيارة ميدانية' from visits v
    union all select i.created_by, i.created_at, 'other', i.id::text, 'dept', left(concat_ws(' · ', i.kind, i.title), 130) from dept_items i),
  k as materialized (select v.*, (v.at at time zone 'Asia/Kuwait')::date d from ev v join pp on pp.id = v.u where v.at >= s and v.at < e),
  -- نشاط أُضيف اليوم ثم عُدّل: إضافة واحدة
  k1 as (select * from k where not (k.kind = 'act_edit' and exists (select 1 from k n where n.kind = 'act_new' and n.u = k.u and n.d = k.d and n.ref = k.ref))),
  k2 as (select k1.*, count(*) over (partition by u, kind, at) ct, count(*) over (partition by u, kind, date_trunc('minute', at)) cm from k1),
  k3 as (select k2.*, case when cm > 10 then 'm' || date_trunc('minute', at)::text when ct > 1 then 't' || at::text else ref end g, cm > 10 or ct > 1 as bulk from k2),
  dd as (select u, kind, d, g, bool_or(bulk) blk, count(distinct ref) c, min(at) a, max(at) b, (array_agg(tok order by at desc))[1] tok, (array_agg(title order by at desc))[1] title from k3 group by u, kind, d, g)
  select jsonb_build_object('since', (select min(x.at)::date from audit x), 'adm', adm,
    'people', (select coalesce(jsonb_agg(jsonb_build_object('id', pp.id, 'name', pp.name, 'title', pp.title, 'role', pp.role, 'last', case when adm then public.staff_last_sign_in(pp.id) end) order by pp.name), '[]') from pp),
    'rows', (select coalesce(jsonb_agg(jsonb_build_array(dd.u, dd.kind, dd.a, dd.b, case when dd.blk and dd.c > 1 then null else dd.tok end, coalesce(dd.title, ''), case when dd.blk then dd.c else 1 end) order by dd.b desc), '[]') from dd)));
end $$;
revoke all on function public.staff_deeds(date, date) from public, anon;
grant execute on function public.staff_deeds(date, date) to authenticated;
