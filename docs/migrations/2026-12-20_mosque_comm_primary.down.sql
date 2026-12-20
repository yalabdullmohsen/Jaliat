-- Disable assignment access while preserving saved links for safe redeployment.
begin;
drop function if exists public.portal_me_mosque_affiliations(text);
drop function if exists public.mosque_comm_set(text,uuid,text);
drop function if exists public.mosque_comm_list();
commit;
