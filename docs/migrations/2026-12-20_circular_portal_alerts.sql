-- Unread portal alerts from publication onward, never from drafts or historical backfill.
begin;
set local lock_timeout='3s';
create table if not exists private.portal_circular_alerts (
  decision_id uuid not null references public.decisions(id) on delete cascade,
  account_id uuid not null references public.portal_accounts(id) on delete cascade,
  dept text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  primary key(decision_id,account_id)
);
create index if not exists portal_circular_alerts_account_unread on private.portal_circular_alerts(account_id,dept,created_at desc) where read_at is null;
alter table private.portal_circular_alerts enable row level security;
revoke all on private.portal_circular_alerts from public,anon,authenticated;

create or replace function private.portal_circular_enqueue()
returns trigger language plpgsql security definer set search_path=pg_catalog,public as $f$
begin
  if new.cancelled is true or new.dept is null or new.aud not in ('all','portal') or new.aud is null
     or new.kind not in ('تعميم','توجيه') or new.kind is null
  then return null; end if;
  insert into private.portal_circular_alerts(decision_id,account_id,dept)
    select new.id,a.id,new.dept from public.portal_accounts a
    where a.dept=new.dept and a.active and a.role in ('منسق','نائب')
  on conflict(decision_id,account_id) do nothing;
  return null;
end
$f$;
revoke all on function private.portal_circular_enqueue() from public,anon,authenticated;
drop trigger if exists portal_circular_enqueue on public.decisions;
create trigger portal_circular_enqueue after insert on public.decisions for each row execute function private.portal_circular_enqueue();

create or replace function public.portal_me_circular_alerts(p_s text)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public as $f$
declare a public.portal_accounts;
begin
  a:=public.pa_acc(p_s,false);
  if a.id is null or not coalesce(a.active,false) or coalesce(a.role,'') not in ('منسق','نائب') then return '[]'::jsonb; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'no',x.no,'title',x.title,'at',x.issued_at)
             order by x.issued_at desc,x.id desc),'[]'::jsonb)
    from (
      select d.id,d.no,d.title,d.issued_at
      from private.portal_circular_alerts c join public.decisions d on d.id=c.decision_id and d.dept=a.dept
      where c.account_id=a.id and c.dept=a.dept and c.read_at is null
        and d.aud in ('all','portal') and d.kind in ('تعميم','توجيه') and not coalesce(d.cancelled,false)
      order by d.issued_at desc,d.id desc limit 30
    ) x
  );
end
$f$;
revoke all on function public.portal_me_circular_alerts(text) from public,anon,authenticated;
grant execute on function public.portal_me_circular_alerts(text) to anon,authenticated;

create or replace function public.portal_circular_alert_read(p_s text,p_id uuid)
returns boolean language plpgsql security definer set search_path=pg_catalog,public as $f$
declare a public.portal_accounts;
begin
  a:=public.pa_acc(p_s,false);
  if a.id is null or p_id is null or not coalesce(a.active,false) or coalesce(a.role,'') not in ('منسق','نائب') then return false; end if;
  update private.portal_circular_alerts c set read_at=now()
    from public.decisions d
    where d.id=p_id and d.dept=a.dept and d.aud in ('all','portal') and d.kind in ('تعميم','توجيه') and not coalesce(d.cancelled,false)
      and c.decision_id=d.id and c.account_id=a.id and c.dept=a.dept and c.read_at is null;
  return found;
end
$f$;
revoke all on function public.portal_circular_alert_read(text,uuid) from public,anon,authenticated;
grant execute on function public.portal_circular_alert_read(text,uuid) to anon,authenticated;
commit;
