-- Restore prior circular trigger path. Keep backward-compatible Edge source deployed.
begin;
CREATE OR REPLACE FUNCTION public.ev_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a record; c text; circ boolean := new.kind in ('تعميم', 'توجيه'); begin perform public.jl_row_dept(to_jsonb(new));
  if not (circ and new.aud = 'portal') then
    for a in select id from profiles where active and public.jl_rcpt(dept) and id <> new.issued_by loop
      if circ then perform notify(a.id, 'decision_new', 'تعميم جديد من ' || who(new.issued_by), new.title, '#circ:' || new.id);
      else perform notify(a.id, 'decision_new', '📜 قرار جديد من ' || who(new.issued_by) || ' (ق-' || new.no || ')', new.title, '#dec:' || new.id); end if;
    end loop; end if;
  if circ and new.aud <> 'staff' then
    for c in select distinct p.comm from portal_accounts p where p.active and p.dept = new.dept and p.comm is not null loop perform portal_notify(c, 'تعميم جديد من القسم', new.title); end loop; end if;
  if new.rec_id is not null then update recommendations set decision_id = new.id where id = new.rec_id; end if;
  return null; end $function$;
drop function if exists private.portal_notify_circular(uuid,text);
commit;
