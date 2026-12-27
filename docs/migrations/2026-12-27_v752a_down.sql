create or replace function public.act_edit_preview(p_req uuid) returns jsonb language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select private.act_edit_match(private.req_staff(p_req, array['تعديل', 'إيقاف'])) $f$;
drop function if exists private.act_edit_done(public.requests);
