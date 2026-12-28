-- تراجع v776c
do $do$ declare d text := pg_get_functiondef('private.notif_settle()'::regprocedure);
  a text := $a$x.kind = 'wqx_approval' and$a$;
  b text := $b$x.kind in ('wqx_approval', 'wqx_conditional') and$b$;
begin if strpos(d, a) = 0 then raise exception 'v776c down: النص المتوقع غير موجود'; end if; execute replace(d, a, b); end $do$;
