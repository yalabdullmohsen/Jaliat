-- 9/12/2026 (دردشة Supabase): مطبّقة على الإنتاج. لا تُعِد تطبيقها.
-- نسخة من مصدر Edge Functions داخل القاعدة لتدخل كل نسخة احتياطية (انظر docs/DISASTER_RECOVERY.md).
-- خاص: لا صلاحية لـ anon/authenticated، قراءة فقط لدور النسخ injaz_backup.
-- عُبّئت 11 دالة (sha256 مطابق للمنشور). ipc-forward وcounter-ingest لم تُعبّآ لأنهما تحويان مفتاحًا مضمّنًا.
create table if not exists private.edge_function_sources(
  slug text primary key,
  version int not null,
  verify_jwt boolean not null,
  path text not null default 'index.ts',
  source text not null,
  sha256 text generated always as (encode(extensions.digest(source,'sha256'),'hex')) stored,
  env_names text[] not null default '{}',
  captured_at timestamptz not null default now());
revoke all on private.edge_function_sources from public, anon, authenticated;
grant select on private.edge_function_sources to injaz_backup;
-- التراجع: drop table private.edge_function_sources;
