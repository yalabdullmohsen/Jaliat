-- تراجع v831a
do $$ begin
  if strpos(pg_get_functiondef('private.minute_tick()'::regprocedure), 'late_replies_keep') > 0 then
    execute replace(pg_get_functiondef('private.minute_tick()'::regprocedure), $q$, 'select private.late_replies_keep()'$q$, ''); end if; end $$;
do $$ begin
  if to_regprocedure('private.permit_late_replies_now(text[])') is not null then
    drop function private.permit_late_replies(text[]); alter function private.permit_late_replies_now(text[]) rename to permit_late_replies; end if; end $$;
drop function if exists private.late_replies_keep(); drop function if exists private.late_replies_fp(text);
drop table if exists private.late_replies_memo;
