-- تراجع permit_pdf_v2
-- يعيد القالب v1 (تُنشر معه نسخة paper.mjs السابقة)
create or replace function private.permit_pdf_key(p public.permits, p_kind text, p_assets text) returns text language sql immutable set search_path to 'pg_catalog', 'public' as
$$ select md5(concat_ws('|', 'v1', p.no, p.code, p.until, p.issued_at, p_kind, p_assets, (p.data - '{batch,coord,until_was,auto,comm}'::text[])::text)) $$;
