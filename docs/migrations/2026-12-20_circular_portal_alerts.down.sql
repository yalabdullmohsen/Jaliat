-- Stop portal alerts safely while keeping previously created receipt data private.
begin;
drop trigger if exists portal_circular_enqueue on public.decisions;
drop function if exists private.portal_circular_enqueue();
drop function if exists public.portal_me_circular_alerts(text);
drop function if exists public.portal_circular_alert_read(text,uuid);
commit;
