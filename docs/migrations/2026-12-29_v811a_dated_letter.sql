-- v811a (29/12/2026): كتاب طلب جلسة بتاريخها لا يصدر منه تصريح بعد تاريخها، من أي زر ولا مسار. و«اليوم، التاريخ، الوقت» رأس جدول مقروء.
-- آخر موعد في كتابنا المؤرخ، أو موعد أبعد ذكرته الجهة في ردها عليه. وما له مدة ممتدة لا يخصه المنع
create or replace function private.permit_dates_why(p_dept text, p_book text, p_until date) returns text language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select 'موافقة الكتاب ' || l.no || ' لموعد محدد آخره ' || to_char(d.d, 'DD/MM/YYYY') || '، ولا يصدر منها تصريح بعده' from public.watheqa_docs l, lateral (select greatest(private.pa_dates_past(l.body),
      (select max(public.permit_wq_date(lpad(z[1], 2, '0') || '/' || lpad(z[2], 2, '0') || '/' || z[3])) from public.watheqa_docs y, regexp_matches(translate(coalesce(y.body, ''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '([0-9]{1,2})/([0-9]{1,2})/(20[0-9]{2})', 'g') z where y.parent = l.id and y.dir = 'in' and z[1]::int between 1 and 31 and z[2]::int between 1 and 12)) d) d
    where l.dept = p_dept and l.dir = 'out' and nullif(p_book, '') is not null and (l.no = p_book or l.id in (select y.parent from public.watheqa_docs y where y.dept = p_dept and y.no = p_book and y.dir = 'in'))
      and l.body !~ '(لمدة (سنة|عام|شهر)|[0-9ةه)] ?[أا]شهر(?![ء-ي])|شهرين|شهور|كل [أا]سبوع|[أا]سبوعي|[أا]سابيع|تجديد|(ابتداء|اعتبار)[اًا]* من)' and private.pa_dates_past(l.body) is not null and coalesce(p_until, 'infinity'::date) > d.d limit 1 $f$;
-- من أي زر أو مسار: عند الإصدار، وعند تمديد التصريح أو تغيير كتابه. ولا يعطل إلغاء قديم أو تصحيح اسم (2612-0353: جلسة 12/12/2026 صدر لها تصريحان حتى يونيو)
create or replace function public.permit_dates_guard() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare why text;
begin
  if coalesce(new.revoked, false) then return new; end if;
  if tg_op = 'UPDATE' then if coalesce(new.until, 'infinity'::date) <= coalesce(old.until, 'infinity'::date) and new.data->'book'->>'no' is not distinct from old.data->'book'->>'no' then return new; end if; end if;
  why := private.permit_dates_why(new.dept, coalesce(nullif(btrim(new.data->'book'->>'no'), ''), (select x.data->>'doc' from public.acts x where x.id = new.act_id)), new.until);
  if why is not null then raise exception '%', why using errcode = '22023'; end if;
  return new; end $f$;
drop trigger if exists permits_dates_guard on public.permits;
create trigger permits_dates_guard before insert or update of until, data on public.permits for each row execute function public.permit_dates_guard();
revoke all on function private.permit_dates_why(text, text, date), public.permit_dates_guard() from public, anon, authenticated;
do $do$ declare d text := pg_get_functiondef('private.pa_dates_past(text)'::regprocedure); a text := $x$'اليوم ?و?التاريخ ?1(?=[ء-ي ])(.*?)(?:وتفضلوا|علم|$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v811a: private.pa_dates_past(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$'اليوم ?(?:و?التاريخ ?)?(?:(?:الوقت|التوقيت) ?)?1(?=[ء-ي ])(.*?)(?:وتفضلوا|علم[اًا]+ ب|$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.pa_dates_past(text)'::regprocedure); a text := $x$t ~ '(من|إلى|الى|حتى|اعتبار|ابتداء) ?[0-9]'$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v811a: private.pa_dates_past(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$t ~ '(من|إلى|الى|حتى|اعتبار|ابتداء) ?(?:يوم ?)?(?:ال[ء-ي]+ ?)?(?:الموافق ?)?[0-9]{1,2}/'$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.pa_dates_past(text)'::regprocedure); a text := $x$begin
  if t is null or t ~$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v811a: private.pa_dates_past(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$begin
  t := replace(t, 'صلاة الجمعة', '');   -- وقت لا يوم
  if t is null or t ~$x$); end $do$;
