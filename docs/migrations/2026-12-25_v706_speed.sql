-- v706: سرعة بلا تغيير في أي نتيجة.
-- 1) مقارنة الأسماء ثقيلة: تُؤخَّر بعد المرشحات الخفيفة (فحص طلب المسجّل كان 5 ثوانٍ فينقطع، صار 0.1)
alter function private.name_same(text, text) cost 10000;
alter function private.name_close(text, text) cost 1000;
-- 2) صحة النظام وغرفة المتابعة: قراءة واحدة لسجل المهام بدل قراءة لكل مهمة ولكل يوم
do $m$
declare s text; a text; b text;
begin
  s := pg_get_functiondef('public.health_summary_full_v0()'::regprocedure);
  a := $a$        'last_ok', (select max(start_time) from cron.job_run_details d where d.jobid = j.jobid and d.status = 'succeeded'),
        'last_fail', (select max(start_time) from cron.job_run_details d where d.jobid = j.jobid and d.status = 'failed'),
        'last_ms', (select round(extract(epoch from (end_time - start_time)) * 1000) from cron.job_run_details d where d.jobid = j.jobid order by start_time desc limit 1)) x
      from cron.job j) z)$a$;
  b := $b$        'last_ok', r.ok, 'last_fail', r.f, 'last_ms', r.ms) x
      from cron.job j left join (select d.jobid, max(d.start_time) filter (where d.status = 'succeeded') ok, max(d.start_time) filter (where d.status = 'failed') f,
          (array_agg(round(extract(epoch from (d.end_time - d.start_time)) * 1000) order by d.start_time desc))[1] ms
        from cron.job_run_details d group by d.jobid) r on r.jobid = j.jobid) z)$b$;
  if position(a in s) = 0 then raise exception 'health_summary_full_v0: النص تغيّر'; end if;
  execute replace(s, a, b);

  s := pg_get_functiondef('public.control_room_full_v0()'::regprocedure);
  a := $a$    'trends', (select coalesce($a$;
  b := $b$    'trends', (with det as materialized (select rd.jobid, (rd.start_time at time zone 'Asia/Kuwait')::date d, count(*) filter (where rd.status = 'succeeded')::int ok,
          count(*) filter (where rd.status <> 'succeeded' and rd.status not in ('running','starting'))::int failed, round(avg(extract(epoch from (rd.end_time - rd.start_time)) * 1000)) avg_ms
        from cron.job_run_details rd where rd.start_time >= d0::timestamp at time zone 'Asia/Kuwait' group by 1, 2)
      select coalesce($b$;
  if position(a in s) = 0 then raise exception 'control_room: trends'; end if; s := replace(s, a, b);
  a := $a$             select count(*) filter (where rd.status = 'succeeded')::int, count(*) filter (where rd.status <> 'succeeded' and rd.status not in ('running','starting'))::int,
                    round(avg(extract(epoch from (rd.end_time - rd.start_time)) * 1000))
               from cron.job_run_details rd
              where rd.jobid = j.jobid and (rd.start_time at time zone 'Asia/Kuwait')::date = g.d
                and not exists (select 1 from ops_run_daily r2 where r2.jobname = j.jobname and r2.day = g.d)
              having count(*) > 0$a$;
  b := $b$             select t.ok, t.failed, t.avg_ms from det t where t.jobid = j.jobid and t.d = g.d
                and not exists (select 1 from ops_run_daily r2 where r2.jobname = j.jobname and r2.day = g.d)$b$;
  if position(a in s) = 0 then raise exception 'control_room: days'; end if; s := replace(s, a, b);
  execute s;
end $m$;
