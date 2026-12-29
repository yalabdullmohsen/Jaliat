-- تراجع v827a
do $do$ declare d text; begin d := pg_get_functiondef('public.source_conflicts()'::regprocedure);
  execute regexp_replace(d, '  union all select ''act_coord''.*?private\.act_coord_diff\(d\) v\n', ''); end $do$;
drop function if exists public.act_coord_ok(text);
drop function if exists private.act_coord_diff(text[]);
