-- تراجع v811a
do $do$ declare d text := pg_get_functiondef('private.pa_dates_past(text)'::regprocedure); a text := $x$begin
  t := replace(t, 'صلاة الجمعة', '');   -- وقت لا يوم
  if t is null or t ~$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v811a: private.pa_dates_past(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$begin
  if t is null or t ~$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.pa_dates_past(text)'::regprocedure); a text := $x$t ~ '(من|إلى|الى|حتى|اعتبار|ابتداء) ?(?:يوم ?)?(?:ال[ء-ي]+ ?)?(?:الموافق ?)?[0-9]{1,2}/'$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v811a: private.pa_dates_past(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$t ~ '(من|إلى|الى|حتى|اعتبار|ابتداء) ?[0-9]'$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.pa_dates_past(text)'::regprocedure); a text := $x$'اليوم ?(?:و?التاريخ ?)?(?:(?:الوقت|التوقيت) ?)?1(?=[ء-ي ])(.*?)(?:وتفضلوا|علم[اًا]+ ب|$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v811a: private.pa_dates_past(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$'اليوم ?و?التاريخ ?1(?=[ء-ي ])(.*?)(?:وتفضلوا|علم|$x$); end $do$;
drop trigger if exists permits_dates_guard on public.permits;
drop function if exists public.permit_dates_guard();
drop function if exists private.permit_dates_why(text, text, date);
