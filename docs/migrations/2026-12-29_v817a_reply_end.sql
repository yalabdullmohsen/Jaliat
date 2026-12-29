-- v817a (29/12/2026): نهاية كتبتها الجهة في ردها لا يتجاوزها تصريح من أي زر ولا مسار (2609-0020: «نهاية الترخيص 31/12/2026» وصدر حتى مارس؛ و2609-4787: دورة ليوم واحد صدرت أسبوعية ستة أشهر)
-- تاريخ لا وجود له (31/11) يُهمل ولا يُسقط المعالجة
create or replace function public.permit_wq_date(t text) returns date language sql immutable set search_path to 'public', 'extensions', 'pg_temp' as $f$
  select case when x[3]::int > 0 and x[2]::int between 1 and 12 then case when x[1]::int between 1 and extract(day from make_date(x[3]::int, x[2]::int, 1) + interval '1 month -1 day') then make_date(x[3]::int, x[2]::int, x[1]::int) end end from (select regexp_match(t, '(\d{2})/(\d{2})/(\d{4})') x) q $f$;
-- نهاية مكتوبة بتاريخها: عمود «نهاية الترخيص»، أو «إلى/حتى/ينتهي … تاريخ»، أو موعد مفرد «يوم … الموافق …» (p_one). تاريخ كتابنا والموافقة السابقة لا يُحسبان. وما لا نهاية مكتوبة فيه: null
create or replace function private.wq_reply_end(p_body text, p_rd date, p_one boolean default true) returns date language sql stable set search_path to 'pg_catalog', 'public' as $f$
  with n as (select regexp_replace(regexp_replace(translate(coalesce(p_body, ''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\s*/\s*', '/', 'g'), '\s+', ' ', 'g') t),
  c as (select regexp_replace(t, '(المؤرخ[ةه]?|السابق[ةه]|الساري[ةه]|المنتهي[ةه]|التي تنتهي|كتابكم (?:في|بتاريخ|يوم))[^0-9]{0,60}[0-9]{1,2}/[0-9]{1,2}/20[0-9]{2}', ' ', 'g') t from n),
  k as (select t, case when t ~ '(مغلق|[إا]غلاق المسجد|للصيان[ةه])' or dt ~ '(تجديد|السابق[ةه]|الساري[ةه]|المنتهي[ةه]|تنتهي)' and t ~ '(لمد[ةه]|مدت[ةه]ا?)' then null   -- مدة صريحة مع ذكر موافقة قديمة: التاريخ لها
      when t ~ 'نهاي[ةه] ?(الترخيص|التصريح|المشروع|النشاط)' then '()([0-9]{1,2})/([0-9]{1,2})/(20[0-9]{2})'
      when t ~ ('(إلى|الى|حتى|غاي[ةه]|نتهي|الانتهاء|الإنتهاء)' || g || '[0-9]{1,2}/[0-9]{1,2}/20[0-9]{2}') then '(إلى|الى|حتى|غاي[ةه]|نتهي|الانتهاء|الإنتهاء)' || g || '([0-9]{1,2})/([0-9]{1,2})/(20[0-9]{2})'
      when not p_one or dt ~ '(كل |[أا]سبوع|[أا]يام|ابتداء|اعتبار|يبد[أا]|من يوم|من تاريخ|لمد[ةه]|شهر)' then null
      else '(يوم )[^0-9.،]{0,20}الموافق ?([0-9]{1,2})/([0-9]{1,2})/(20[0-9]{2})' end p
    from c, lateral (select regexp_replace(c.t, 'صالح[ةه]? لمد[ةه] [^.،]{0,20}', ' ', 'g') dt) v, (select ' ?(?:في ?|بتاريخ ?|تاريخ ?|يوم ?)?(?:ال[ء-ي]+ ?)?(?:الموافق ?)?'::text g) g)
  select max(d) from (select public.permit_wq_date(lpad(z[2], 2, '0') || '/' || lpad(z[3], 2, '0') || '/' || z[4]) d from k, regexp_matches(k.t, k.p, 'g') z where k.p is not null) q
    having max(d) >= p_rd $f$;
-- أبعد نهاية بين ردود الكتاب. وموافقة أخرى على الكتاب نفسه بلا نهاية مكتوبة تُبقي القرار للموظف (قد يخص كل رد درسًا)
create or replace function private.permit_reply_why(p_dept text, p_book text, p_until date) returns text language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  with x as (select y.no, y.kind, private.wq_reply_end(y.body, public.permit_wq_date(y.doc_date)) e from public.watheqa_docs l join public.watheqa_docs y on y.parent = l.id and y.dir = 'in'
    where l.dept = p_dept and l.dir = 'out' and nullif(p_book, '') is not null and (l.no = p_book or l.id in (select q.parent from public.watheqa_docs q where q.dept = p_dept and q.no = p_book and q.dir = 'in')))
  select 'كتبت الجهة في ردها ' || x.no || ' أن النهاية ' || to_char(x.e, 'DD/MM/YYYY') || '، ولا يتجاوزها التصريح' from x
   where x.e = (select max(e) from x) and coalesce(p_until, 'infinity'::date) > x.e and not exists (select 1 from x o where o.kind = 'موافقة' and o.e is null) order by x.no limit 1 $f$;
create or replace function public.permit_dates_guard() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare why text;
begin
  if coalesce(new.revoked, false) then return new; end if;
  if tg_op = 'UPDATE' then if coalesce(new.until, 'infinity'::date) <= coalesce(old.until, 'infinity'::date) and new.data->'book'->>'no' is not distinct from old.data->'book'->>'no' then return new; end if; end if;
  why := private.permit_dates_why(new.dept, coalesce(nullif(btrim(new.data->'book'->>'no'), ''), (select x.data->>'doc' from public.acts x where x.id = new.act_id)), new.until);
  why := coalesce(why, private.permit_reply_why(new.dept, coalesce(nullif(btrim(new.data->'book'->>'no'), ''), (select x.data->>'doc' from public.acts x where x.id = new.act_id)), new.until));
  if why is not null then raise exception '%', why using errcode = '22023'; end if;
  return new; end $f$;
revoke all on function private.wq_reply_end(text, date, boolean), private.permit_reply_why(text, text, date), public.permit_dates_guard() from public, anon, authenticated;
do $do$ declare d text; f regprocedure; a text := $x$  if re_ is null and rd is not null and private.pa_cmp(w.body) ~ 'ستهاشهرمنتاريخصدور' then re_ := (rd + interval '6 months')::date - 1; end if;$x$; begin
  select p.oid::regprocedure into strict f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'permit_auto_reply';
  d := pg_get_functiondef(f); if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v817a: permit_auto_reply ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$  if re_ is null and rd is not null and private.pa_cmp(w.body) ~ 'ستهاشهرمنتاريخصدور' then re_ := (rd + interval '6 months')::date - 1; end if;
  re_ := least(re_, private.wq_reply_end(w.body, rd, false));   -- نهاية كتبتها الجهة بتاريخها$x$); end $do$;
