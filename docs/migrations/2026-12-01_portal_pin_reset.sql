-- JL-PIN (طلب يوسف 2026-12-01): طريقة سهلة لإعادة الرقم السري المنسي في بوابة إنجاز بدل رمز التفعيل 72 ساعة.
-- 1) staff_portal_set_pin(p_id, p_pin): الموظف (كل موظفي القسم، بفحص staff_portal_inbox نفسه) يكتب رقمًا سريًا جديدًا للحساب.
--    القواعد كما في portal_me_pin: أرقام فقط بعد pa_digits، من 4 إلى 8. يُحفظ crypt(pin, gen_salt('bf')) لكل حسابات الرقم المدني
--    نفسه (كما يفعل portal_me_pin)، ويُصفّر fails ويُلغى رمز التفعيل، وتُنهى الجلسات القائمة، ويُغلق طلب «نسيت الرقم السري» المعلّق،
--    ويُسجَّل في audit بلا الرقم. لا يُعاد الرقم ولا يُسجَّل في أي مكان.
-- 2) portal_pin_forgot(p_civil, p_phone): «نسيت الرقم السري؟» في شاشة الدخول. الرقم المدني + آخر 8 أرقام من الهاتف المسجّل
--    (كما في portal_activate). الرد محايد دائمًا لا يكشف وجود الحساب. الحد: كل محاولة غير مطابقة تُسجَّل في portal_login_log
--    (5 لكل رقم مدني في 15 دقيقة، و40 عامة في 10 دقائق كما في portal_activate)، وطلب معلّق واحد لكل شخص، و3 طلبات يوميًا.
-- 3) staff_portal_inbox(): نوع جديد k='pin' في صندوق «طلبات البوابة»، وإشعار للفريق portal_pin.
-- إضافية: جدول جديد ودالتان، ولا تغيير لأي سجل قائم. التراجع: 2026-12-01_portal_pin_reset.down.sql

begin;

create table if not exists public.portal_pin_requests (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.portal_accounts(id) on delete cascade,
  comm text,
  status text not null default 'pending' check (status in ('pending', 'done')),
  decided_by uuid, decided_at timestamptz,
  created_at timestamptz not null default now());
create index if not exists portal_pin_requests_pending on public.portal_pin_requests (account_id) where status = 'pending';
alter table public.portal_pin_requests enable row level security;
revoke all on table public.portal_pin_requests from public, anon, authenticated;

create or replace function public.portal_pin_forgot(p_civil text, p_phone text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare c text := pa_digits(p_civil); ph text := right(pa_digits(p_phone), 8); a portal_accounts; pid uuid;
        neutral jsonb := jsonb_build_object('ok', true, 'msg', 'إن كانت البيانات مطابقة لحساب مسجّل فقد وصل طلبكم إلى القسم، ويتواصل معكم لتعيين رقم سري جديد');
begin
  if length(c) <> 12 then return jsonb_build_object('ok', false, 'msg', 'الرقم المدني يتكوّن من 12 رقماً'); end if;
  if length(ph) < 8 then return jsonb_build_object('ok', false, 'msg', 'اكتبوا رقم الهاتف كاملاً'); end if;
  if (select count(*) from portal_login_log where not ok and at > now() - interval '10 minutes') > 40 then
    return jsonb_build_object('ok', false, 'msg', 'محاولات كثيرة، حاولوا بعد قليل'); end if;
  if (select count(*) from portal_login_log where civil = c and not ok and at > now() - interval '15 minutes') >= 5 then
    return jsonb_build_object('ok', false, 'msg', 'محاولات كثيرة، حاولوا بعد قليل'); end if;
  select * into a from portal_accounts where civil = c and active and right(pa_digits(phone), 8) = ph
    order by (role = 'شيخ'), created_at limit 1;
  if not found then insert into portal_login_log(ok, civil) values (false, c); return neutral; end if;
  -- طلب معلّق واحد للشخص، وحد 3 طلبات في اليوم
  if exists (select 1 from portal_pin_requests r join portal_accounts x on x.id = r.account_id where x.civil = c and r.status = 'pending')
     or (select count(*) from portal_pin_requests r join portal_accounts x on x.id = r.account_id where x.civil = c and r.created_at > now() - interval '1 day') >= 3 then
    return neutral; end if;
  insert into portal_pin_requests(account_id, comm) values (a.id, a.comm) returning id into pid;
  perform notify_team('portal_pin', 'طلب رقم سري جديد من بوابة إنجاز', coalesce(a.comm, '') || ' · ' || coalesce(a.name, ''), '#portal', null);
  return neutral;
end $f$;
revoke all on function public.portal_pin_forgot(text, text) from public;
grant execute on function public.portal_pin_forgot(text, text) to anon, authenticated;

create or replace function public.staff_portal_set_pin(p_id uuid, p_pin text) returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare a portal_accounts; n text := pa_digits(p_pin); ids uuid[];
begin
  if my_role() is null or not dept_ok('com_m') then raise exception 'غير مصرح'; end if;
  if length(n) < 4 or length(n) > 8 then return jsonb_build_object('ok', false, 'msg', 'الرمز من 4 إلى 8 أرقام'); end if;
  select * into a from portal_accounts where id = p_id and active;
  if not found then return jsonb_build_object('ok', false, 'msg', 'الحساب غير موجود أو موقوف'); end if;
  select array_agg(id) into ids from portal_accounts where civil = a.civil;
  update portal_accounts set pin_hash = crypt(n, gen_salt('bf')), fails = 0, last_fail = null, act_code_hash = null, act_code_expires = null where id = any(ids);
  update portal_sessions set expires = now() where account_id = any(ids) and expires > now();
  update portal_pin_requests set status = 'done', decided_by = auth.uid(), decided_at = now() where account_id = any(ids) and status = 'pending';
  insert into audit(tbl, row_id, action, summary, dept) values ('portal_accounts', a.id::text, 'PIN', 'تعيين رقم سري جديد من الموظف · ' || coalesce(a.comm, ''), 'com_m');
  return jsonb_build_object('ok', true);
end $f$;
revoke all on function public.staff_portal_set_pin(uuid, text) from public, anon;
grant execute on function public.staff_portal_set_pin(uuid, text) to authenticated;

-- صندوق طلبات البوابة: يضاف نوع «نسيت الرقم السري» (آخر 30 يومًا)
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
    union all
    select jsonb_build_object('k', 'pin', 'id', r.id, 'aid', r.account_id, 'comm', a.comm, 'who', a.name, 'pk', coalesce(md5(nullif(a.civil, '')), 'id:' || a.id), 'at', r.created_at,
      'sum', jsonb_build_object('role', a.role, 'ready', a.pin_hash is not null))
      from portal_pin_requests r join portal_accounts a on a.id = r.account_id where r.status = 'pending' and r.created_at > now() - interval '30 days'
  ) t);
end $f$;
revoke all on function public.staff_portal_inbox() from public, anon, authenticated;
grant execute on function public.staff_portal_inbox() to authenticated;

commit;
