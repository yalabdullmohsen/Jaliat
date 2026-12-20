-- Official approvals for coordinator-portal hall confirmations, not standalone operations.
-- Depends on private.injaz_can_officially_approve(text) supplied by the core approval migration.
create or replace function private.injaz_hall_actor(p_dept text, p_op text)
returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  if auth.uid() is null
     or p_dept is distinct from public.cur_dept()
     or public.dept_ok(p_dept) is distinct from true
     or coalesce(public.my_role(), '') not in ('admin','editor')
     or public.perm_area_can('bookings', p_op) is distinct from true
  then raise exception 'لا تملك صلاحية تأكيد الحجز في هذا القسم' using errcode = '42501'; end if;
  if private.injaz_can_officially_approve(p_dept) is distinct from true
  then raise exception 'اعتماد طلب حجز القاعة لرئيس القسم المعيّن أو مدير النظام فقط' using errcode = '42501'; end if;
end
$$;
revoke all on function private.injaz_hall_actor(text,text) from public, anon, authenticated;

create or replace function private.injaz_hall_booking_guard()
returns trigger language plpgsql security definer set search_path = pg_catalog as $$
declare linked boolean := new.data->>'src' is not distinct from 'portal'
                          and nullif(new.data->>'req','') is not null;
begin
  if tg_op = 'UPDATE' then
    if (old.data->>'src' = 'portal' and nullif(old.data->>'req','') is not null)
       and (new.dept, new.data->>'src', new.data->>'req')
           is distinct from (old.dept, old.data->>'src', old.data->>'req') then
      raise exception 'لا يمكن تغيير مرجع طلب حجز القاعة' using errcode = '42501';
    end if;
    if linked and new.status = 'مؤكد' and old.status = 'مؤكد'
       and (new.dept, new.data->>'src', new.data->>'req', new.hall, new.day, new.t_from, new.t_to)
           is not distinct from (old.dept, old.data->>'src', old.data->>'req', old.hall, old.day, old.t_from, old.t_to)
    then return new; end if;
  end if;
  if not linked or new.status is distinct from 'مؤكد' then return new; end if;
  if tg_op = 'INSERT' then
    raise exception 'أنشئ سجل طلب الحجز أولاً ثم أكّده من سجل القاعة' using errcode = '42501';
  end if;
  perform private.injaz_hall_actor(new.dept, 'edit');
  if not exists (
    select 1 from public.requests r
    where r.dept = new.dept and r.no::text = new.data->>'req'
      and r.data->>'src' = 'portal' and r.data->>'kind' = 'حجز قاعة'
      and r.status not in ('ملغى','مرفوض')
  ) then raise exception 'طلب حجز القاعة غير موجود أو مغلق' using errcode = '42501'; end if;
  return new;
end
$$;
revoke all on function private.injaz_hall_booking_guard() from public, anon, authenticated;

create or replace function private.injaz_hall_request_guard()
returns trigger language plpgsql security definer set search_path = pg_catalog as $$
begin
  if tg_op = 'UPDATE' then
    if (old.data->>'src' = 'portal' and old.data->>'kind' = 'حجز قاعة')
       and (new.dept, new.no, new.data->>'src', new.data->>'kind')
           is distinct from (old.dept, old.no, old.data->>'src', old.data->>'kind') then
      raise exception 'لا يمكن تغيير هوية طلب حجز القاعة' using errcode = '42501';
    end if;
  end if;
  if new.data->>'src' is distinct from 'portal' or new.data->>'kind' is distinct from 'حجز قاعة'
     or coalesce(new.status,'') not in ('مكتمل','معتمد') then return new; end if;
  if tg_op = 'UPDATE' then
    if (new.status, new.dept, new.no, new.data->>'src', new.data->>'kind')
       is not distinct from (old.status, old.dept, old.no, old.data->>'src', old.data->>'kind') then
      new.data := (new.data - 'hall_approval_stage')
                  || case when old.data ? 'hall_approval_stage'
                          then jsonb_build_object('hall_approval_stage',old.data->'hall_approval_stage')
                          else '{}'::jsonb end;
      return new;
    end if;
  end if;
  if tg_op = 'INSERT' or not exists (
    select 1 from public.bookings b
    where b.dept = new.dept and b.data->>'req' = new.no::text
      and b.data->>'src' = 'portal' and b.status = 'مؤكد'
  ) then raise exception 'أكّد الحجز من سجل القاعة أولاً' using errcode = '42501'; end if;
  perform private.injaz_hall_actor(new.dept, 'edit');
  if new.status <> 'معتمد' then
    raise exception 'لا يُستكمل طلب القاعة قبل الاعتماد الرسمي وتأكيد الحجز' using errcode = '42501';
  end if;
  new.data := new.data || jsonb_build_object('hall_approval_stage','معتمدة');
  return new;
end
$$;
revoke all on function private.injaz_hall_request_guard() from public, anon, authenticated;

create or replace function public.hall_bk_sync()
returns trigger language plpgsql security definer set search_path = public as $$
declare h text; w text; ok boolean := new.status = 'مؤكد'; s text;
begin
  if tg_op = 'UPDATE' then
    if (new.status,new.hall,new.day,new.t_from,new.t_to) is not distinct from
       (old.status,old.hall,old.day,old.t_from,old.t_to) then return null; end if;
  end if;
  if new.data->>'src' is distinct from 'portal' or nullif(new.data->>'req', '') is null
     or new.status not in ('مؤكد','ملغى') or (tg_op = 'INSERT' and not ok) then return null; end if;
  s := case when ok then 'معتمد' else 'مرفوض' end;
  h := coalesce((select data->'hall'->>'name' from requests where no::text = new.data->>'req' and dept = new.dept and data->>'src' = 'portal' limit 1), (select name || '، ' || venue from halls where id = new.hall), new.hall);
  w := to_char(new.day, 'DD/MM/YYYY') || ' من ' || replace(replace(to_char('2000-01-01'::date + new.t_from, 'FMHH12:MI AM'), 'AM', 'ص'), 'PM', 'م') || ' إلى ' || replace(replace(to_char('2000-01-01'::date + new.t_to, 'FMHH12:MI AM'), 'AM', 'ص'), 'PM', 'م');
  update requests set status = s, updated_at = now(),
      data = data || jsonb_build_object('reply', case when ok then 'تم تأكيد حجز ' || h || ' بتاريخ ' || w || '.' else 'نعتذر عن حجز ' || h || ' في الموعد المطلوب. يمكنكم اختيار موعد آخر.' end)
   where no::text = new.data->>'req' and dept = new.dept and data->>'kind' = 'حجز قاعة' and data->>'src' = 'portal'
     and status <> 'ملغى' and (ok or status is distinct from s);
  return null;
end
$$;

-- Request-side cancellation/rejection may release a tentative slot, never reserve it.
create or replace function public.hall_req_sync()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is not distinct from old.status or new.data->>'kind' is distinct from 'حجز قاعة'
     or new.data->>'src' is distinct from 'portal' then return null; end if;
  if new.status in ('مرفوض','ملغى') then
    update bookings set status = 'ملغى', updated_at = now()
     where data->>'src' = 'portal' and data->>'req' = new.no::text
       and dept = new.dept and status = 'طلب بلا موافقة';
  end if;
  return null;
end
$$;

drop trigger if exists a10_injaz_hall_booking_guard on public.bookings;
create trigger a10_injaz_hall_booking_guard before insert or update on public.bookings
for each row execute function private.injaz_hall_booking_guard();
drop trigger if exists a10_injaz_hall_request_guard on public.requests;
create trigger a10_injaz_hall_request_guard before insert or update on public.requests
for each row execute function private.injaz_hall_request_guard();
drop trigger if exists hall_bk_sync on public.bookings;
create trigger hall_bk_sync after insert or update of status, hall, day, t_from, t_to on public.bookings
for each row execute function public.hall_bk_sync();
