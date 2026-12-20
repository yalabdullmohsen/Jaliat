-- Apply only after the backward-compatible portal-push Edge code has been deployed.
begin;
set local lock_timeout='3s';
create or replace function private.portal_notify_circular(p_id uuid,p_dept text)
returns void language plpgsql security definer set search_path=pg_catalog,public,net as $f$
declare x text;
begin
 if not exists (select 1 from public.decisions d where d.id=p_id and d.dept=p_dept and not coalesce(d.cancelled,false)
      and d.kind in ('تعميم','توجيه') and d.aud in ('portal','all')) then return; end if;
 if not exists (select 1 from public.portal_push s join public.portal_accounts a on a.id=s.account_id
       where s.dept=p_dept and a.dept=p_dept and a.active and a.role in ('منسق','نائب')) then return; end if;
 select v into x from public.app_secrets where k='hook';
 if nullif(x,'') is null then raise warning 'circular device push not configured'; return; end if;
 begin
  perform net.http_post(url := 'https://nybuospfwbbtejvjivhd.supabase.co/functions/v1/portal-push',
    body := jsonb_build_object('mode','circular','circular_id',p_id),
    headers := jsonb_build_object('Content-Type','application/json','x-hook',x));
 exception when others then
  raise warning 'circular device push could not be queued';
 end;
end
$f$;
revoke all on function private.portal_notify_circular(uuid,text) from public,anon,authenticated;
do $f$ begin
 if strpos(pg_get_functiondef('public.ev_decision()'::regprocedure), 'perform portal_notify(c,')=0
    and strpos(pg_get_functiondef('public.ev_decision()'::regprocedure), 'perform private.portal_notify_circular(new.id, new.dept)')=0 then
    raise exception 'unexpected ev_decision definition; reconcile trigger first';
 end if;
end $f$;
CREATE OR REPLACE FUNCTION public.ev_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a record; circ boolean := new.kind in ('تعميم', 'توجيه'); begin perform public.jl_row_dept(to_jsonb(new));
  if not (circ and new.aud = 'portal') then
    for a in select id from profiles where active and public.jl_rcpt(dept) and id <> new.issued_by loop
      if circ then perform notify(a.id, 'decision_new', 'تعميم جديد من ' || who(new.issued_by), new.title, '#circ:' || new.id);
      else perform notify(a.id, 'decision_new', '📜 قرار جديد من ' || who(new.issued_by) || ' (ق-' || new.no || ')', new.title, '#dec:' || new.id); end if;
    end loop; end if;
  if circ and new.aud <> 'staff' then
    perform private.portal_notify_circular(new.id, new.dept); end if;
  if new.rec_id is not null then update recommendations set decision_id = new.id where id = new.rec_id; end if;
  return null; end $function$;
commit;
