-- طُبّق على الإنتاج 22/12/2026 باسم: d13_index_and_d17_guard
-- D-17: العمود public.ai_secrets.anthropic_key فارغ (0 صف) ولا صلاحية عليه لأي دور عميل وRLS مفعّل، ويستثنيه team_backup وtake_backup من النسخ.
-- المعالجة الآمنة بلا حذف: قيد يمنع تخزين مفتاح فيه مستقبلًا. الحذف الفعلي يُؤجَّل لقرارك بعد تحديث الدالتين.
alter table public.ai_secrets add constraint ai_secrets_no_anthropic_key check (anthropic_key is null);
