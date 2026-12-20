-- Reverts only the linked hall approval migration. Existing data is never rewritten.
-- Restores the prior booking/request workflow; coordinate reverting the matching JS.
-- Execute as part of an authorized rollback, not while new frontend traffic is active.
begin;
drop trigger if exists a10_injaz_hall_request_guard on public.requests;
drop trigger if exists a10_injaz_hall_booking_guard on public.bookings;
drop trigger if exists hall_bk_sync on public.bookings;
CREATE OR REPLACE FUNCTION public.hall_bk_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare h text; w text; ok boolean := new.status = 'مؤكد';
begin
  if new.status is not distinct from old.status or new.data->>'src' is distinct from 'portal' or nullif(new.data->>'req', '') is null or new.status not in ('مؤكد', 'ملغى') then return null; end if;
  h := coalesce((select data->'hall'->>'name' from requests where no::text = new.data->>'req' and dept = new.dept and data->>'src' = 'portal' limit 1), (select name || '، ' || venue from halls where id = new.hall), new.hall);
  w := to_char(new.day, 'DD/MM/YYYY') || ' من ' || replace(replace(to_char('2000-01-01'::date + new.t_from, 'FMHH12:MI AM'), 'AM', 'ص'), 'PM', 'م') || ' إلى ' || replace(replace(to_char('2000-01-01'::date + new.t_to, 'FMHH12:MI AM'), 'AM', 'ص'), 'PM', 'م');
  update requests set status = case when ok then 'معتمد' else 'مرفوض' end, updated_at = now(),
      data = data || jsonb_build_object('reply', case when ok then 'تم تأكيد حجز ' || h || ' بتاريخ ' || w || '.' else 'نعتذر عن حجز ' || h || ' في الموعد المطلوب. يمكنكم اختيار موعد آخر.' end)
   where no::text = new.data->>'req' and dept = new.dept and data->>'kind' = 'حجز قاعة' and data->>'src' = 'portal'
     and status is distinct from (case when ok then 'معتمد' else 'مرفوض' end) and status <> 'ملغى';
  return null;
end $function$;

CREATE OR REPLACE FUNCTION public.hall_req_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.status is not distinct from old.status or new.data->>'kind' is distinct from 'حجز قاعة' or new.data->>'src' is distinct from 'portal' then return null; end if;
  if new.status in ('معتمد', 'مرفوض', 'ملغى') then
    update bookings set status = case new.status when 'معتمد' then 'مؤكد' else 'ملغى' end, updated_at = now()
     where data->>'src' = 'portal' and data->>'req' = new.no::text and dept = new.dept and status = 'طلب بلا موافقة';
  end if;
  return null;
end $function$;
create trigger hall_bk_sync after update of status on public.bookings
for each row execute function public.hall_bk_sync();
drop function if exists private.injaz_hall_request_guard();
drop function if exists private.injaz_hall_booking_guard();
drop function if exists private.injaz_hall_actor(text,text);
commit;
