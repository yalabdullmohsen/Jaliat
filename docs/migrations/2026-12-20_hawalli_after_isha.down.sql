-- End the temporary selection pause without changing previously submitted requests.
begin;
drop trigger if exists portal_new_activity_hawalli on public.requests;
drop function if exists private.portal_new_activity_hawalli_guard();
drop function if exists private.is_hawalli_gov(text);
drop function if exists private.hawalli_form_key(text);
commit;
