-- تراجع v779b
do $do$ declare d text := pg_get_functiondef('public.wqx_rules()'::regprocedure);
begin execute replace(d, '|ليس لدي[^ ]* (اي )?مانع|^ *تم التجديد|', '|'); end $do$;
