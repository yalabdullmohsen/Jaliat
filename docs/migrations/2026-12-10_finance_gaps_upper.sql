-- v249 (2026-12-10) مراجعة مستقلة M3 + M6 جزئي. ترحيل إضافي: create or replace فقط، بلا drop ولا grant ولا تعديل RLS ولا أي سجل مالي.
-- M3) finance_gaps(): كان يفحص الأشهر بين أقدم وأحدث شهر في reward_history فقط (آخره 2026-07) فلا يرصد 2026-08..2026-11.
--     الحد الأعلى الآن: الأكبر من (آخر شهر في السجل، الشهر السابق للشهر الحالي بتوقيت الكويت).
--     الأشهر بعد آخر شهر مستورد تظهر «لم يُستورد بعد: يحتاج مراجعة» (لا «مفقود»)، ما لم تكن لها حالة في finance_month_review.
--     2026-02 يبقى «قيد المراجعة» كما هو من finance_month_review. الرادار (radar_items) ولوحة القيادة (rw_gaps) يقرآن finance_gaps() نفسها فيتطابق العدد.
-- M6 جزئي) control_room(): مفتاح 'heartbeat' من private.backup_heartbeat (آخر نسخة خارجية ناجحة، عددها الكلي و7 أيام، آخر اختبار استرجاع ونتيجته)
--     أعداد وتواريخ فقط (لا host ولا sha256). فحص الدور القائم (admin فقط) لم يتغير.
create or replace function public.finance_gaps()
 returns table(ym text, status text, note text)
 language sql stable security definer set search_path to 'public'
as $function$
  with b as (select min(h.month) lo, max(h.month) hi from reward_history h where h.dept = cur_dept()),
  lim as (select b.lo, b.hi, greatest(b.hi, to_char(date_trunc('month', (now() at time zone 'Asia/Kuwait')) - interval '1 month', 'YYYY-MM')) top from b where b.lo is not null),
  m as (select to_char(g, 'YYYY-MM') as ym, lim.hi from lim, generate_series((lim.lo || '-01')::date, (lim.top || '-01')::date, interval '1 month') g)
  select m.ym, coalesce(r.status, case when m.ym > m.hi then 'لم يُستورد بعد: يحتاج مراجعة' else 'غير محسوم: لا سجلات ولا مراجعة' end), r.note
  from m left join finance_month_review r on r.month = m.ym and r.dept = cur_dept()
  where dept_ok(cur_dept()) and my_role() is not null
    and not exists (select 1 from reward_history h where h.month = m.ym and h.dept = cur_dept())
  order by 1 $function$;

create or replace function public.control_room()
 returns jsonb
 language plpgsql stable security definer
 set search_path to 'public', 'cron'
as $function$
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
    'heartbeat', jsonb_build_object(
      'last_ok', (select max(at) from private.backup_heartbeat where kind = 'backup' and ok),
      'count', (select count(*) from private.backup_heartbeat where kind = 'backup' and ok),
      'count_7d', (select count(*) from private.backup_heartbeat where kind = 'backup' and ok and at > now() - interval '7 days'),
      'last_fail', (select max(at) from private.backup_heartbeat where kind = 'backup' and not ok),
      'restore_at', (select max(at) from private.backup_heartbeat where kind = 'restore_test'),
      'restore_ok', (select h.ok from private.backup_heartbeat h where h.kind = 'restore_test' order by h.at desc limit 1)),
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
end $function$;

-- ===== التراجع =====
-- 1) finance_gaps(): أعد التعريف السابق (الحد الأعلى = آخر شهر في السجل):
--   create or replace function public.finance_gaps() returns table(ym text, status text, note text) language sql stable security definer set search_path to 'public' as $f$
--     with b as (select min(h.month) lo, max(h.month) hi from reward_history h where h.dept = cur_dept()),
--     m as (select to_char(g, 'YYYY-MM') as ym from b, generate_series((b.lo || '-01')::date, (b.hi || '-01')::date, interval '1 month') g)
--     select m.ym, coalesce(r.status, 'غير محسوم: لا سجلات ولا مراجعة'), r.note
--     from m left join finance_month_review r on r.month = m.ym and r.dept = cur_dept()
--     where dept_ok(cur_dept()) and my_role() is not null
--       and not exists (select 1 from reward_history h where h.month = m.ym and h.dept = cur_dept())
--     order by 1 $f$;
-- 2) control_room(): أعد التعريف نفسه أعلاه بعد حذف مفتاح 'heartbeat' (الكتلة jsonb_build_object من private.backup_heartbeat) فقط.
-- لا جداول ولا صلاحيات تغيّرت؛ لا بيانات تُحذف.
