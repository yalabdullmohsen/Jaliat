-- تراجع v785a. الجدول يبقى (سجل)، وتُمحى بصمات كلمات المرور المعلّقة
do $do$ begin execute replace(pg_get_functiondef('private.minute_tick'::regproc), $q$, 'select private.pw_resets_clean()'$q$, ''); end $do$;
drop function if exists private.pw_resets_clean();
drop function if exists public.staff_pw_forgot(text, text, text, uuid);
drop function if exists public.staff_pw_status(uuid);
drop function if exists public.staff_pw_list();
drop function if exists public.staff_pw_decide(uuid, boolean);
update private.pw_resets set status = 'expired', pass_hash = null where status = 'pending';
create or replace function public.account_request_status(p_id uuid, p_username text)
 returns text language sql stable security definer set search_path to 'public' as $function$
  select coalesce((select status from account_requests where id = p_id and username = lower(trim(p_username))), 'pending') $function$;
