-- نبض الصيانة 10/12/2026 (دردشة Supabase) — طُبّق على injaz-jaliyat-LIVE باسم maint_2026_12_10_search_path_and_fk_indexes
-- السبب: تحذيرات advisors جديدة على دوال وجداول أُضيفت 9–10/12.
-- التحقق: نتائج kw_iban_ok وsla_at وsla_len متطابقة قبل/بعد (179 آيبان صالح في khatib_bank قبل وبعد)، والفهرسان موجودان.
alter function public.kw_iban_ok(text) set search_path = pg_catalog, public;
alter function public.sermons_cancelled_immutable() set search_path = pg_catalog, public;
alter function public.sla_at(public.sla_rule_t, date) set search_path = pg_catalog, public;
alter function public.sla_len(public.sla_rule_t, date) set search_path = pg_catalog, public;
create index if not exists reward_month_status_baseline_id_idx on public.reward_month_status (baseline_id);
create index if not exists sermons_cancelled_correction_id_idx on public.sermons_cancelled (correction_id);

-- التراجع:
-- alter function public.kw_iban_ok(text) reset search_path;
-- alter function public.sermons_cancelled_immutable() reset search_path;
-- alter function public.sla_at(public.sla_rule_t, date) reset search_path;
-- alter function public.sla_len(public.sla_rule_t, date) reset search_path;
-- drop index if exists public.reward_month_status_baseline_id_idx;
-- drop index if exists public.sermons_cancelled_correction_id_idx;
