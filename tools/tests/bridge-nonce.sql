-- حماية الإعادة على الخادم للمسار بجلسة المستخدم (الجسر 2.8): قاعدة محلية فيها B12 1.0.1. معاملة تُلغى.
\pset tuples_only on
\pset format unaligned
begin;
create function pg_temp.e(q text) returns text language plpgsql as $$ declare v text; begin execute q into v; return 'OK'; exception when others then return 'ERR ' || sqlstate; end $$;
create temp table d as select jsonb_build_array(jsonb_build_object('id', '7899001', 'no', '2026-9901', 'subj', 'طلب درس للجالية', 'body', 'نص', 'row', jsonb_build_array('', '', 'طلب درس للجالية', '2026-9901', 'وارد', 'جهة', '2026/12/10', '2026/12/10 09:00', ''))) j;
select case when pg_temp.e($$select public.wqx_ingest_raw((select j from d), 'user', 'com_m', 'c5a7e48a-fa02-4ef2-a350-2434a78de69b', 'n0123456789abcdef0123456789abcdef0123456789abcdef', now())::text$$) = 'OK' then 'PASS' else 'FAIL' end || '|الطلب الأول برقم فريد يُقبل';
select case when pg_temp.e($$select public.wqx_ingest_raw((select j from d), 'user', 'com_m', 'c5a7e48a-fa02-4ef2-a350-2434a78de69b', 'n0123456789abcdef0123456789abcdef0123456789abcdef', now())::text$$) = 'ERR 22023' then 'PASS' else 'FAIL' end || '|إعادة الرقم نفسه تُرفض 22023 (الدالة ترد 409)';
select case when pg_temp.e($$select public.wqx_ingest_raw((select j from d), 'user', 'com_m', 'c5a7e48a-fa02-4ef2-a350-2434a78de69b', 'zz0123456789abcdef0123456789abcdef0123456789abcde', now() - interval '10 minutes')::text$$) = 'ERR 22023' then 'PASS' else 'FAIL' end || '|طابع أقدم من 5 دقائق يُرفض';
select case when pg_temp.e($$select public.wqx_ingest_raw((select j from d), 'user', 'com_m', 'c5a7e48a-fa02-4ef2-a350-2434a78de69b', 'yy0123456789abcdef0123456789abcdef0123456789abcde', now())::text$$) = 'OK' then 'PASS' else 'FAIL' end || '|رقم فريد جديد يُقبل';
select case when pg_temp.e($$select public.wqx_ingest_raw((select j from d), 'user', 'com_m', 'c5a7e48a-fa02-4ef2-a350-2434a78de69b', null, null)::text$$) = 'OK' then 'PASS' else 'FAIL' end || '|الجسر القديم 2.7 (بلا رقم) ما زال يُقبل في مسار المستخدم';
rollback;
