-- 2026-12-10 (v233، المسار K): غرفة التحكم للمدير — دالة قراءة فقط control_room().
-- security definer (مثل health_summary) لأن cron.job_run_details وحجوم الجداول لا تُقرأ بصلاحية المستخدم؛ تفحص الدور admin أولًا.
-- تعيد أعدادًا ومقاييس وأوقاتًا فقط: لا بيانات شخصية، ولا محتوى نسخ احتياطية، ورسائل الأخطاء مقنّعة (الأرقام والنصوص المقتبسة) ومقصوصة.
-- لا تعدّل أي مهمة cron ولا تحذف شيئًا ولا تمس health_check/health_summary.
-- الأقسام: trends (14 يومًا لكل مهمة من ops_run_daily + اليوم الجاري من السجل الحي)، incidents (فشل cron مجمّع بالمهمة ونمط الرسالة 30 يومًا + أحداث health_events)،
--   backup، integrations (counter-ingest، ipc-forward، مزامنة وثيقة)، sizes (الجداول الأساسية)، cleanup (آخر سجلات ops_cleanup_log).
--
-- التراجع:
--   drop function if exists public.control_room();
--   drop function if exists public.cr_err_norm(text);
--   drop function if exists public.cr_err_cause(text);

create or replace function public.cr_err_norm(p text) returns text
language sql immutable set search_path = public as $$
  select left(regexp_replace(regexp_replace(regexp_replace(coalesce(p, ''),
    '"[^"]*"|''[^'']*''', '«…»', 'g'),   -- نصوص مقتبسة (قد تحمل قيمًا)
    '[0-9]+', 'N', 'g'),                  -- أرقام ومعرّفات
    '\s+', ' ', 'g'), 140) $$;

create or replace function public.cr_err_cause(p text) returns text
language sql immutable set search_path = public as $$
  select case
    when p is null or p = '' then 'غير معروف'
    when p ~* 'timeout|timed out|statement_timeout|canceling statement|مهلة' then 'انتهاء المهلة'
    when p ~* 'permission denied|42501|forbidden|not allowed|للمدير' then 'صلاحيات'
    when p ~* 'deadlock|lock|could not obtain' then 'تعارض أقفال'
    when p ~* 'does not exist|undefined|42P01|42883|42703' then 'كائن مفقود بعد تعديل'
    when p ~* 'connection|network|ECONN|fetch failed|could not connect|http|اتصال|الشبكة' then 'اتصال/شبكة'
    when p ~* 'duplicate key|unique|violates|constraint|23505|23503|23502' then 'تعارض بيانات'
    when p ~* 'out of memory|disk|space' then 'موارد الخادم'
    when p ~* 'job startup timeout|server closed' then 'تعطل مؤقت في الخادم'
    else 'خطأ تنفيذ' end $$;

create or replace function public.control_room() returns jsonb
language plpgsql stable security definer set search_path = public, cron as $$
declare d0 date := (now() at time zone 'Asia/Kuwait')::date - 13;
begin
  if coalesce(my_role(), '') <> 'admin' then raise exception 'للمدير فقط' using errcode = '42501'; end if;
  return jsonb_build_object(
    'trends', (select coalesce(jsonb_agg(jsonb_build_object('job', jn, 'schedule', sch, 'days', days) order by jn), '[]') from (
      select j.jobname jn, j.schedule sch,
        (select jsonb_agg(jsonb_build_object('d', g.d, 'ok', coalesce(x.ok, 0), 'f', coalesce(x.failed, 0), 'ms', x.avg_ms) order by g.d)
           from (select d0 + k d from generate_series(0, 13) k) g
           left join lateral (
             select r.ok, r.failed, round(r.avg_ms) avg_ms from ops_run_daily r where r.jobname = j.jobname and r.day = g.d
             union all
             select count(*) filter (where rd.status = 'succeeded')::int, count(*) filter (where rd.status <> 'succeeded' and rd.status not in ('running','starting'))::int,
                    round(avg(extract(epoch from (rd.end_time - rd.start_time)) * 1000))
               from cron.job_run_details rd
              where rd.jobid = j.jobid and (rd.start_time at time zone 'Asia/Kuwait')::date = g.d
                and not exists (select 1 from ops_run_daily r2 where r2.jobname = j.jobname and r2.day = g.d)
              having count(*) > 0
             limit 1) x on true) days
      from cron.job j) t),
    'incidents', jsonb_build_object(
      'cron', (select coalesce(jsonb_agg(to_jsonb(i) order by i.last_seen desc), '[]') from (
        select j.jobname job, cr_err_norm(rd.return_message) pattern, cr_err_cause(rd.return_message) cause,
               count(*)::int hits, min(rd.start_time) first_seen, max(rd.start_time) last_seen,
               (max(rd.start_time) > coalesce((select max(s.start_time) from cron.job_run_details s where s.jobid = rd.jobid and s.status = 'succeeded'), '-infinity')) open
          from cron.job_run_details rd left join cron.job j on j.jobid = rd.jobid
         where rd.status = 'failed' and rd.start_time > now() - interval '30 days'
         group by j.jobname, rd.jobid, cr_err_norm(rd.return_message), cr_err_cause(rd.return_message)
         order by max(rd.start_time) desc limit 40) i),
      'health', (select coalesce(jsonb_agg(jsonb_build_object('source', e.source, 'severity', e.severity, 'pattern', cr_err_norm(e.message),
                   'cause', cr_err_cause(e.message), 'hits', e.hits, 'first_seen', e.first_seen, 'last_seen', e.last_seen, 'open', e.status = 'مفتوح') order by e.last_seen desc), '[]')
                 from (select * from health_events where status = 'مفتوح' or last_seen > now() - interval '30 days' order by last_seen desc limit 40) e)),
    'backup', jsonb_build_object(
      'last_ok', (select max(at) from backups),
      'count_7d', (select count(*) from backups where at > now() - interval '7 days'),
      'kept', (select count(*) from backups),
      'dept_last_ok', (select max(at) from dept_backups),
      'dept_count_1d', (select count(distinct dept) from dept_backups where at > now() - interval '26 hours'),
      'bytes', (select pg_total_relation_size('public.backups') + pg_total_relation_size('public.dept_backups')),
      'job_last_fail', (select max(rd.start_time) from cron.job_run_details rd join cron.job j using (jobid) where j.jobname in ('jaliyat-daily-backup','jaliyat-dept-backup') and rd.status = 'failed')),
    'integrations', jsonb_build_array(
      jsonb_build_object('key', 'counter-ingest', 'last', (select max(updated_at) from counter_docs),
        'n_1d', (select count(*) from counter_docs where updated_at > now() - interval '1 day'),
        'n_7d', (select count(*) from counter_docs where updated_at > now() - interval '7 days'), 'fail_7d', null, 'last_fail', null),
      jsonb_build_object('key', 'ipc-forward', 'last', (select max(sent_at) from ipc_deliveries),
        'n_1d', (select count(*) from ipc_deliveries where sent_at > now() - interval '1 day'),
        'n_7d', (select count(*) from ipc_deliveries where sent_at > now() - interval '7 days'),
        'fail_7d', (select count(*) from ipc_deliveries where sent_at > now() - interval '7 days' and (http is null or http not between 200 and 299)),
        'last_fail', (select max(sent_at) from ipc_deliveries where http is null or http not between 200 and 299)),
      jsonb_build_object('key', 'watheqa-sync', 'last', (select max(synced_at) from watheqa_docs),
        'n_1d', (select count(*) from watheqa_sync_requests where requested_at > now() - interval '1 day'),
        'n_7d', (select count(*) from watheqa_sync_requests where requested_at > now() - interval '7 days'),
        'fail_7d', (select count(*) from watheqa_sync_requests where requested_at > now() - interval '7 days' and (error is not null or status in ('failed','error'))),
        'last_fail', (select max(coalesce(finished_at, requested_at)) from watheqa_sync_requests where error is not null or status in ('failed','error')),
        'stale', (select count(*) from watheqa_sync_requests where status in ('pending','running') and requested_at < now() - interval '15 minutes'),
        'cause', (select cr_err_cause(error) from watheqa_sync_requests where error is not null order by requested_at desc limit 1))),
    'sizes', (select coalesce(jsonb_agg(jsonb_build_object('t', c.relname, 'rows', greatest(c.reltuples, 0)::bigint, 'bytes', pg_total_relation_size(c.oid)) order by pg_total_relation_size(c.oid) desc), '[]')
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and c.relname = any (array['acts','sermons','permits','bookings','tasks','khatibs','notifications','audit',
       'watheqa_docs','counter_docs','backups','dept_backups','page_views','reward_history','ops_run_daily','health_events'])),
    'db_bytes', pg_database_size(current_database()),
    'cleanup', (select coalesce(jsonb_agg(jsonb_build_object('at', at, 'target', target, 'rule', rule, 'deleted', deleted, 'skipped_open', skipped_open) order by at desc), '[]')
      from (select * from ops_cleanup_log order by at desc limit 10) l),
    'checked_at', now());
end $$;

revoke all on function public.control_room() from public, anon;
grant execute on function public.control_room() to authenticated;
