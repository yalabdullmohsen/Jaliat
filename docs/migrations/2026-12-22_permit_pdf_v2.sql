-- permit_pdf_v2 (أمر يوسف 22/12/2026): الدرس الأسبوعي والشهري بلا «التاريخ» في ورقة التصريح.
-- رفع إصدار القالب v1 إلى v2 يعيد بناء كل الملفات من الدالة permit-pdf، والمسار السابق يبقى في history.
create or replace function private.permit_pdf_key(p public.permits, p_kind text, p_assets text) returns text language sql immutable set search_path to 'pg_catalog', 'public' as
$$ select md5(concat_ws('|', 'v2', p.no, p.code, p.until, p.issued_at, p_kind, p_assets, (p.data - '{batch,coord,until_was,auto,comm}'::text[])::text)) $$;
