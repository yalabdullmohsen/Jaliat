-- Disable direct clearing without undoing any applied correction or touching archival history.
begin;
drop function if exists public.sermon_clear_now(bigint,timestamptz,text);
commit;
