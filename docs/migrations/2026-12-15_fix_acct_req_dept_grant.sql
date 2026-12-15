-- طُبّق على injaz-jaliyat-LIVE في 15/12/2026 باسم fix_acct_req_dept_grant_and_policy_fn_watch
-- العطل: سياسة «dept admin reads own dept account requests» (v370) تستدعي acct_req_dept بلا منح تنفيذ للموظفين، فرُفضت قراءة account_requests كلها (403)
--   حتى لمدير النظام، فلا يظهر أي طلب حساب جديد ينتظر الموافقة. لم يتأثر أي طلب: كل الطلبات الـ23 كانت مقبولة ولا معلّق بينها.
-- التحقق: مدير النظام 23 طلبًا، مدير com_m طلبات قسمه فقط (0 حاليًا)، المحرر والمشاهد 0.
grant execute on function public.acct_req_dept(text) to authenticated; -- دالة نصية صرفة (IMMUTABLE، لا تقرأ جدولًا). لا يُمنح anon.

-- منع التكرار (ثاني حالة في اليوم نفسه بعد wq_is_jaliyat_kw): policy_fn_audit() تكشف أي سياسة تستعمل دالة غير مسموحة لـauthenticated،
-- وdept_sep_watch() اليومية (8:27 ص) تفتح حدثًا حرجًا «policy_fn» في health_events وتغلقه عند زوال السبب.
create or replace function public.policy_fn_audit()
returns jsonb language sql stable security definer set search_path to 'pg_catalog', 'public' as $function$
  with bad as (
    select distinct pol.tablename || ' ← ' || p.proname as x
      from pg_policies pol
      join pg_proc p on p.pronamespace = 'public'::regnamespace
       and (coalesce(pol.qual, '') || ' ' || coalesce(pol.with_check, '')) ~ ('\m' || p.proname || '\(')
     where pol.schemaname in ('public', 'storage')
       and pol.roles && array['authenticated', 'public']::name[]
       and not has_function_privilege('authenticated', p.oid, 'execute'))
  select jsonb_build_object('ok', not exists (select 1 from bad), 'items', coalesce((select jsonb_agg(x order by x) from bad), '[]'))
$function$;
revoke all on function public.policy_fn_audit() from public, anon, authenticated;
grant execute on function public.policy_fn_audit() to service_role;

create or replace function public.dept_sep_watch()
returns void language plpgsql security definer set search_path to 'public' as $function$
declare r jsonb := public.dept_sep_audit(); f jsonb := public.policy_fn_audit();
begin
  if (r->>'ok')::boolean then
    update public.health_events set status = 'مغلق', closed_at = now() where key = 'dept_sep' and status is distinct from 'مغلق';
  else
    insert into public.health_events(key, source, severity, message, action)
    values ('dept_sep', 'فصل الأقسام', 'حرج', 'جداول بلا فصل بين الأقسام: ' || (r->>'tables'), 'أضف سياسة dept_jl المقيِّدة أو فعّل RLS')
    on conflict (key) do update set message = excluded.message, last_seen = now(), hits = public.health_events.hits + 1, status = 'مفتوح', closed_at = null;
  end if;
  if (f->>'ok')::boolean then
    update public.health_events set status = 'مغلق', closed_at = now() where key = 'policy_fn' and status is distinct from 'مغلق';
  else
    insert into public.health_events(key, source, severity, message, action)
    values ('policy_fn', 'صلاحيات القراءة', 'حرج', 'سياسة قراءة تستعمل دالة غير مسموحة للموظفين فتُرفض القراءة كلها: ' || (f->>'items'), 'امنح authenticated تنفيذ الدالة أو عدّل السياسة')
    on conflict (key) do update set message = excluded.message, last_seen = now(), hits = public.health_events.hits + 1, status = 'مفتوح', closed_at = null;
  end if;
end $function$;
revoke all on function public.dept_sep_watch() from public, anon, authenticated;

-- التراجع: revoke execute on function public.acct_req_dept(text) from authenticated; drop function public.policy_fn_audit(); ثم أعد dept_sep_watch من 2026-12-15_dept_separation_hardening.sql
