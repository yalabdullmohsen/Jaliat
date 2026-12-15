-- v382: قرار حجز القاعة الوارد من البوابة واحد: ما يقرره الموظف على الطلب أو على الحجز يُطبَّق على الآخر في العملية نفسها.
-- السبب: رفض طلب من قائمة «الحالة» ترك حجزه «طلب بلا موافقة» معلّقًا، وتأكيد الحجز من نموذجه لم يكن يبلغ المنسق.
-- لا قرار تلقائي: لا يعمل إلا بعد تغيير الحالة بيد موظف، ولا يلمس حجزًا مؤكدًا، وقيد bookings_no_overlap يرد تأكيد قاعة مشغولة.
create or replace function public.hall_req_sync() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if new.status is not distinct from old.status or new.data->>'kind' is distinct from 'حجز قاعة' or new.data->>'src' is distinct from 'portal' then return null; end if;
  if new.status in ('معتمد', 'مرفوض', 'ملغى') then
    update bookings set status = case new.status when 'معتمد' then 'مؤكد' else 'ملغى' end, updated_at = now()
     where data->>'src' = 'portal' and data->>'req' = new.no::text and dept = new.dept and status = 'طلب بلا موافقة';
  end if;
  return null;
end $f$;
create or replace function public.hall_bk_sync() returns trigger language plpgsql security definer set search_path to 'public' as $f$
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
end $f$;
revoke all on function public.hall_req_sync() from public, anon, authenticated;
revoke all on function public.hall_bk_sync() from public, anon, authenticated;
drop trigger if exists hall_req_sync on public.requests;
create trigger hall_req_sync after update of status on public.requests for each row execute function public.hall_req_sync();
drop trigger if exists hall_bk_sync on public.bookings;
create trigger hall_bk_sync after update of status on public.bookings for each row execute function public.hall_bk_sync();
-- إشعار المنسق في حجز القاعة: نص القرار نفسه بدل «يصلكم التصريح فور إصداره»
do $do$ declare s text := pg_get_functiondef('public.req_portal_push_trg()'::regprocedure);
  a text := $q$      case new.status when 'بانتظار الموافقة' then n || ': اتخذ$q$;
begin
  if position('حجز قاعة' in s) > 0 then return; end if;
  if position(a in s) = 0 then raise exception 'req_portal_push_trg'; end if;
  execute replace(replace(s, a, $q$      case when new.data->>'kind' = 'حجز قاعة' and coalesce(new.data->>'reply','') <> '' then n || ': ' || left(new.data->>'reply', 200) else case new.status when 'بانتظار الموافقة' then n || ': اتخذ$q$), $q$else n || '، الحالة: ' || new.status end);$q$, $q$else n || '، الحالة: ' || new.status end end);$q$);
end $do$;
