-- 23/12/2026 (أمر يوسف): لا يُحفظ تصريح نهايته قبل بدايته من أي مسار، وصفات الحسابات في الرسائل: خطيب ومحاضر ومنسق ونائب منسق (قيمة role المحفوظة لا تتغير).
create or replace function private.permit_dates_guard() returns trigger language plpgsql set search_path to 'public' as $f$
begin
  if not coalesce(new.revoked, false) and coalesce(new.data->>'date', '') ~ '^\d{4}-\d{2}-\d{2}$' and new.until < (new.data->>'date')::date then
    raise exception 'نهاية التصريح (%) قبل بدايته (%)، راجع الموافقة والمدة', to_char(new.until, 'DD/MM/YYYY'), to_char((new.data->>'date')::date, 'DD/MM/YYYY') using errcode = '22023'; end if;
  return new;
end $f$;
revoke all on function private.permit_dates_guard() from public;
create or replace trigger zz_permit_dates_guard before insert or update of until, data on public.permits for each row execute function private.permit_dates_guard();
select private.fn_patch(p::regprocedure, 'هذه الخدمة للشيخ والخطيب', 'هذه الخدمة للخطيب والمحاضر') from (select p.oid p from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('portal_me_profile', 'portal_me_profile_request')) x;
select private.fn_patch(p::regprocedure, 'طلب حساب شيخ/خطيب في بوابة إنجاز', 'طلب حساب خطيب أو محاضر في بوابة إنجاز') from (select p.oid p from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('portal_staff_signup_req', 'jlp_portal_self_signup')) x;
select private.fn_patch(p::regprocedure, 'اختر جالية الشيخ من القائمة قبل الموافقة', 'اختر الجالية من القائمة قبل الموافقة') from (select p.oid p from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'jlm_staff_portal_decide') x;
select private.fn_patch(p::regprocedure, $x$'اسم الشيخ'::text$x$, $x$'اسم المحاضر'::text$x$) from (select p.oid p from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'permit_missing') x;
select private.fn_patch('private.permit_header_guard()'::regprocedure, 'اسم الشيخ أو المسجد رأس جدول', 'اسم المحاضر أو المسجد رأس جدول');
