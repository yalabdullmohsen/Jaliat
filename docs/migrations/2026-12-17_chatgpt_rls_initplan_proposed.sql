-- Proposed performance-only migration; tested catalog definitions on 2026-12-17.
-- Apply only after staging regression tests. No changes to roles or business logic.
-- Guard against concurrent policy changes; transaction aborts rather than overwrites.
begin;
set local lock_timeout = '3s';
do $$
declare n integer;
begin
  select count(*) into n from pg_policies where schemaname='public' and roles=array['authenticated']::name[] and (
    (tablename='edge_client_tokens' and policyname='ect_own_read' and cmd='SELECT' and qual='(user_id = auth.uid())' and with_check is null)
    or (tablename='finance_month_review' and policyname='fmr_admin_write' and cmd='INSERT' and qual is null and with_check='((my_role() = ''admin''::text) AND dept_ok(dept) AND (by_user = auth.uid()))')
    or (tablename='sermon_corrections' and policyname='sc_editor_request' and cmd='INSERT' and qual is null and with_check='((my_role() = ANY (ARRAY[''admin''::text, ''editor''::text])) AND dept_ok(dept) AND (requested_by = auth.uid()) AND (status = ''pending''::text) AND (decided_by IS NULL))')
  );
  if n <> 3 then raise exception 'RLS policy definitions changed; review before applying'; end if;
end $$;
alter policy ect_own_read on public.edge_client_tokens using (user_id = (select auth.uid()));
alter policy fmr_admin_write on public.finance_month_review with check (my_role() = 'admin' and dept_ok(dept) and by_user = (select auth.uid()));
alter policy sc_editor_request on public.sermon_corrections with check (my_role() = any(array['admin','editor']::text[]) and dept_ok(dept) and requested_by = (select auth.uid()) and status = 'pending' and decided_by is null);
commit;
-- Verify pg_policies and advisor auth_rls_initplan; test allowed/denied access using synthetic users.
-- Rollback: restore the exact three expressions guarded above, keeping existing roles.
