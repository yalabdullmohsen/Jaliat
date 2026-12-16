-- v401 (طلب يوسف 16/12/2026): رفض طلب الحساب بسبب إلزامي يصل لصاحبه في البوابة، ويعدّل بياناته ويعيد الإرسال.
-- 1) السبب إلزامي في الخادم أيضًا
select private.fn_patch('public.jlm_staff_portal_decide(uuid,boolean,text,text)'::regprocedure, $a$  if not p_ok then update portal_signups$a$, $a$  if not p_ok and length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'اكتب سبب الرفض أولًا'; end if;
  if not p_ok then update portal_signups$a$);
-- 2) عند الدخول بالرمز الذي اختاره في الطلب المرفوض: السبب وبياناته لتعديلها
select private.fn_patch('public.jlp_portal_signin(text,text)'::regprocedure, $a$  if found and g.status = 'rejected' and not exists (select 1 from portal_accounts where civil = c and active) then return$a$, $a$  if found and g.status = 'rejected' and g.pin_hash is not null and g.pin_hash = crypt(pa_digits(p_pin), g.pin_hash) and not exists (select 1 from portal_accounts where civil = c and active) then return jsonb_build_object('ok', false, 'msg', 'طلب حسابك يحتاج تعديلًا', 'fix', private.signup_fix(g)); end if;
  if found and g.status = 'rejected' and not exists (select 1 from portal_accounts where civil = c and active) then return$a$);
create or replace function private.signup_fix(g public.portal_signups) returns jsonb language sql stable set search_path to 'pg_catalog', 'public' as $f$
  select jsonb_build_object('kind', g.kind, 'reason', coalesce(g.reason, ''), 'name', case when g.kind = 'sheikh' then g.name else '' end, 'phone', g.phone, 'comm', case when g.kind = 'sheikh' then coalesce(g.comm, '') else '' end, 'lang', coalesce(g.lang, '')) $f$;
-- 3) رقم متابعة سري (معرّف الطلب) لصاحب الطلب نفسه فقط: يُعاد في النداء الذي أنشأ الطلب
select private.fn_patch('public.portal_auto_after(text,jsonb)'::regprocedure, $a$  if n = 0 then return r; end if;$a$, $a$  if n = 0 then return r || coalesce((select jsonb_build_object('ref', g.id) from portal_signups g where g.civil = c and g.status = 'pending' and g.created_at = now() limit 1), '{}'); end if;$a$);
create or replace function public.portal_signup_status(p_ref uuid) returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
declare g public.portal_signups;
begin
  select * into g from public.portal_signups where id = p_ref and created_at > now() - interval '60 days';
  if not found then return jsonb_build_object('ok', false); end if;
  if g.status <> 'pending' and exists (select 1 from public.portal_accounts a where a.civil = g.civil and a.active and a.pin_hash is not null) then return jsonb_build_object('ok', true, 'status', 'approved'); end if;
  if g.status = 'rejected' then return jsonb_build_object('ok', true, 'status', 'rejected', 'fix', private.signup_fix(g)); end if;
  return jsonb_build_object('ok', true, 'status', g.status); end $f$;
revoke all on function private.signup_fix(public.portal_signups) from public, anon, authenticated;
revoke all on function public.portal_signup_status(uuid) from public;
grant execute on function public.portal_signup_status(uuid) to anon, authenticated;
