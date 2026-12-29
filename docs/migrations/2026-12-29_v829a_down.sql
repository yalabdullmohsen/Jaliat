-- تراجع v829a (الحارس وحده؛ نصوص الدوال في تراجع v829b)
select cron.unschedule(jobid) from cron.job where jobname = 'injaz-perf-watch';
do $down$ declare d text := pg_get_functiondef('public.health_check()'::regprocedure); a text := $a$ and key not like 'perf:%'$a$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'تراجع v829a: health_check ليس كما هو متوقع'; end if;
  execute replace(d, a, '');
end $down$;
drop function if exists private.perf_watch();
