-- انتهاء استبدال البوابة، بلا تعديل للاعتماد أو الجدول أو الخطبة أو المكافأة.
begin;
set local lock_timeout = '3s';

create table if not exists private.substitution_expiry_config (
  singleton boolean primary key default true check (singleton),
  enabled_from date not null
);
insert into private.substitution_expiry_config(singleton, enabled_from)
values (true, (now() at time zone 'Asia/Kuwait')::date)
on conflict (singleton) do nothing;

create table if not exists private.substitution_expiry_notices (
  request_id uuid primary key,
  account_id uuid not null,
  dept text not null,
  comm text not null,
  expires_on date not null,
  scheduled_count integer not null check (scheduled_count > 0),
  created_at timestamptz not null default now()
);
create index if not exists substitution_expiry_notices_account_idx
on private.substitution_expiry_notices(account_id, expires_on desc);
alter table private.substitution_expiry_config enable row level security;
alter table private.substitution_expiry_notices enable row level security;
revoke all on private.substitution_expiry_config, private.substitution_expiry_notices from public, anon, authenticated;

-- لا يُسقِط تاريخ قديم تالف تشغيل بقية الطلبات.
create or replace function private.substitution_expiry_date(p_iso text)
returns date language plpgsql immutable strict set search_path = pg_catalog as $f$
begin
  if p_iso !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return null; end if;
  return p_iso::date;
exception when datetime_field_overflow or invalid_datetime_format then
  return null;
end
$f$;
revoke all on function private.substitution_expiry_date(text) from public, anon, authenticated;

create or replace function private.substitution_expiry_sweep(p_at timestamptz)
returns integer language plpgsql set search_path = pg_catalog as $f$
declare
  t date := (p_at at time zone 'Asia/Kuwait')::date;
  n integer;
begin
  with eligible as (
    select r.id, a.id as account_id, a.dept, a.comm, d.expires_on, s.scheduled_count
    from public.requests r
    join public.portal_accounts a on a.id::text = r.data#>>'{by,id}'
       and a.active and a.role in ('منسق','نائب')
       and a.dept = r.dept and a.comm = r.data->>'comm'
    join lateral (
      select max(w.fri) as last_friday, count(distinct w.fri)::integer as scheduled_count
      from public.khatib_swaps w
      where w.req_id = r.id and w.dept = r.dept and btrim(w.sub_name) <> ''
        and extract(dow from w.fri) = 5
    ) s on s.scheduled_count > 0
    cross join lateral (
      select greatest(s.last_friday, private.substitution_expiry_date(r.data#>>'{acts,0,to}')) as expires_on
    ) d
    cross join private.substitution_expiry_config c
    where r.status = 'معتمد' and r.data->>'src' = 'portal' and r.data->>'kind' = 'استبدال خطيب'
      and d.expires_on >= c.enabled_from and d.expires_on < t
      and not exists (select 1 from private.substitution_expiry_notices e where e.request_id = r.id)
    for update of r skip locked
  )
  insert into private.substitution_expiry_notices(request_id, account_id, dept, comm, expires_on, scheduled_count)
  select id, account_id, dept, comm, expires_on, scheduled_count from eligible
  on conflict (request_id) do nothing;
  get diagnostics n = row_count;
  return n;
end
$f$;
revoke all on function private.substitution_expiry_sweep(timestamptz) from public, anon, authenticated;

-- رسالة الحساب الذي أرسل الطلب فقط؛ لا يُمرَّر رقم حساب أو جالية من المتصفح.
create or replace function public.portal_me_substitution_expiry(p_s text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $f$
declare a public.portal_accounts;
begin
  a := public.pa_acc(p_s,false);
  if a.id is null or not coalesce(a.active,false) or coalesce(a.role,'') not in ('منسق','نائب') then
    return '[]'::jsonb;
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('no', s.no, 'expires_on', s.expires_on,
      'scheduled_count', s.scheduled_count) order by s.expires_on desc,s.no desc),'[]'::jsonb)
    from (
      select q.no, n.expires_on, n.scheduled_count
      from private.substitution_expiry_notices n
      join public.requests q on q.id = n.request_id and q.dept = a.dept and q.data->>'comm' = a.comm
        and q.data#>>'{by,id}' = a.id::text and q.data->>'src' = 'portal'
        and q.data->>'kind' = 'استبدال خطيب' and q.status = 'معتمد'
      where n.account_id = a.id and n.dept = a.dept and n.comm = a.comm
      order by n.expires_on desc,q.no desc
      limit 50
    ) s
  );
end
$f$;
revoke all on function public.portal_me_substitution_expiry(text) from public, anon, authenticated;
grant execute on function public.portal_me_substitution_expiry(text) to anon, authenticated;

-- لا تشغيل أول عند الترحيل، ولا رسائل لفترات انتهت قبل تاريخ تشغيل الميزة.
-- الحسابات والترحيل بتوقيت الكويت. المُجدول يفحص ساعةً بساعة فقط.
select cron.schedule('jaliyat-substitution-expiry', '5 * * * *',
  'select private.substitution_expiry_sweep(now())');
commit;
