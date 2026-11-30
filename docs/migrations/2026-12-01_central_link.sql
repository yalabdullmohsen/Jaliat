-- JL-LINK (طلب يوسف 2026-12-01 «خل الربط مركزي وذكي في بوابة انجاز وانجاز للموظفين»). الخريطة في docs/CENTRAL-LINK.md
-- 1) مصدر واحد لبيانات الشخص: حساب البوابة (portal_accounts) هو المرجع للاسم والهاتف والرقم المدني، والمحفّز pa_person_sync
--    ينشر أي تغيير فيه داخل قاعدة البيانات إلى: حسابات الشخص الأخرى (الرقم المدني نفسه في جاليات أخرى)، وكشف الخطباء khatibs
--    (pid/pri/pph أو bid/bak/bph)، وسجل الآيبان khatib_bank (cid/name)، وقائمة المنسقين refs.coords (الجالية نفسها والهاتف القديم).
--    فيصل التحديث المعتمد (staff_profile_decide) واعتماد طلب الحساب (staff_portal_decide) إلى كل السجلات المرتبطة دون نسخ في الواجهة.
--    الآيبان مرجعه khatib_bank وحده. staff_profile_decide تُبسَّط: تحدّث الحساب والآيبان فقط، والباقي على المحفّز (الصلاحية كما في JL-PROFILE-ALL).
-- 2) إشعار القسم بتقرير خطبة جديد من البوابة (كان التقرير الوحيد بلا إشعار).
-- 3) staff_portal_inbox(): صندوق واحد لكل طلبات البوابة المعلّقة (حساب، تحديث بيانات، طلب، تجديد، تقرير خطبة، تقرير شهري).
-- 4) portal_me_requests(p_s): «طلباتي» لصاحب الحساب بكل أنواع طلباته وحالاتها (الطلبات العامة تبقى من portal_me).
-- إضافية وآمنة: لا حذف لبيانات ولا أعمدة، ولا تغيير لأي سجل قائم عند التطبيق (المحفّز يعمل على التحديثات القادمة فقط).
-- التراجع: 2026-12-01_central_link.down.sql

begin;

-- ===== 1) مزامنة بيانات الشخص من حساب البوابة =====
create or replace function public.pa_person_sync() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare nm boolean; ph boolean; cv boolean; L jsonb; o8 text; cms text[];
begin
  if tg_op = 'INSERT' then
    -- حساب جديد معتمد: يكمل هاتف الخطيب الناقص فقط، ولا يغيّر قيمة مكتوبة
    if coalesce(new.civil, '') <> '' and coalesce(new.phone, '') <> '' then
      update khatibs set data = data || jsonb_build_object('pph', new.phone) where data->>'pid' = new.civil and coalesce(data->>'pph', '') = '';
      update khatibs set data = data || jsonb_build_object('bph', new.phone) where data->>'bid' = new.civil and coalesce(data->>'bph', '') = '';
    end if;
    return null;
  end if;
  nm := new.name is distinct from old.name; ph := new.phone is distinct from old.phone; cv := new.civil is distinct from old.civil;
  -- العمق > 1 = تحديث صادر من هذا المحفّز نفسه لحساب آخر للشخص؛ لا يُعاد النشر
  if pg_trigger_depth() > 1 or not (nm or ph or cv) or coalesce(old.civil, '') = '' then return null; end if;
  update portal_accounts set name = case when nm then new.name else name end, phone = case when ph then new.phone else phone end, civil = new.civil
    where civil = old.civil and id <> new.id;
  update khatibs set data = data || jsonb_strip_nulls(jsonb_build_object('pid', new.civil, 'pri', case when nm then new.name end, 'pph', case when ph then new.phone end)) where data->>'pid' = old.civil;
  update khatibs set data = data || jsonb_strip_nulls(jsonb_build_object('bid', new.civil, 'bak', case when nm then new.name end, 'bph', case when ph then new.phone end)) where data->>'bid' = old.civil;
  if cv or nm then
    if cv and exists (select 1 from khatib_bank where cid = new.civil) and exists (select 1 from khatib_bank where cid = old.civil) then
      raise exception 'الرقم المدني الجديد له سجل آيبان آخر، راجع سجل الآيبان'; end if;
    update khatib_bank set cid = new.civil, name = case when nm then new.name else name end, updated_at = now(), updated_by = auth.uid() where cid = old.civil;
  end if;
  if nm or ph then
    o8 := right(pa_digits(old.phone), 8);
    select coalesce(array_agg(distinct comm), '{}') into cms from portal_accounts where civil = new.civil;
    select data->'list' into L from refs where id = 'coords';
    if L is not null and o8 <> '' and exists (select 1 from jsonb_array_elements(L) x where x->>'comm' = any(cms) and right(pa_digits(x->>'phone'), 8) = o8) then
      select jsonb_agg(case when x->>'comm' = any(cms) and right(pa_digits(x->>'phone'), 8) = o8
        then x || jsonb_strip_nulls(jsonb_build_object('name', case when nm then new.name end, 'phone', case when ph then new.phone end)) else x end order by i)
        into L from jsonb_array_elements(L) with ordinality t(x, i);
      update refs set data = jsonb_set(data, '{list}', L) where id = 'coords';
    end if;
  end if;
  return null;
end $f$;
revoke all on function public.pa_person_sync() from public, anon, authenticated;
drop trigger if exists pa_person_sync on public.portal_accounts;
create trigger pa_person_sync after insert or update of name, phone, civil on public.portal_accounts for each row execute function public.pa_person_sync();

-- الاعتماد: يحدّث الحساب نفسه (فينشر المحفّز إلى بقية السجلات) والآيبان في مرجعه khatib_bank. الفحوص كما كانت.
create or replace function public.staff_profile_decide(p_id uuid, p_ok boolean, p_reason text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare q portal_profile_requests; a portal_accounts; n jsonb; m text; c0 text; c1 text; kh boolean;
begin
  if my_role() is null or not dept_ok('com_m') then raise exception 'غير مصرح'; end if;
  select * into q from portal_profile_requests where id = p_id and status = 'pending' for update;
  if not found then raise exception 'الطلب غير موجود أو تمت معالجته'; end if;
  if not p_ok then
    if coalesce(trim(p_reason), '') = '' then raise exception 'اكتب سبب الرفض'; end if;
    update portal_profile_requests set status = 'rejected', reason = left(trim(p_reason), 300), decided_by = auth.uid(), decided_at = now() where id = p_id;
    return jsonb_build_object('ok', true);
  end if;
  select * into a from portal_accounts where id = q.account_id;
  if not found or not a.active or a.role <> 'شيخ' then raise exception 'الحساب غير مفعّل'; end if;
  n := q.new_data; c0 := a.civil; c1 := coalesce(n->>'civil', c0); kh := pa_is_khatib(c0);
  m := pa_profile_check(n, kh); if m is not null then raise exception '%', m; end if;
  if c1 <> c0 then
    if exists (select 1 from portal_accounts x where x.civil = c1 and x.comm in (select y.comm from portal_accounts y where y.civil = c0)) then raise exception 'الرقم المدني الجديد مسجّل لحساب آخر في الجالية نفسها'; end if;
    if kh and exists (select 1 from khatib_bank where cid = c1) then raise exception 'الرقم المدني الجديد له سجل آيبان آخر، راجع سجل الآيبان'; end if;
  end if;
  update portal_accounts set name = coalesce(n->>'name', name), phone = coalesce(n->>'phone', phone), civil = c1 where id = a.id;
  if kh and n ? 'iban' then
    insert into khatib_bank(cid, name, iban, bank, updated_at, updated_by, issue)
    values (c1, coalesce(n->>'name', a.name), n->>'iban', case substr(n->>'iban', 5, 4) when 'KFHO' then 'بيت التمويل الكويتي' when 'COMB' then 'البنك التجاري' when 'NBOK' then 'بنك الكويت الوطني' when 'GULB' then 'بنك الخليج' when 'KWIB' then 'بنك الكويت الدولي' when 'BRGN' then 'بنك برقان' when 'BBYN' then 'بنك بوبيان' when 'WRBA' then 'بنك وربة' when 'ABKK' then 'البنك الأهلي' end, now(), auth.uid(), null)
    on conflict (cid) do update set iban = excluded.iban, bank = coalesce(excluded.bank, khatib_bank.bank), issue = null, updated_at = now(), updated_by = auth.uid();
  end if;
  update portal_profile_requests set status = 'approved', decided_by = auth.uid(), decided_at = now() where id = p_id;
  return jsonb_build_object('ok', true, 'phone', coalesce(n->>'phone', a.phone), 'name', coalesce(n->>'name', a.name));
end $f$;
revoke all on function public.staff_profile_decide(uuid, boolean, text) from public, anon;
grant execute on function public.staff_profile_decide(uuid, boolean, text) to authenticated;

-- ===== 2) إشعار القسم بتقرير خطبة جديد =====
create or replace function public.sr_notify() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  perform notify_team('sermon_report', 'تقرير ' || coalesce(new.kind, 'خطبة') || ' جديد من بوابة إنجاز', coalesce(new.comm, '') || ' · ' || coalesce(new.khatib, '') || ' · ' || coalesce(new.mosque, ''), '#portal', null);
  return null;
end $f$;
revoke all on function public.sr_notify() from public, anon, authenticated;
drop trigger if exists sr_notify on public.sermon_reports;
create trigger sr_notify after insert on public.sermon_reports for each row execute function public.sr_notify();

-- طلب التجديد «نستمر» يُعدّ منجزًا متى وُجد له طلب (غير مرفوض) في requests، بالشرط نفسه في الواجهة (rnReq في add67.js)
create or replace function public.pa_renew_req(p_doc text) returns bigint language sql stable security definer set search_path to 'public' as $f$
  select r.no from requests r where r.status <> 'مرفوض' and (r.data->>'renew_of' = p_doc or (r.data->>'kind' = 'تجديد' and coalesce(r.data->>'subj', '') like '%' || p_doc || '%'))
  order by r.created_at desc limit 1 $f$;
revoke all on function public.pa_renew_req(text) from public, anon, authenticated;

-- ===== 3) صندوق طلبات البوابة للموظف =====
-- pk مفتاح الشخص للكشف عن التكرار والتعارض: بصمة الرقم المدني (لا الرقم نفسه)، أو الجالية للطلبات العامة
create or replace function public.staff_portal_inbox() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare td date := (now() at time zone 'Asia/Kuwait')::date;
begin
  if my_role() is null or not dept_ok('com_m') then raise exception 'غير مصرح'; end if;
  return (select coalesce(jsonb_agg(x order by x->>'at'), '[]') from (
    select jsonb_build_object('k', 'signup', 'id', g.id, 'comm', coalesce(g.comm, g.comm_new), 'who', g.name, 'pk', coalesce(md5(nullif(g.civil, '')), 'id:' || g.id), 'at', g.created_at,
      'sum', jsonb_build_object('kind', coalesce(g.kind, 'new'), 'new_comm', g.comm is null, 'lang', g.lang)) x
      from portal_signups g where g.status = 'pending'
    union all
    select jsonb_build_object('k', 'profile', 'id', q.id, 'comm', q.comm, 'who', a.name, 'pk', coalesce(md5(nullif(a.civil, '')), 'id:' || a.id), 'at', q.created_at,
      'sum', jsonb_build_object('khatib', q.khatib, 'ch', (select coalesce(jsonb_agg(jsonb_build_object('f', k,
        'from', case when k in ('civil', 'iban') then pa_mask(q.old_data->>k) else q.old_data->>k end,
        'to', case when k in ('civil', 'iban') then pa_mask(q.new_data->>k) else q.new_data->>k end)), '[]') from jsonb_object_keys(q.new_data) k)))
      from portal_profile_requests q join portal_accounts a on a.id = q.account_id where q.status = 'pending'
    union all
    select jsonb_build_object('k', 'request', 'id', r.id, 'no', r.no, 'comm', r.data->>'comm', 'who', coalesce(r.data->'by'->>'name', r.data->>'coord'),
      'pk', coalesce((select md5(pa.civil) from portal_accounts pa where pa.id::text = r.data->'by'->>'id'), 'c:' || coalesce(r.data->>'comm', '')), 'at', r.created_at,
      'sum', jsonb_build_object('kind', r.data->>'kind', 'subj', r.data->>'subj', 'status', r.status, 'renew_of', nullif(r.data->>'renew_of', '')))
      from requests r where r.data->>'src' = 'portal' and r.status not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى')
    union all
    select jsonb_build_object('k', 'renew', 'id', ra.doc_no, 'comm', ra.comm, 'who', null, 'pk', 'c:' || coalesce(ra.comm, ''), 'at', ra.at, 'due', d->>'end',
      'sum', jsonb_build_object('doc', ra.doc_no, 'end', d->>'end'))
      from renew_answers ra join lateral (select x d from refs rf, jsonb_array_elements(rf.data->'list') x where rf.id = 'docs' and x->>'no' = ra.doc_no limit 1) dd on true
      where ra.answer = 'نعم' and coalesce(d->>'end', '9999') >= to_char(td - 30, 'YYYY-MM-DD') and pa_renew_req(ra.doc_no) is null
    union all
    select jsonb_build_object('k', 'sreport', 'id', s.id, 'comm', s.comm, 'who', s.coord, 'pk', 'c:' || coalesce(s.comm, ''), 'at', s.created_at,
      'sum', jsonb_build_object('kind', s.kind, 'khatib', s.khatib, 'mosque', s.mosque, 'day', s.day, 'title', s.title))
      from sermon_reports s where s.status = 'جديد'
    union all
    select jsonb_build_object('k', 'creport', 'id', c.id, 'comm', c.comm, 'who', c.coord, 'pk', 'c:' || coalesce(c.comm, ''), 'at', c.created_at,
      'sum', jsonb_build_object('period', c.period))
      from coord_reports c where c.seen_at is null and c.created_at > now() - interval '120 days'
  ) t);
end $f$;
revoke all on function public.staff_portal_inbox() from public, anon, authenticated;
grant execute on function public.staff_portal_inbox() to authenticated;

-- ===== 4) «طلباتي» في البوابة: كل الأنواع غير الطلبات العامة، آخر 180 يومًا، بحالة موحّدة st: w قيد المراجعة، ok تم، no مرفوض، note ملاحظة من القسم، mu ملغى =====
create or replace function public.portal_me_requests(p_s text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a portal_accounts := pa_acc(p_s, true); co boolean;
begin
  co := a.role in ('منسق', 'نائب');
  return jsonb_build_object('ok', true, 'items', (select coalesce(jsonb_agg(x order by x->>'at' desc), '[]') from (
    select jsonb_build_object('k', 'profile', 'id', q.id, 'at', q.created_at, 'done_at', q.decided_at, 'reason', q.reason,
      'st', case q.status when 'pending' then 'w' when 'approved' then 'ok' when 'rejected' then 'no' else 'mu' end,
      'fields', (select coalesce(jsonb_agg(k), '[]') from jsonb_object_keys(q.new_data) k)) x
      from portal_profile_requests q where q.account_id = a.id and q.created_at > now() - interval '180 days'
    union all
    select jsonb_build_object('k', 'renew', 'id', ra.doc_no, 'at', ra.at, 'answer', ra.answer, 'no', pa_renew_req(ra.doc_no),
      'st', case when ra.answer <> 'نعم' then 'ok' when pa_renew_req(ra.doc_no) is not null then 'ok' else 'w' end)
      from renew_answers ra where co and ra.comm = a.comm and ra.at > now() - interval '180 days'
    union all
    select jsonb_build_object('k', 'sreport', 'id', s.id, 'at', s.created_at, 'kind', s.kind, 'title', s.title, 'day', s.day, 'mosque', s.mosque,
      'st', case s.status when 'جديد' then 'w' when 'ملاحظة' then 'note' else 'ok' end, 'reason', case when s.status = 'ملاحظة' then s.review->>'note' end)
      from sermon_reports s where s.comm = a.comm and (co or s.account_id = a.id) and s.created_at > now() - interval '180 days'
    union all
    select jsonb_build_object('k', 'creport', 'id', c.id, 'at', c.created_at, 'period', c.period, 'st', case when c.seen_at is null then 'w' else 'ok' end)
      from coord_reports c where co and c.comm = a.comm and c.created_at > now() - interval '180 days'
  ) t));
end $f$;
revoke all on function public.portal_me_requests(text) from public;
grant execute on function public.portal_me_requests(text) to anon, authenticated;

commit;
