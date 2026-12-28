-- v785a: «نسيت كلمة المرور» للموظفين (أمر يوسف 28/12/2026): الموظف يختار كلمته الجديدة، ولا تعمل إلا بموافقة مالك النظام وحده.
-- لا تُحفظ كلمة مرور مقروءة، ولا يكشف الرد وجود الحساب، وحساب المالك مستثنى.
create table if not exists private.pw_resets (
  id uuid primary key default gen_random_uuid(), uid uuid not null references public.profiles(id) on delete cascade,
  phone text not null default '', phone_ok boolean, code text not null, pass_hash text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'expired', 'replaced')),
  notified boolean not null default false, created_at timestamptz not null default now(), decided_by uuid, decided_at timestamptz);
create index if not exists pw_resets_uid on private.pw_resets(uid);
alter table private.pw_resets enable row level security;
revoke all on private.pw_resets from public, anon, authenticated;

create or replace function public.staff_pw_forgot(p_username text, p_phone text, p_password text, p_prev uuid default null)
 returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $function$
declare u text := lower(trim(coalesce(p_username, ''))); t text := right(pa_digits(p_phone), 8); hdr json; s text; ph text; pid uuid; pname text; reg text; rid uuid := gen_random_uuid(); n int;
  cd text := lpad((('x' || encode(gen_random_bytes(3), 'hex'))::bit(24)::int % 10000)::text, 4, '0'); -- رمز يقارنه المالك مع صاحب الحساب، ويُعاد لكل طلب فلا يكشف وجود الحساب
begin
  if length(t) < 8 then raise exception 'اكتب رقم هاتفك كاملًا'; end if;
  if length(coalesce(p_password, '')) < 12 then raise exception 'كلمة المرور 12 حرفًا على الأقل'; end if;
  hdr := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  s := encode(digest(coalesce(nullif(hdr->>'cf-connecting-ip', ''), nullif(trim(split_part(hdr->>'x-forwarded-for', ',', 1)), ''), 'none'), 'sha256'), 'hex');
  delete from private.acct_req_tries where at < now() - interval '1 day';
  if (select count(*) from private.acct_req_tries x where x.src = 'pw:' || s and x.at > now() - interval '1 hour') >= 20 then raise exception 'طلبات كثيرة، حاول لاحقًا'; end if;
  insert into private.acct_req_tries(src) values ('pw:' || s);
  ph := crypt(p_password, gen_salt('bf', 10)); -- قبل البحث حتى لا يكشف زمن الرد وجود الحساب
  update private.pw_resets set status = 'expired', pass_hash = null where status = 'pending' and created_at < now() - interval '2 days';

  select p.id, p.name into pid, pname from profiles p where p.username = u and p.active;
  if pid is null then -- نسي اسم المستخدم أيضًا: يُعرف من هاتفه المسجل إن كان لحساب واحد فقط
    select count(distinct p.id), (array_agg(p.id))[1], (array_agg(p.name))[1] into n, pid, pname
      from account_requests r join profiles p on p.username = r.username and p.active where r.status = 'approved' and right(pa_digits(r.phone), 8) = t;
    if n <> 1 then pid := null; end if;
  end if;
  if pid is null or pid = private.owner_id() then return jsonb_build_object('id', rid, 'code', cd); end if;

  select right(pa_digits(r.phone), 8) into reg from account_requests r join profiles p on p.username = r.username
    where p.id = pid and r.status = 'approved' and pa_digits(r.phone) <> '' order by r.created_at desc limit 1;
  -- يحل محل السابق من يحمل معرّفه (الجهاز نفسه) وحده، وغيره طلب مستقل برمزه. ويُحفظ الجديد دائمًا ويسقط الأقدم فوق خمسة
  update private.pw_resets set status = 'replaced', pass_hash = null where id = p_prev and uid = pid and status = 'pending';
  update private.pw_resets set status = 'replaced', pass_hash = null where id in (select x.id from private.pw_resets x where x.uid = pid and x.status = 'pending' order by x.created_at desc offset 4);
  insert into private.pw_resets(id, uid, phone, phone_ok, code, pass_hash) values (rid, pid, t, case when reg is not null then reg = t end, cd, ph);
  -- إشعار واحد للحساب كل ساعة، والقائمة تعرض الكل
  if exists (select 1 from private.pw_resets x where x.uid = pid and x.id <> rid and x.created_at > now() - interval '1 hour' and x.notified and x.status in ('pending', 'replaced')) then return jsonb_build_object('id', rid, 'code', cd); end if;
  update private.pw_resets set notified = true where id = rid;
  insert into notifications(user_id, kind, title, body, link)
    select p.id, 'account_request', 'نسيت كلمة المرور: ' || left(pname, 80), 'كلمة مرور جديدة تنتظر موافقتك. الهاتف ' || t
      || case when reg is null then ' (لا هاتف مسجل للمقارنة)' when reg = t then ' (مطابق للمسجل)' else ' (يخالف الهاتف المسجل)' end, '#pwreset:' || rid
    from profiles p where p.active and p.id = private.owner_id();
  return jsonb_build_object('id', rid, 'code', cd);
end $function$;

create or replace function public.staff_pw_status(p_id uuid)
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
  -- المستبدل والمنتهي يعودان «منتظرًا» كالمجهول، فلا يُعرف وجود الحساب. الواجهة تحسب الانتهاء من وقت الإرسال
  select coalesce((select case r.status when 'approved' then jsonb_build_object('st', 'approved', 'u', p.username) when 'rejected' then '{"st":"rejected"}'::jsonb end
    from private.pw_resets r join profiles p on p.id = r.uid where r.id = p_id), '{"st":"pending"}'::jsonb) $function$;

create or replace function public.staff_pw_list()
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if not is_owner() then raise exception 'لمالك النظام وحده' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', p.name, 'username', p.username, 'title', p.title, 'phone', r.phone, 'phone_ok', r.phone_ok, 'code', r.code, 'at', r.created_at) order by r.created_at desc)
    from private.pw_resets r join profiles p on p.id = r.uid where r.status = 'pending' and r.created_at > now() - interval '2 days'), '[]'::jsonb);
end $function$;

create or replace function public.staff_pw_decide(p_id uuid, p_ok boolean)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare r private.pw_resets; un text;
begin
  if not is_owner() then raise exception 'لمالك النظام وحده' using errcode = '42501'; end if;
  if p_ok is null then raise exception 'القرار مطلوب'; end if;
  select * into r from private.pw_resets where id = p_id for update;
  if r.id is null or r.status <> 'pending' or r.created_at < now() - interval '2 days' then raise exception 'انتهى هذا الطلب أو تم البت فيه'; end if;
  if p_ok then
    select username into un from profiles where id = r.uid and active and id <> private.owner_id();
    if un is null or r.pass_hash is null then raise exception 'الحساب موقوف أو غير موجود'; end if;
    update auth.users set encrypted_password = r.pass_hash, updated_at = now() where id = r.uid;
    if not found then raise exception 'الحساب غير موجود'; end if;
    delete from auth.sessions where user_id = r.uid; -- كلمة جديدة: يخرج كل جهاز دخل بالقديمة
    update private.pw_resets set status = 'replaced', pass_hash = null where uid = r.uid and status = 'pending' and id <> r.id;
  end if;
  update private.pw_resets set status = case when p_ok then 'approved' else 'rejected' end, pass_hash = null, decided_by = auth.uid(), decided_at = now() where id = r.id;
  insert into sensitive_audit(actor, actor_role, tbl, row_key, op, new_v) values (auth.uid(), 'admin', 'profiles', r.uid::text, case when p_ok then 'password_forgot_ok' else 'password_forgot_no' end, jsonb_build_object('phone_ok', r.phone_ok));
  return jsonb_build_object('ok', true, 'u', un);
end $function$;

revoke all on function public.staff_pw_forgot(text, text, text, uuid), public.staff_pw_status(uuid), public.staff_pw_list(), public.staff_pw_decide(uuid, boolean) from public;
revoke all on function public.staff_pw_list(), public.staff_pw_decide(uuid, boolean) from anon;
grant execute on function public.staff_pw_forgot(text, text, text, uuid), public.staff_pw_status(uuid) to anon, authenticated;
grant execute on function public.staff_pw_list(), public.staff_pw_decide(uuid, boolean) to authenticated;

-- الطلب المعتمد لحساب حُذف بعده لا يقول لجهاز صاحبه «تمت الموافقة»
create or replace function public.account_request_status(p_id uuid, p_username text)
 returns text language sql stable security definer set search_path to 'public' as $function$
  select coalesce((select case when r.status = 'approved' and not exists (select 1 from profiles p where p.username = r.username) then 'gone' else r.status end
    from account_requests r where r.id = p_id and r.username = lower(trim(p_username))), 'pending') $function$;

-- بصمة الطلب المنتهي تُمحى في وقتها، لا عند وصول طلب جديد
create or replace function private.pw_resets_clean() returns void language sql security definer set search_path to 'pg_catalog' as $function$
  update private.pw_resets set status = 'expired', pass_hash = null where status = 'pending' and created_at < now() - interval '2 days' $function$;
revoke all on function private.pw_resets_clean() from public, anon, authenticated;
do $do$ declare d text := pg_get_functiondef('private.minute_tick'::regproc); a text := $q$'select private.req_letters_tick()']$q$;
begin
  if d like '%pw_resets_clean%' then return; end if;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v785a: موضع minute_tick تغيّر'; end if;
  execute replace(d, a, $q$'select private.req_letters_tick()', 'select private.pw_resets_clean()']$q$);
end $do$;
