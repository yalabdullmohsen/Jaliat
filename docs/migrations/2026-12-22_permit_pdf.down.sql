-- تراجع: يوقف البناء ويزيل الدوال. الملفات والجدول ينبغي إبقاؤهما ما لم يقرر المالك حذفهما.
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule('injaz-permit-pdf'); end if; end $$;
drop function if exists private.permit_pdf_tick(), public.permit_pdf_for(text, uuid), public.permit_pdf_done(uuid, text, text, text, int, text), public.permit_pdf_next(int), private.permit_pdf_due(), private.permit_pdf_key(public.permits, text, text);
