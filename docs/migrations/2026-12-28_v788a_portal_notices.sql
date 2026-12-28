-- v788a (أمر يوسف 28/12/2026): قائمة إشعارات في البوابة، والضغط على إشعار الجوال يفتح الإشعار نفسه.
-- المنسق ونائبه: ما يخص جاليتهما. الخطيب: ما يخص خطبة الجمعة وحده، والملاحظة أو التكليف لصاحبه باسمه. ومن لم يفعّل إشعارات الجوال يجدها كلها في القائمة.
create table if not exists private.portal_notices (
  id uuid primary key default gen_random_uuid(), dept text not null, comm text, title text not null, body text not null default '', link text not null default '',
  serm boolean not null default false, who text not null default '', ref uuid, old boolean not null default false, at timestamptz not null default now());
create index if not exists portal_notices_comm on private.portal_notices(dept, comm, at desc);
create table if not exists private.portal_notice_reads (account_id uuid not null references public.portal_accounts(id) on delete cascade,
  notice_id uuid not null references private.portal_notices(id) on delete cascade, at timestamptz not null default now(), primary key (account_id, notice_id));
alter table private.portal_notices enable row level security; alter table private.portal_notice_reads enable row level security;
revoke all on private.portal_notices, private.portal_notice_reads from public, anon, authenticated;

-- من يرى الإشعار: مصدر واحد للقائمة ولإرسال الجوال
create or replace function private.portal_notice_for(n private.portal_notices, a public.portal_accounts) returns boolean
language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select a.active and n.dept = a.dept and (n.comm is null or n.comm = a.comm) and (a.role in ('منسق', 'نائب')
    or (a.role = 'شيخ' and n.serm and (n.who = '' or public.norm_ar(n.who) = public.norm_ar(a.name)) and public.pa_is_khatib(a.civil))) $f$;
revoke all on function private.portal_notice_for(private.portal_notices, public.portal_accounts) from public, anon, authenticated;

create or replace function private.portal_notice_add(p_comm text, p_title text, p_body text, p_link text default null) returns uuid
language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare d text; i uuid; l text := p_link; s boolean := p_title in ('موضوع خطبة الجمعة', 'تسجيل خطبة الجمعة', 'ملاحظة القسم على خطبة الجمعة', 'اطّلع القسم على خطبة الجمعة', 'تغيّر خطيب الجمعة'); w text := '';
begin
  select a.dept into d from public.portal_accounts a where a.comm = p_comm and a.active and a.role in ('منسق', 'نائب', 'شيخ') order by a.role <> 'منسق' limit 1;
  if d is null then return null; end if;
  if s and p_title like '%على خطبة الجمعة' then w := coalesce(nullif(btrim(split_part(p_body, ' · ', 1)), ''), '-');
  elsif p_title = 'تغيّر خطيب الجمعة' then w := coalesce(nullif(btrim(substring(p_body from ': الخطيب (.+)\.$')), ''), '-'); end if;
  if l is null then l := case when p_body ~ 'ط-\d+' then 'request/' || substring(p_body from 'ط-(\d+)') when p_title ~ 'موافقتك|تجديد' and p_body ~ '\d{4}-\d{4}' then 'renew/' || substring(p_body from '\d{4}-\d{4}(?:-\d{1,3})?')
      when p_title ~ 'تصريح' then 'permits' else '' end; end if;
  select n.id into i from private.portal_notices n where n.comm = p_comm and n.title = p_title and n.body = p_body and n.at > now() - interval '10 minutes' limit 1;
  if i is null then insert into private.portal_notices(dept, comm, title, body, link, serm, who) values (d, p_comm, left(p_title, 200), left(coalesce(p_body, ''), 1000), l, s, w) returning id into i; end if;
  return i;
exception when others then raise warning 'portal_notice_add: %', sqlstate; return null; -- الإشعار لا يوقف المعاملة نفسها
end $f$;
revoke all on function private.portal_notice_add(text, text, text, text) from public, anon, authenticated;

-- الإرسال إلى الجوال: للمعنيين بالإشعار وحدهم، ورابطه الإشعار نفسه
create or replace function private.portal_notice_push(p_id uuid) returns void
language plpgsql security definer set search_path to 'pg_catalog', 'public', 'net' as $f$
declare n private.portal_notices; ids jsonb;
begin
  select * into n from private.portal_notices where id = p_id; if n.id is null then return; end if;
  select jsonb_agg(distinct a.id) into ids from public.portal_accounts a join public.portal_push p on p.account_id = a.id where a.active and a.dept = n.dept and private.portal_notice_for(n, a);
  if ids is null then return; end if;
  perform net.http_post(url := private.edge_fn_url('portal-push'), body := jsonb_build_object('comm', n.comm, 'title', n.title, 'body', n.body, 'link', 'portal.html#n/' || n.id, 'accounts', ids),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook', (select v from public.app_secrets where k = 'hook')), timeout_milliseconds := 20000);
exception when others then raise warning 'portal_notice_push: %', sqlstate; -- تعذّر الإرسال لا يوقف إصدار التصريح
end $f$;
revoke all on function private.portal_notice_push(uuid) from public, anon, authenticated;

create or replace function public.portal_notify(p_comm text, p_title text, p_body text) returns void
language plpgsql security definer set search_path to 'public', 'net' as $f$
begin perform private.portal_notice_push(private.portal_notice_add(p_comm, p_title, p_body)); end $f$;

create or replace function private.portal_permit_push(p_comm text, p_title text, p_body text, p_link text) returns void
language plpgsql security definer set search_path to 'public', 'net' as $f$
declare c text;
begin
  for c in select distinct a.comm from portal_accounts a where a.active and a.role in ('منسق', 'نائب') and (a.comm = p_comm or nullif(pa_family(a.comm), '') = p_comm) loop
    perform private.portal_notice_push(private.portal_notice_add(c, p_title, p_body, p_link)); end loop; end $f$;
revoke all on function private.portal_permit_push(text, text, text, text) from public, anon, authenticated;
create or replace function private.portal_permit_push(p_comm text, p_title text, p_body text) returns void
language plpgsql security definer set search_path to 'public', 'net' as $f$ begin perform private.portal_permit_push(p_comm, p_title, p_body, 'permits'); end $f$;

do $do$ declare d text; r record; begin
  for r in select * from (values
    ('public.permits_portal_push_trg()', $a$private.permit_push_body(new.data->>'mosque', new.data->>'sheikh', new.until)); end if;$a$, $b$private.permit_push_body(new.data->>'mosque', new.data->>'sheikh', new.until), 'permit/' || new.id); end if;$b$),
    ('public.jln_portal_topic_push()', $a$from portal_accounts a join portal_push p on p.account_id = a.id where a.active loop$a$, $b$from portal_accounts a where a.active and a.comm is not null loop$b$),
    ('public.jln_portal_sermon_window_push()', $a$from portal_accounts a join portal_push p on p.account_id = a.id where a.active and a.comm is not null loop$a$, $b$from portal_accounts a where a.active and a.comm is not null loop$b$),
    ('public.swap_tell_coord(uuid,text,date)', $a$    update public.khatib_swaps set note = s.note || '، أُبلغ المنسق' where id = s.id; end if;$a$, $b$  end if;
  if dev then update public.khatib_swaps set note = s.note || '، أُبلغ المنسق' where id = s.id; end if;$b$),
    ('public.swap_tell_coord(uuid,text,date)', $a$where a.comm = c and a.active) into dev;
  if dev then$a$, $b$where a.comm = c and a.active and a.role in ('منسق', 'نائب')) into dev;
  if true then -- القائمة تصل الجميع، و«أُبلغ المنسق» لمن وصل جواله وحده$b$),
    ('public.sermon_note_push_trg()', $a$perform portal_notify(new.comm, case when coalesce(new.review_note,'') <> '' then$a$, $b$perform portal_notify(new.comm, case when new.kind = 'lesson' then case when coalesce(new.review_note,'') <> '' then 'ملاحظة القسم على تسجيل الدرس' else 'اطّلع القسم على تسجيل الدرس' end when coalesce(new.review_note,'') <> '' then$b$),
    ('private.portal_notify_circular(uuid,text)', $a$ if not exists (select 1 from public.portal_push s join$a$, $b$ -- v788a: التعميم في قائمة إشعارات البوابة، لمن فعّل إشعارات الجوال ولمن لم يفعّلها
 begin insert into private.portal_notices(dept, title, body, link, ref) select p_dept, 'تعميم جديد من القسم', coalesce(d.title, ''), 'msg/circ', d.id from public.decisions d where d.id = p_id and not exists (select 1 from private.portal_notices n where n.ref = p_id);
 exception when others then raise warning 'circular notice: %', sqlstate; end;
 if not exists (select 1 from public.portal_push s join$b$),
    ('public.portal_push_sub(text,text,text,text)', $a$declare a portal_accounts := pa_acc(p_s);
begin $a$, $b$declare a portal_accounts := pa_acc(p_s, true);
begin if a.role not in ('منسق', 'نائب') and not (a.role = 'شيخ' and pa_is_khatib(a.civil)) then raise exception 'الإشعارات للمنسق ونائبه والخطيب'; end if;
  $b$)) v(f, a, b) loop
    d := pg_get_functiondef(r.f::regprocedure);
    if position(r.b in d) > 0 then continue; end if;
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception 'v788a: النص المتوقع غير موجود مرة واحدة في %', r.f; end if;
    execute replace(d, r.a, r.b); end loop; end $do$;

-- القائمة وتعليم المقروء في نداء واحد
create or replace function public.portal_me_notices(p_s text, p_read uuid[] default '{}', p_all boolean default false) returns jsonb
language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare a public.portal_accounts := public.pa_acc(p_s, true); L jsonb; u int;
begin
  if a.role not in ('منسق', 'نائب', 'شيخ') then return jsonb_build_object('ok', true, 'unread', 0, 'list', '[]'::jsonb); end if;
  if p_all or cardinality(p_read) > 0 then
    insert into private.portal_notice_reads(account_id, notice_id) select a.id, n.id from private.portal_notices n
      where n.dept = a.dept and n.at > now() - interval '60 days' and (p_all or n.id = any (p_read[1:100])) and private.portal_notice_for(n, a) on conflict do nothing; end if;
  select coalesce(jsonb_agg(to_jsonb(z) order by z.at desc), '[]'), count(*) filter (where not z.read) into L, u from (
    select n.id, n.title, n.body, n.link, n.at, (n.old or n.at < a.created_at or r.notice_id is not null) as read from private.portal_notices n
      left join private.portal_notice_reads r on r.account_id = a.id and r.notice_id = n.id
     where n.dept = a.dept and n.at > now() - interval '60 days' and private.portal_notice_for(n, a)
       and (n.ref is null or exists (select 1 from public.decisions d where d.id = n.ref and not coalesce(d.cancelled, false))) order by n.at desc limit 80) z;
  return jsonb_build_object('ok', true, 'unread', u, 'list', L);
end $f$;
revoke all on function public.portal_me_notices(text, uuid[], boolean) from public;
grant execute on function public.portal_me_notices(text, uuid[], boolean) to anon, authenticated;

-- ما وصل المنسقين في آخر 30 يومًا يظهر في القائمة سابقًا (مقروءًا) فلا تبدأ فارغة، ولا يُرسل منه شيء
insert into private.portal_notices(dept, comm, title, body, link, old, at)
  select c.dept, c.comm, 'تمت الموافقة وصدر تصريح نشاطكم', private.permit_push_body(p.data->>'mosque', p.data->>'sheikh', p.until), 'permit/' || p.id, true, p.issued_at
    from public.permits p join public.acts x on x.id = p.act_id join (select distinct dept, comm, nullif(public.pa_family(comm), '') fam from public.portal_accounts where active and role in ('منسق', 'نائب')) c
      on c.dept = x.dept and x.data->>'comm' in (c.comm, c.fam)
   where p.issued_at > now() - interval '30 days' and not coalesce(p.revoked, false) and not exists (select 1 from private.portal_notices where old);
insert into private.portal_notices(dept, comm, title, body, link, old, at)
  select r.dept, r.data->>'comm', 'ردّ من قسم الجاليات', 'طلب رقم ط-' || r.no || ': ' || left(r.data->>'reply', 400), 'request/' || r.no, true, r.updated_at
    from public.requests r where r.data->>'src' = 'portal' and coalesce(r.data->>'reply', '') <> '' and r.updated_at > now() - interval '30 days' and r.data->>'comm' is not null
     and not exists (select 1 from private.portal_notices n where n.old and n.link = 'request/' || r.no);
