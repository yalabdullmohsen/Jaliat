-- تراجع JL-PIN: يعيد staff_portal_inbox إلى نسخة JL-LINK، ويحذف الدالتين وجدول طلبات الرقم السري.
-- الأرقام السرية التي عيّنها الموظفون تبقى كما هي.

begin;
create or replace function public.staff_portal_inbox() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare td date := (now() at time zone 'Asia/Kuwait')::date;
begin
  if my_role() is null or not dept_ok('com_m') then raise exception 'غير مصرح'; end if;
  return (select coalesce(jsonb_agg(x order by x->>'at'), '[]') from (
    select jsonb_build_object('k', 'signup', 'id', g.id, 'comm', coalesce(g.comm, g.comm_new), 'who', g.name, 'pk', coalesce(md5(nullif(g.civil, '')), 'id:' || g.id), 'at', g.created_at,
      'sum', jsonb_build_object('kind', coalesce(g.kind, 'new'), 'new_comm', g.comm is null, 'lang', g.lang)) x
      from portal_signups g where g.status = 'pending'
    union all
    select jsonb_build_object('k', 'profile', 'id', q.id, 'comm', q.comm, 'who', a.name, 'pk', coalesce(md5(nullif(a.civil, '')), 'id:' || a.id), 'at', q.created_at,
      'sum', jsonb_build_object('khatib', q.khatib, 'ch', (select coalesce(jsonb_agg(jsonb_build_object('f', k,
        'from', case when k in ('civil', 'iban') then pa_mask(q.old_data->>k) else q.old_data->>k end,
        'to', case when k in ('civil', 'iban') then pa_mask(q.new_data->>k) else q.new_data->>k end)), '[]') from jsonb_object_keys(q.new_data) k)))
      from portal_profile_requests q join portal_accounts a on a.id = q.account_id where q.status = 'pending'
    union all
    select jsonb_build_object('k', 'request', 'id', r.id, 'no', r.no, 'comm', r.data->>'comm', 'who', coalesce(r.data->'by'->>'name', r.data->>'coord'),
      'pk', coalesce((select md5(pa.civil) from portal_accounts pa where pa.id::text = r.data->'by'->>'id'), 'c:' || coalesce(r.data->>'comm', '')), 'at', r.created_at,
      'sum', jsonb_build_object('kind', r.data->>'kind', 'subj', r.data->>'subj', 'status', r.status, 'renew_of', nullif(r.data->>'renew_of', '')))
      from requests r where r.data->>'src' = 'portal' and r.status not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى')
    union all
    select jsonb_build_object('k', 'renew', 'id', ra.doc_no, 'comm', ra.comm, 'who', null, 'pk', 'c:' || coalesce(ra.comm, ''), 'at', ra.at, 'due', d->>'end',
      'sum', jsonb_build_object('doc', ra.doc_no, 'end', d->>'end'))
      from renew_answers ra join lateral (select x d from refs rf, jsonb_array_elements(rf.data->'list') x where rf.id = 'docs' and x->>'no' = ra.doc_no limit 1) dd on true
      where ra.answer = 'نعم' and coalesce(d->>'end', '9999') >= to_char(td - 30, 'YYYY-MM-DD') and pa_renew_req(ra.doc_no) is null
    union all
    select jsonb_build_object('k', 'sreport', 'id', s.id, 'comm', s.comm, 'who', s.coord, 'pk', 'c:' || coalesce(s.comm, ''), 'at', s.created_at,
      'sum', jsonb_build_object('kind', s.kind, 'khatib', s.khatib, 'mosque', s.mosque, 'day', s.day, 'title', s.title))
      from sermon_reports s where s.status = 'جديد'
    union all
    select jsonb_build_object('k', 'creport', 'id', c.id, 'comm', c.comm, 'who', c.coord, 'pk', 'c:' || coalesce(c.comm, ''), 'at', c.created_at,
      'sum', jsonb_build_object('period', c.period))
      from coord_reports c where c.seen_at is null and c.created_at > now() - interval '120 days'
  ) t);
end $f$;
revoke all on function public.staff_portal_inbox() from public, anon, authenticated;
grant execute on function public.staff_portal_inbox() to authenticated;
drop function if exists public.staff_portal_set_pin(uuid, text);
drop function if exists public.portal_pin_forgot(text, text);
drop table if exists public.portal_pin_requests;
commit;
