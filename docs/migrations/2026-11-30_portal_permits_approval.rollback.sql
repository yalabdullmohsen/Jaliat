-- تراجع 2026-11-30_portal_permits_approval.sql: يحذف الدالتين الجديدتين فقط (لا جداول ولا بيانات).
drop function if exists public.portal_me_approval(text, text);
drop function if exists public.portal_me_permits(text);
