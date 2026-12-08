-- 9/12/2026 (دردشة Supabase): مطبّقة على الإنتاج. لا تُعِد تطبيقها.
-- 1) النسخ الاحتياطي الخارجي على ماك يوسف (~/Projects/injaz-backup، كلمة المرور ومفتاح التشفير في Keychain):
--    دور قراءة فقط injaz_backup: login bypassrls + pg_read_all_data + connection limit 2 + statement_timeout 15min.
--    كلمة مروره عُيّنت بمُحقِّق SCRAM (لا نص صريح في أي سجل)؛ إعادة التعيين: alter role injaz_backup password '<SCRAM>'.
--    نبض المنظومة: private.backup_heartbeat (insert فقط للدور)، تراقبه المهمة المجدولة «نبض صيانة قواعد Supabase» يوميًا 9:23 ص.
create table if not exists private.backup_heartbeat(
  id bigint generated always as identity primary key, at timestamptz not null default now(),
  host text, kind text not null check (kind in ('backup','restore_test')), ok boolean not null,
  bytes bigint, tables int, total_rows bigint, sha256 text, note text);
-- 2) request_account: كلمة مرور طلبات الحسابات الجديدة 12 حرفًا على الأقل (كانت 6). الحسابات الحالية لا تتأثر.
--    اختُبر كزائر داخل معاملة ملغاة: 8 أحرف مرفوض برسالة «كلمة المرور 12 حرفًا على الأقل»، و12 مقبول.
--    يلزم تحديث نص الواجهة (placeholder «6 أحرف على الأقل» في src/modules/add23.js ونموذج تغيير كلمة المرور) إلى 12.
