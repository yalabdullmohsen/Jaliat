-- نبض الصيانة 15/12/2026 (دردشة Supabase) — طُبّق على injaz-jaliyat-LIVE باسم maint_2026_12_15_fk_index_copilot_identity
-- السبب: تحذير advisors (unindexed_foreign_keys) لمفتاح copilot_identity.user_id المضاف 12/12.
-- التحقق: الفهرس موجود وصالح بعد التطبيق. إضافي فقط، بلا تغيير بيانات أو صلاحيات.
create index if not exists copilot_identity_user_id_idx on public.copilot_identity (user_id);

-- التراجع:
-- drop index if exists public.copilot_identity_user_id_idx;
