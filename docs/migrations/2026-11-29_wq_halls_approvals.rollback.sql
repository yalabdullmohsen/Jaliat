-- تراجع 2026-11-29_wq_halls_approvals.sql: يعيد حالات حجوزات وثيقة والمراجعة ودالة wq_hall_sync والقيد كما كانت قبله.
select set_config('jl.halls_backfill', '1', true);
delete from public.bookings b where b.data->>'src' = 'watheqa' and not exists (select 1 from public.jl_halls_bk_20261129 k where k.id = b.id);
update public.bookings b set status = k.status, t_from = k.t_from, t_to = k.t_to, data = k.data, updated_at = k.updated_at
  from public.jl_halls_bk_20261129 k where k.id = b.id and b.data->>'src' = 'watheqa';
delete from public.watheqa_hall_review;
insert into public.watheqa_hall_review select * from public.jl_halls_rev_20261129;
do $r$ begin execute (select def from public.jl_halls_fn_20261129 where fn = 'wq_hall_sync'); end $r$;
alter table public.bookings drop constraint bookings_no_overlap;
alter table public.bookings add constraint bookings_no_overlap exclude using gist
  (hall with =, day with =, tsrange('2000-01-01'::date + t_from, '2000-01-01'::date + t_to) with &&) where (status <> 'ملغى');
drop function if exists public.wq_hall_today();
-- جداول النسخة الاحتياطية تبقى؛ تُحذف يدويًا بعد التأكد.
