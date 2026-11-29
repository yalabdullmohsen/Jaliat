-- تراجع 2026-11-29_sermon_reports.sql: يزيل مهمة التذكير والدوال الجديدة. لا يمس أي جدول أو دالة قائمة.
-- الجدول sermon_reports لا يُحذف هنا كي لا تضيع تقارير أُرسلت؛ يُحذف يدويًا بعد أخذ نسخة إن أُريد:
--   create table public.sermon_reports_bk as select * from public.sermon_reports; drop table public.sermon_reports;
select cron.unschedule('portal-sreport-remind') where exists (select 1 from cron.job where jobname = 'portal-sreport-remind');
drop function if exists public.portal_sreport_remind();
drop function if exists public.staff_sreport_review(bigint, text, text);
drop function if exists public.staff_sreports(text);
drop function if exists public.portal_me_sreport(text, jsonb);
drop function if exists public.portal_me_sreport_ctx(text);
drop function if exists public.sr_int(jsonb, text, int, int, text);
drop function if exists public.sr_items(jsonb);
drop function if exists public.sr_civil_ok(text);
