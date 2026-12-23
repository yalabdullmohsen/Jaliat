-- حذف جدولي نقل ملف قديم بموافقة المالك 23/12/2026 (9:01 ص). نسخة احتياطية كاملة في private.dropped_20261223 قبل الحذف.
create table private.dropped_20261223 as
  select '_si_payload'::text tbl, count(*)::int n, jsonb_agg(to_jsonb(x)) data from public._si_payload x
  union all select 'sig_tmp', count(*)::int, jsonb_agg(to_jsonb(x)) from public.sig_tmp x;
alter table private.dropped_20261223 enable row level security;
revoke all on private.dropped_20261223 from public, anon, authenticated;
drop table public._si_payload;
drop table public.sig_tmp;
