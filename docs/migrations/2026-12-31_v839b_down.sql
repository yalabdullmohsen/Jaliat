-- تراجع v839b: يُشغَّل قبل تراجع v839a مباشرة
do $do$ declare d text := pg_get_functiondef('public.jlm_staff_portal_decide(uuid,boolean,text,text)'::regprocedure); begin
  execute replace(replace(d, 'public.jlm_coord_elsewhere(', $a$private.coord_elsewhere('com_m', $a$), 'public.jlm_coord_role(', $a$private.coord_role('com_m', $a$); end $do$;
drop function if exists public.jlm_coord_role(text, text); drop function if exists public.jlm_coord_elsewhere(text, text);
