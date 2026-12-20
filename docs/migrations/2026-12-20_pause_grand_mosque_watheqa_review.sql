-- لا يحول «وثيقة» موافقة للمسجد الكبير إلى حجز أثناء الإيقاف.
-- يُستمر في مزامنة الكتاب، ويُسجّل سبب عدم تطبيق الحجز في شاشة المراجعة.
begin;
set local lock_timeout = '3s';
do $patch$
declare
  f text := pg_get_functiondef('public.wq_hall_sync(text)'::regprocedure);
  k text := '  title := left(btrim(regexp_replace(coalesce(q.subj, d.subj),';
  add_text text := $new$
  -- ENJ-GM-ACTIVE-PAUSE: لا يفشل استيراد وثيقة إذا كان الحجز الجديد غير متاح.
  if vh in ('gm-women','gm-hall','gm-admin') and exists (
    select 1 from pg_catalog.pg_trigger where tgrelid='public.bookings'::regclass
      and tgname='a00_grand_mosque_booking_pause' and tgenabled in ('O','A')
  ) then
    perform public.wq_hall_review_set(d.id, 'حجز قاعات المسجد الكبير موقوف مؤقتًا حتى إشعار آخر.',
      jsonb_build_object('hall', vh, 'slots', sl));
    return 'review';
  end if;
$new$;
begin
  if strpos(f,'ENJ-GM-ACTIVE-PAUSE') > 0 then return; end if;
  if (length(f)-length(replace(f,k,'')))<>length(k) then raise exception 'Review wq_hall_sync insertion point'; end if;
  execute replace(f,k,add_text || k);
end;
$patch$;
commit;
