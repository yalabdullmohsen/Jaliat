-- v839b: jlm_staff_portal_decide تعمل بدور jl_portal الذي لا يصل إلى مخطط private، فتقرأ الصفة من دالتين له وحده
create or replace function public.jlm_coord_role(p_comm text, p_phone text) returns text
 language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$ select private.coord_role('com_m', p_comm, p_phone) $f$;
create or replace function public.jlm_coord_elsewhere(p_comm text, p_phone text) returns text
 language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$ select private.coord_elsewhere('com_m', p_comm, p_phone) $f$;
revoke all on function public.jlm_coord_role(text, text), public.jlm_coord_elsewhere(text, text) from public, anon, authenticated, service_role;
grant execute on function public.jlm_coord_role(text, text), public.jlm_coord_elsewhere(text, text) to jl_portal;
do $do$ declare d text := pg_get_functiondef('public.jlm_staff_portal_decide(uuid,boolean,text,text)'::regprocedure); begin
  d := replace(replace(d, $a$private.coord_elsewhere('com_m', $a$, 'public.jlm_coord_elsewhere('), $a$private.coord_role('com_m', $a$, 'public.jlm_coord_role('); execute d;
  if pg_get_functiondef('public.jlm_staff_portal_decide(uuid,boolean,text,text)'::regprocedure) ~ 'private\.coord_' then raise exception 'لم يكتمل v839b'; end if; end $do$;
