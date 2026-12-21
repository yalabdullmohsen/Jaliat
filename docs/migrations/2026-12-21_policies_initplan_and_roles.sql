-- طُبّق على الإنتاج 22/12/2026 باسم: d13_d07_policies_initplan_and_roles
-- D-13/D-07: (1) 4 سياسات تستدعي auth.uid() لكل صف فتُغلَّف بـ(select auth.uid()) لتُحسب مرة واحدة؛ النتيجة نفسها منطقيًا.
-- (2) 3 سياسات PERMISSIVE بدور public تُقصر على authenticated (anon بلا صلاحيات جداول أصلًا فلا تغيير في النتائج؛ jl_portal يرفضها اليوم لأن my_role() فارغ له).
-- الاختبار قبل التطبيق: tools/sql-tests (مقارنة نتائج الأدوار) والمقارنة بأداة rls_equivalence_snapshot_tool الموجودة في القاعدة.
alter policy "ect_own_read" on public.edge_client_tokens using (user_id = (select auth.uid()));
alter policy "sc_editor_request" on public.sermon_corrections with check ((my_role() = ANY (ARRAY['admin'::text, 'editor'::text])) AND dept_ok(dept) AND (requested_by = (select auth.uid())) AND (status = 'pending'::text) AND (decided_by IS NULL));
alter policy "fmr_admin_write" on public.finance_month_review with check ((my_role() = 'admin'::text) AND dept_ok(dept) AND (by_user = (select auth.uid())));
alter policy "dept admin reads own dept account requests" on public.account_requests to authenticated using (((( SELECT my_role() AS my_role) = 'admin'::text) AND (acct_req_dept(title) = ( SELECT profiles.dept FROM profiles WHERE (profiles.id = (select auth.uid()))))));
alter policy "update refs" on public.refs to authenticated;
alter policy "ra: writers del" on public.renew_answers to authenticated;
