-- تراجع: يوقف الإصدار التلقائي ويزيل دواله. التصاريح الصادرة وسجل permit_auto يبقيان.
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule('injaz-permit-auto'); end if; end $$;
update public.settings set value = value || '{"on":false}' where key = 'permit_auto';
drop function if exists public.permit_auto_decide(bigint, boolean); drop function if exists public.permit_auto_run(); drop function if exists private.permit_auto_reply(text, text, uuid);
drop function if exists private.permit_auto_issue(public.acts, public.watheqa_docs, public.watheqa_docs, date, date, text, uuid); drop function if exists private.permit_auto_cfg(); drop function if exists private.pa_match(text, text, text, int[], text);
drop function if exists private.pa_rows(text); drop function if exists private.pa_int_days(jsonb); drop function if exists private.pa_days(text); drop function if exists private.pa_cmp(text); drop function if exists public.permit_verdict(text);
