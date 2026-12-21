alter policy "ect_own_read" on public.edge_client_tokens using (user_id = auth.uid());
alter policy "sc_editor_request" on public.sermon_corrections with check ((my_role() = ANY (ARRAY['admin'::text, 'editor'::text])) AND dept_ok(dept) AND (requested_by = auth.uid()) AND (status = 'pending'::text) AND (decided_by IS NULL));
alter policy "fmr_admin_write" on public.finance_month_review with check ((my_role() = 'admin'::text) AND dept_ok(dept) AND (by_user = auth.uid()));
alter policy "dept admin reads own dept account requests" on public.account_requests to public using (((( SELECT my_role() AS my_role) = 'admin'::text) AND (acct_req_dept(title) = ( SELECT profiles.dept FROM profiles WHERE (profiles.id = auth.uid())))));
alter policy "update refs" on public.refs to public;
alter policy "ra: writers del" on public.renew_answers to public;
