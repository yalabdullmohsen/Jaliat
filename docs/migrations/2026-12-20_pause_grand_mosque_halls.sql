-- توقف حجوزات قاعات المسجد الكبير حتى إشعار آخر؛ لا تعديل ولا إلغاء لأي حجز قائم.
begin;
set local lock_timeout = '3s';

create or replace function private.guard_grand_mosque_booking() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  if not coalesce(new.hall in ('gm-women','gm-hall','gm-admin'),false)
     or new.status in ('ملغى','منتهٍ')
     or new.day < (now() at time zone 'Asia/Kuwait')::date then return new; end if;
  if tg_op = 'UPDATE' then
    if (new.hall,new.day,new.t_from,new.t_to,new.status)
       is not distinct from (old.hall,old.day,old.t_from,old.t_to,old.status) then
      return new; -- تعديل الملاحظات لا يفتح حجزًا جديدًا.
    end if;
  end if;
  raise exception 'حجز قاعات المسجد الكبير موقوف مؤقتًا حتى إشعار آخر.' using errcode = 'P0001';
end $$;

create or replace function private.guard_grand_mosque_request() returns trigger
language plpgsql set search_path = pg_catalog as $$
declare h jsonb := new.data->'hall';
begin
  if new.data->>'kind' is distinct from 'حجز قاعة'
     or not coalesce(coalesce(h->>'id',h->>'key',h->>'hall') in ('gm-women','gm-hall','gm-admin'),false)
     or new.status in ('مرفوض','ملغى') then return new; end if;
  if tg_op = 'UPDATE' then
    -- قراءة الطلب والرد عليه وتسجيل الاعتذار باقية؛ لا طلب جديد أو موافقة لحجزه.
    if old.data->>'kind' = 'حجز قاعة' and old.status not in ('مرفوض','ملغى')
      and (new.status is not distinct from old.status or new.status = 'قيد المراجعة')
      and (h->>'id',h->>'key',h->>'hall',h->>'day',h->>'from',h->>'to')
        is not distinct from (old.data->'hall'->>'id',old.data->'hall'->>'key',old.data->'hall'->>'hall',old.data->'hall'->>'day',old.data->'hall'->>'from',old.data->'hall'->>'to')
      then return new; end if;
  end if;
  raise exception 'حجز قاعات المسجد الكبير موقوف مؤقتًا حتى إشعار آخر.' using errcode = 'P0001';
end $$;

-- يملك مشغّلو الجداول الحاليون حق استدعاء الحارس كسياق trigger دون كشف أي RPC عام.
revoke all on function private.guard_grand_mosque_booking(), private.guard_grand_mosque_request() from public, anon, authenticated;
drop trigger if exists a00_grand_mosque_booking_pause on public.bookings;
create trigger a00_grand_mosque_booking_pause before insert or update on public.bookings
for each row execute function private.guard_grand_mosque_booking();
drop trigger if exists a00_grand_mosque_request_pause on public.requests;
create trigger a00_grand_mosque_request_pause before insert or update on public.requests
for each row execute function private.guard_grand_mosque_request();
commit;
