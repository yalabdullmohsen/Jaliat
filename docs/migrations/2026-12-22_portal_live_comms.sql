-- الجاليات التي يصل تصريحها إلى منسقها في البوابة: حساب نشط غير موقوف دخل خلال 60 يومًا. أسماء جاليات فقط، لقسم الموظف وحده.
create or replace function public.portal_live_comms() returns text[] language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select coalesce(array_agg(distinct a.comm), '{}') from public.portal_accounts a
   where public.my_role() is not null and a.dept = public.cur_dept_strict() and public.dept_ok(a.dept) and a.active and a.role in ('منسق', 'نائب') and coalesce(a.comm, '') <> ''
     and not public.pa_blocked(a.phone) and a.last_login > now() - interval '60 days' $$;
revoke all on function public.portal_live_comms() from public, anon;
grant execute on function public.portal_live_comms() to authenticated;
