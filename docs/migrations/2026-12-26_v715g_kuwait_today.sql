-- v715g (26/12/2026): «اليوم» بتوقيت الكويت في لوحة وثيقة ومهلها. كان بتوقيت الخادم فيتأخر يومًا بين منتصف الليل والثالثة فجرًا. لا تغيير في منطق أو صلاحية.
do $m$ declare r record; d text; begin
  for r in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f'
    and p.proname in ('sermon_info','wqx_health_tick','wqx_q_unanswered','wqx_center','wqx_q_expiring','ev_wq_doc') and p.prosrc ~ '\mcurrent_date\M' loop
    d := regexp_replace(pg_get_functiondef(r.oid), '\mcurrent_date\M', $x$((now() at time zone 'Asia/Kuwait')::date)$x$, 'g'); execute d;
  end loop;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('sermon_info','wqx_health_tick','wqx_q_unanswered','wqx_center','wqx_q_expiring','ev_wq_doc') and p.prosrc ~ '\mcurrent_date\M') then raise exception 'بقي موضع'; end if;
end $m$;
