-- تراجع v826b
do $do$ declare d text; n text; begin d := pg_get_functiondef('public.portal_me(text)'::regprocedure); n := regexp_replace(d, '\n[^\n]*-- v826b(?=\n)', ''); if n = d then return; end if; execute n; end $do$;
drop function if exists private.approval_rows(text, text, text);
