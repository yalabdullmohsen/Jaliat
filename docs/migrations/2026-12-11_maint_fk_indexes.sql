-- نبض الصيانة 11/12/2026 (دردشة Supabase) — طُبّق على injaz-jaliyat-LIVE باسم maint_2026_12_11_fk_indexes
-- السبب: تحذير advisors (unindexed_foreign_keys) لستة مفاتيح أجنبية في جداول أُضيفت 10–11/12.
-- التحقق: الفهارس الستة موجودة في pg_indexes بعد التطبيق. إضافي فقط، بلا تغيير بيانات أو صلاحيات.
create index if not exists arc01_plan_run_id_idx on private.arc01_plan (run_id);
create index if not exists wq_exclusions_run_id_idx on private.wq_exclusions (run_id);
create index if not exists perm_delegations_from_user_idx on public.perm_delegations (from_user);
create index if not exists perm_delegations_to_user_idx on public.perm_delegations (to_user);
create index if not exists perm_grants_perm_idx on public.perm_grants (perm);
create index if not exists wqx_versions_raw_id_idx on public.wqx_versions (raw_id);

-- التراجع:
-- drop index if exists private.arc01_plan_run_id_idx;
-- drop index if exists private.wq_exclusions_run_id_idx;
-- drop index if exists public.perm_delegations_from_user_idx;
-- drop index if exists public.perm_delegations_to_user_idx;
-- drop index if exists public.perm_grants_perm_idx;
-- drop index if exists public.wqx_versions_raw_id_idx;
