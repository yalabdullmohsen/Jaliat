-- v715f (26/12/2026، طلب يوسف): آخر موضعين كانا يقرآن اسم الدخول (دالة manage-users وقفل الهوية) يقرآن السجل: مالك النظام من private.system_owner ورئيس القسم من dept_heads.
create or replace function public.acct_office(p_id uuid) returns text language sql stable security definer set search_path to 'pg_catalog' as $f$
  select case when p_id = private.owner_id() then 'owner' when exists (select 1 from public.dept_heads h where h.user_id = p_id and h.ended_at is null) then 'head' end $f$;
revoke all on function public.acct_office(uuid) from public, anon, authenticated;
grant execute on function public.acct_office(uuid) to service_role;
select private.fn_patch('private.acct_profile_guard()'::regprocedure, $a$array['yousef', 'fayez'] && array[old.username::text, new.username::text]$a$, $b$public.acct_office(old.id) is not null$b$);
