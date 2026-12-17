-- v405 (17/12/2026، طلب يوسف): طلب «نسيت الرقم السري» لا يختفي حتى يُبلَّغ صاحبه.
-- المراحل: بانتظار رقم جديد (pending) ← عُيّن ولم يُرسل (done وsent_at فارغ) ← تم الإرسال (sent_at وsent_by). الرقم نفسه لا يُحفظ في أي مكان إلا مشفّرًا في الحساب.
-- والنمط نفسه لقرار طلب الحساب وتحديث البيانات: يبقى «أبلغ صاحبه» حتى يُعلَّم.
alter table public.portal_pin_requests add column if not exists sent_at timestamptz, add column if not exists sent_by uuid, add column if not exists src text not null default 'portal';
alter table public.portal_signups add column if not exists sent_at timestamptz, add column if not exists sent_by uuid;
alter table public.portal_profile_requests add column if not exists sent_at timestamptz, add column if not exists sent_by uuid;

-- رقم سهل التخمين: متكرر أو متسلسل أو نمط مكرر. للأرقام الجديدة فقط، لا يُفحص عند الدخول
create or replace function public.pa_pin_weak(n text) returns boolean language plpgsql immutable set search_path to 'public', 'pg_temp' as $f$
declare l int := length(coalesce(n, '')); i int; up boolean := true; dn boolean := true;
begin
  if l < 4 then return true; end if;
  for i in 2 .. l loop
    if (substr(n, i, 1)::int - substr(n, i - 1, 1)::int + 10) % 10 <> 1 then up := false; end if;
    if (substr(n, i - 1, 1)::int - substr(n, i, 1)::int + 10) % 10 <> 1 then dn := false; end if;
  end loop;
  if up or dn then return true; end if;
  for i in 1 .. l / 2 loop if l % i = 0 and n = repeat(left(n, i), l / i) then return true; end if; end loop;
  return n in ('112233', '223344', '334455', '445566', '556677', '667788', '778899', '332211', '123321', '321123', '147258', '258369', '159753', '102030', '2580', '0852');
end $f$;
revoke all on function public.pa_pin_weak(text) from public, anon, authenticated; grant execute on function public.pa_pin_weak(text) to jl_portal;

do $p$
declare r record; s text; m text; v text;
begin
  for r in select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('jlp_portal_register', 'portal_staff_signup_req', 'jlm_staff_portal_set_pin', 'jlp_portal_activate', 'jlp_portal_self_signup', 'portal_me_pin') loop
    s := pg_get_functiondef(r.oid); continue when s like '%pa_pin_weak%';
    m := substring(s from 'if length\((?:n|pin)\) < 4 or length\((?:n|pin)\) > 8 then return [^;]*; end if;'); v := substring(m from 'length\((n|pin)\)');
    if m is null or length(s) - length(replace(s, m, '')) <> length(m) then raise exception 'patch %', r.proname; end if;
    execute replace(s, m, m || ' if public.pa_pin_weak(' || v || ') then return jsonb_build_object(''ok'', false, ''msg'', ''هذا الرقم سهل التخمين، اختر رقمًا آخر''); end if;');
  end loop;
  s := pg_get_functiondef('public.portal_rec_join'::regproc); m := 'insert into portal_signups(kind, comm, name, civil, phone, pin_hash, dept, notes) values (''recorder''';
  if s not like '%pa_pin_weak%' then if length(s) - length(replace(s, m, '')) <> length(m) then raise exception 'patch rec_join'; end if;
    execute replace(s, m, 'if public.pa_pin_weak(pin) then return jsonb_build_object(''ok'', false, ''msg'', ''هذا الرقم سهل التخمين، اختر رقمًا آخر''); end if;' || chr(10) || '    ' || m); end if;
  -- الطلب المعلّق لا يسقط من القائمة بعد 30 يومًا، وما يسجّله الموظف لا يُحسب من حد صاحب الحساب
  s := pg_get_functiondef('public.jlm_staff_portal_inbox'::regproc); m := ' and r.created_at > now() - interval ''30 days'''; if position(m in s) > 0 then execute replace(s, m, ''); end if;
  s := pg_get_functiondef('public.jlp_portal_pin_forgot'::regproc); m := 'r.created_at > now() - interval ''1 day'')'; if s not like '%r.src = %' then execute replace(s, m, 'r.src = ''portal'' and ' || m); end if;
end $p$;

create or replace function public.staff_portal_set_pin(p_id uuid, p_pin text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare r jsonb; ids uuid[]; rid uuid;
begin
  r := public.jlm_staff_portal_set_pin($1, $2); if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  select array_agg(x.id) into ids from portal_accounts x where x.civil = (select a.civil from portal_accounts a where a.id = p_id);
  update portal_pin_requests set decided_by = auth.uid(), decided_at = now() where account_id = any (ids) and status = 'done' and sent_at is null;
  select id into rid from portal_pin_requests where account_id = any (ids) and status = 'done' and sent_at is null order by created_at desc limit 1;
  if rid is null then insert into portal_pin_requests(account_id, comm, status, decided_by, decided_at, src) select a.id, a.comm, 'done', auth.uid(), now(), 'staff' from portal_accounts a where a.id = p_id returning id into rid; end if;
  return r || jsonb_build_object('req', rid);
end $f$;

create or replace function public.staff_portal_followup() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare d text := public.cur_dept(); t0 constant timestamptz := '2026-12-17 03:30+00';
begin
  if my_role() is null or not dept_ok('com_m') then raise exception 'غير مصرح' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_strip_nulls(x) order by x->>'at'), '[]') from (
    select jsonb_build_object('k', 'pin', 'id', r.id, 'aid', a.id, 'comm', a.comm, 'who', a.name, 'role', a.role, 'phone', a.phone, 'at', r.created_at, 'src', r.src, 'active', a.active,
      'stage', case when r.status = 'pending' then 'wait' when r.sent_at is null then 'set' else 'sent' end, 'dby', who(r.decided_by), 'dat', r.decided_at, 'sby', who(r.sent_by), 'sat', r.sent_at,
      'login', case when a.last_login > r.decided_at then a.last_login end) x
      from portal_pin_requests r join portal_accounts a on a.id = r.account_id where r.dept = d and (r.sent_at is null or r.sent_at > now() - interval '90 days')
    union all
    select jsonb_build_object('k', 'tell', 'of', 'signup', 'id', g.id, 'comm', coalesce(g.comm, g.comm_new), 'who', g.name, 'role', case g.kind when 'sheikh' then 'شيخ' when 'deputy' then 'نائب' when 'recorder' then 'مسجّل' else 'منسق' end, 'phone', g.phone,
      'at', g.created_at, 'dec', g.status, 'reason', g.reason, 'stage', case when g.sent_at is null then 'tell' else 'sent' end, 'dby', coalesce(who(g.decided_by), 'النظام'), 'dat', g.decided_at, 'sby', who(g.sent_by), 'sat', g.sent_at)
      from portal_signups g where g.dept = d and g.status in ('approved', 'rejected') and g.decided_at > t0 and (g.sent_at is null or g.sent_at > now() - interval '90 days')
        and (g.sent_at is not null or ((g.decided_by is not null or g.decided_at - g.created_at > interval '1 minute')
          and not (g.status = 'approved' and exists (select 1 from portal_accounts a where a.civil = g.civil and a.last_login > g.decided_at))
          and not (g.status = 'rejected' and exists (select 1 from portal_signups z where z.civil = g.civil and z.created_at > g.decided_at))))
    union all
    select jsonb_build_object('k', 'tell', 'of', 'profile', 'id', q.id, 'comm', q.comm, 'who', a.name, 'role', a.role, 'phone', a.phone, 'at', q.created_at, 'dec', q.status, 'reason', q.reason,
      'stage', case when q.sent_at is null then 'tell' else 'sent' end, 'dby', who(q.decided_by), 'dat', q.decided_at, 'sby', who(q.sent_by), 'sat', q.sent_at)
      from portal_profile_requests q join portal_accounts a on a.id = q.account_id where q.dept = d and q.status in ('approved', 'rejected') and q.decided_at > t0 and (q.sent_at is null or q.sent_at > now() - interval '90 days')
  ) t);
end $f$;

-- «تم الإرسال» يضعها الموظف بيده بعد أن يرسل فعلًا؛ فتح واتساب لا يعلّم شيئًا
create or replace function public.staff_portal_told(p_kind text, p_id uuid) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare d text := public.cur_dept(); c text; n int;
begin
  if my_role() is null or not dept_ok('com_m') then raise exception 'غير مصرح' using errcode = '42501'; end if;
  if p_kind = 'pin' then update portal_pin_requests set sent_at = now(), sent_by = auth.uid() where id = p_id and dept = d and status = 'done' and sent_at is null returning comm into c;
  elsif p_kind = 'signup' then update portal_signups set sent_at = now(), sent_by = auth.uid() where id = p_id and dept = d and status in ('approved', 'rejected') and sent_at is null returning coalesce(comm, comm_new) into c;
  elsif p_kind = 'profile' then update portal_profile_requests set sent_at = now(), sent_by = auth.uid() where id = p_id and dept = d and status in ('approved', 'rejected') and sent_at is null returning comm into c;
  else raise exception 'نوع غير معروف'; end if;
  get diagnostics n = row_count; if n = 0 then return jsonb_build_object('ok', false, 'msg', 'عُلِّم من قبل، أو لم يُتخذ فيه قرار بعد'); end if;
  insert into audit(tbl, row_id, action, summary, dept) values (case p_kind when 'pin' then 'portal_pin_requests' when 'signup' then 'portal_signups' else 'portal_profile_requests' end, p_id::text, 'SENT',
    case p_kind when 'pin' then 'أُرسل الرقم السري الجديد لصاحبه' when 'signup' then 'أُبلغ صاحب طلب الحساب بالقرار' else 'أُبلغ صاحب تحديث البيانات بالقرار' end || ' · ' || coalesce(c, ''), d);
  return jsonb_build_object('ok', true);
end $f$;

-- تذكير الفريق كل صباح بما لم يكتمل، حتى لا يبقى طلب معلّقًا بلا انتباه
create or replace function public.portal_followup_remind() returns void language plpgsql security definer set search_path to 'public' as $f$
declare d text; w int; s int; t int;
begin
  foreach d in array public.jl_secs() loop perform set_config('app.dept', d, true);
    select count(*) filter (where status = 'pending' and created_at < now() - interval '3 hours'), count(*) filter (where status = 'done' and sent_at is null) into w, s from portal_pin_requests where dept = d and sent_at is null;
    select count(*) into t from portal_signups where dept = d and status in ('approved', 'rejected') and decided_by is not null and decided_at > '2026-12-17 03:30+00' and sent_at is null and decided_at < now() - interval '12 hours'
      and not exists (select 1 from portal_accounts a where a.civil = portal_signups.civil and a.last_login > portal_signups.decided_at) and not exists (select 1 from portal_signups z where z.civil = portal_signups.civil and z.created_at > portal_signups.decided_at);
    if w + s + t > 0 then perform notify_team('portal_pin', 'طلبات من البوابة لم تكتمل', concat_ws('، ', case when w > 0 then 'بانتظار رقم سري جديد: ' || w end, case when s > 0 then 'عُيّن الرقم ولم يُرسل: ' || s end, case when t > 0 then 'قرار حساب لم يُبلَّغ صاحبه: ' || t end), '#portal', null); end if;
  end loop; perform set_config('app.dept', '', true);
end $f$;

revoke all on function public.staff_portal_set_pin(uuid, text) from public, anon; grant execute on function public.staff_portal_set_pin(uuid, text) to authenticated;
revoke all on function public.staff_portal_followup() from public, anon; grant execute on function public.staff_portal_followup() to authenticated;
revoke all on function public.staff_portal_told(text, uuid) from public, anon; grant execute on function public.staff_portal_told(text, uuid) to authenticated;
revoke all on function public.portal_followup_remind() from public, anon, authenticated;
select cron.schedule('portal-followup-remind', '15 5 * * *', 'select public.portal_followup_remind()');

-- طلبان للشخص نفسه: بطاقة واحدة، وتعليم الإرسال يشملهما
do $p$ declare f text := 'r.dept = d and (r.sent_at is null or r.sent_at > now() - interval ''90 days'')'; g text := 'update portal_pin_requests set sent_at = now(), sent_by = auth.uid() where id = p_id and dept = d and status = ''done'' and sent_at is null returning comm into c;';
begin
  perform private.fn_patch('public.staff_portal_followup()'::regprocedure, f, f || ' and not (r.status = ''done'' and r.sent_at is null and exists (select 1 from portal_pin_requests r2 join portal_accounts a2 on a2.id = r2.account_id where a2.civil = a.civil and r2.sent_at is null and (r2.created_at, r2.id) > (r.created_at, r.id)))');
  perform private.fn_patch('public.staff_portal_told(text,uuid)'::regprocedure, g, g || ' if c is not null then update portal_pin_requests r set sent_at = now(), sent_by = auth.uid() from portal_accounts a where a.id = r.account_id and r.status = ''done'' and r.sent_at is null and a.civil = (select z.civil from portal_pin_requests y join portal_accounts z on z.id = y.account_id where y.id = p_id); perform 1 from portal_pin_requests where id = p_id; end if;');
end $p$;
