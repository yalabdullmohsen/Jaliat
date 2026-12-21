grant usage on all sequences in schema storage to anon, authenticated;
\set ON_ERROR_STOP off
\echo '--- anon: قراءة الكل (تشمل مجلدًا عامًا وطلبات)'
begin; set local role anon; select bucket_id,name from storage.objects order by 1,2; rollback;
\echo '--- anon: قراءة المجلد العام فقط'
begin; set local role anon; select name from storage.objects where bucket_id='pub'; rollback;
\echo '--- anon: قراءة مجلد requests'
begin; set local role anon; select name from storage.objects where bucket_id='requests'; rollback;
\echo '--- authenticated محرر: قراءة مرفق الطلب'
begin; set local role authenticated; set local test.uid='11111111-1111-1111-1111-111111111111'; select name from storage.objects where bucket_id='requests' order by 1; rollback;
\echo '--- authenticated محرر: رفع صورة زيارة'
begin; set local role authenticated; set local test.uid='11111111-1111-1111-1111-111111111111'; insert into storage.objects(bucket_id,name) values ('requests','visits/new.jpg'); rollback;
\echo '--- authenticated محرر: رفع مرفق طلب جديد'
begin; set local role authenticated; set local test.uid='11111111-1111-1111-1111-111111111111'; insert into storage.objects(bucket_id,name) values ('requests','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/2.pdf'); rollback;
\echo '--- authenticated قارئ: رفع مرفق (يجب الرفض)'
begin; set local role authenticated; set local test.uid='22222222-2222-2222-2222-222222222222'; insert into storage.objects(bucket_id,name) values ('requests','bbbbbbbb-bbbb-bbbb-bbbbbbbbbbbb/2.pdf'); rollback;
\echo '--- anon: رفع (يجب الرفض)'
begin; set local role anon; insert into storage.objects(bucket_id,name) values ('requests','visits/anon.jpg'); rollback;
