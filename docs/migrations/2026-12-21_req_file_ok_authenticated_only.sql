-- SEC-REQFILE-01: سياسات تخزين مجلد requests الثلاث تُحصر على المسجّلين، ثم يُسحب تنفيذ req_file_ok من anon.
-- السبب: السياسات كانت roles=public، فسحب الصلاحية وحده يُفشل أي قراءة للزائر من storage.objects بخطأ permission denied
-- (تقييم السياسات يستدعي الدالة). بعد الحصر لا تنطبق السياسات على الزائر أصلًا، فتبقى نتيجته كما هي (لا صفوف) بلا خطأ.
-- الاختبار المعزول: tools/sql-tests/req_file_ok_local/run.sh (النتائج في docs/security/req_file_ok-test-results.txt).
-- مطلوب: موافقة صريحة قبل التطبيق (تغيير صلاحيات أمني). التراجع: ملف .down.sql المجاور.
alter policy "members upload visit photos" on storage.objects to authenticated;
alter policy "members read request files" on storage.objects to authenticated;
alter policy "editors upload request files" on storage.objects to authenticated;
grant execute on function public.req_file_ok(text, text, boolean) to authenticated;
revoke all on function public.req_file_ok(text, text, boolean) from public, anon;
