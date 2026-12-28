-- التراجع عن v781a
select cron.unschedule('ipc-pull');
drop function private.ipc_pull();
delete from private.ipc_config where k = 'pull_req';
do $p$ begin execute replace(pg_get_functiondef('public.counter_rows()'::regprocedure), '||(select jsonb_build_array(jsonb_build_object(''group'',''meta'',''label'',max(updated_at),''n'',0,''ord'',0)) from d)', ''); end $p$;
