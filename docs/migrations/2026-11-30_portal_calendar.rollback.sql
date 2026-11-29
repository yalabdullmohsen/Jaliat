-- تراجع 2026-11-30_portal_calendar.sql: يحذف الدالة الجديدة فقط (لا جداول ولا بيانات).
drop function if exists public.portal_me_calendar(text);
