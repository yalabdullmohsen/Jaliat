-- Roll back dependent workflow migrations first. No CASCADE.
begin;
drop function if exists public.injaz_approval_policy();
drop function if exists private.injaz_assigned_head(text);
drop function if exists private.injaz_head_required(text);
commit;
