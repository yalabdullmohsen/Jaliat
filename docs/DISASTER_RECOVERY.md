# استعادة إنجاز عند كارثة (فقدان المشروع أو البيانات)

كل نسخة `archive/injaz_*.tar.age` تحوي: `injaz.dump` (البنية والبيانات والصلاحيات والدوال والفهارس والسياسات للمخططات public وprivate وauth وstorage)،
`manifest.tsv` (عدد صفوف كل جدول)، `catalog.tsv` (بصمات البنية والصلاحيات)، `storage/` (ملفات المرفقات + `index.json` ببصمة SHA-256 لكل ملف)،
`extensions.tsv`، `restore-cron.sql` (المهام المجدولة)، `cron.md5`، `vault-secret-names.txt` (أسماء الأسرار فقط).
مصادر الدوال الطرفية: مستودع Jaliat `supabase/functions` + `edge-functions_*.tar.age` هنا (لـ ipc-forward وcounter-ingest). أعلام النشر في `DEPLOY.tsv`.

## مفتاح فك التشفير
في Keychain هذا الماك (`injaz-backup-age-key`)، ونسخته الاحتياطية في تطبيق «كلمات السر» بعنوان «مفتاح نسخ إنجاز» (يتزامن عبر iCloud).
على ماك آخر: احفظ المفتاح في ملف مؤقت بصلاحية 600 ثم احذفه بعد الفك.

## الخطوات
1. أنشئ مشروع Supabase جديدًا (منطقة eu-central-1)، وخذ رابط اتصال postgres من «Connect».
2. فك النسخة الأحدث الناجحة في اختبار الاسترجاع:
   `age -d -i <ملف المفتاح> -o bundle.tar archive/injaz_<التاريخ>.tar.age && tar -xf bundle.tar`
3. الإضافات: لكل سطر في `extensions.tsv` (pg_cron، pgcrypto، uuid-ossp، pg_stat_statements، pg_net، btree_gist، supabase_vault) فعّلها من Database ← Extensions في المخطط نفسه.
4. الأدوار: `psql "$DB" -f roles.sql`
5. البنية والبيانات:
   `pg_restore -d "$DB" --no-owner -n public -n private injaz.dump`
   `pg_restore -d "$DB" --no-owner --data-only --disable-triggers -n auth -n storage injaz.dump` (حسابات الدخول وبيانات المرفقات)
6. المهام المجدولة: راجع `restore-cron.sql` (عدّل رابط المشروع إن تغيّر)، ثم `psql "$DB" -f restore-cron.sql`.
7. أسرار Vault وجدول app_secrets: أعد إدخال القيم بالأسماء في `vault-secret-names.txt` (القيم ليست في النسخة لأسرار Vault).
8. ملفات Storage: `SUPABASE_URL=https://<ref>.supabase.co python3 restore-storage.py storage` (يتحقق من بصمة كل ملف قبل رفعه).
9. الدوال الطرفية: انشرها من المستودع ومن `edge-functions_*.tar.age` بأعلام `DEPLOY.tsv`. مفاتيح خدمات الذكاء الخارجية لا تُعاد (قرار أمني 10/12/2026): لا يُضاف سر لمزوّد ذكاء خارجي، والدوال `ai` و`doc-read` و`sermon-transcribe` تُنشر بنسخها الرافضة (410) الموجودة في المستودع كما هي.
10. إعدادات Auth: الحد الأدنى لكلمة المرور 12، ومزوّد البريد، وروابط الموقع (URL Configuration).
11. الواجهة: حدّث رابط المشروع والمفتاح العام في مستودع Jaliat.
12. التحقق: شغّل استعلام البنية الموجود في `backup.sh` على المشروع الجديد وقارنه بـ `catalog.tsv`، وقارن الأعداد بـ `manifest.tsv`.

اختبار الاسترجاع الأسبوعي (`restore-test.sh`) ينفّذ الخطوات 4 و5 و6 و8 (التحقق) على قاعدة محلية معزولة كل جمعة.
