-- JL-SREPORT (طلب يوسف 2026-11-29): «تقرير الخطبة» الورقي صار نموذجًا إلكترونيًا في بوابة الجاليات، ويُراجَع ويُعتمد في إنجاز.
-- إضافية بالكامل: جدول جديد ودوال جديدة ومهمة تذكير واحدة، ولا تمس أي جدول أو دالة قائمة. التراجع: 2026-11-29_sermon_reports.rollback.sql
-- الأمان:
--   * RLS مفعّل بلا أي سياسة، وكل الصلاحيات المباشرة مسحوبة من anon وauthenticated: لا قراءة ولا كتابة إلا عبر الدوال أدناه.
--   * دوال البوابة تتحقق من الجلسة بـ pa_acc(p_s) مثل portal_me_*، والجالية تُؤخذ من الحساب لا من المُرسَل.
--   * التحقق في الخادم: الحقول الإلزامية، والرقم المدني (12 رقمًا، أوله 1-3، وتاريخ ميلاد صحيح)، وعنوان وبند واحد على الأقل
--     في كل خطبة، والأرقام في حدودها، والمرفقات من مجلد الحساب نفسه فقط، ومنع التكرار (مفتاح العميل فريد + خطبة الجمعة نفسها).
--   * الرقم المدني لا يعود للبوابة أبدًا (آخر 4 أرقام فقط للنسخ من خطبة سابقة)، ولا يعود في إنجاز إلا للمشرف
--     (admin أو editor في قسم الجاليات، نفس شرط «cr: staff mark» على coord_reports)؛ وغيره يراه مخفيًا.

create table if not exists public.sermon_reports (
  id bigint generated always as identity primary key,
  client_key text not null unique check (client_key ~ '^[A-Za-z0-9-]{16,64}$'),
  account_id uuid not null references public.portal_accounts(id),
  comm text not null,
  lang text,
  coord text,
  kind text not null check (kind in ('خطبة جمعة', 'نشاط')),
  khatib text not null check (length(btrim(khatib)) between 3 and 120),
  civil text not null check (civil ~ '^[1-3][0-9]{11}$'),
  mosque text not null check (length(btrim(mosque)) between 2 and 160),
  area text, gov text,
  day date not null,
  title text not null check (length(btrim(title)) between 3 and 200),
  data jsonb not null default '{}'::jsonb,
  status text not null default 'جديد' check (status in ('جديد', 'معتمد', 'ملاحظة')),
  review jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists sermon_reports_one_friday on public.sermon_reports (comm, mosque, day) where kind = 'خطبة جمعة';
create index if not exists sermon_reports_day on public.sermon_reports (day desc);
alter table public.sermon_reports enable row level security;
revoke all on table public.sermon_reports from public, anon, authenticated;

-- الرقم المدني الكويتي: 12 رقمًا، الأول للقرن (1-3)، ثم تاريخ الميلاد YYMMDD صحيح
create or replace function public.sr_civil_ok(c text) returns boolean language plpgsql immutable set search_path to 'public' as $f$
begin
  if c is null or c !~ '^[1-3][0-9]{11}$' then return false; end if;
  perform make_date((case left(c, 1) when '1' then 1800 when '2' then 1900 else 2000 end) + substr(c, 2, 2)::int, substr(c, 4, 2)::int, substr(c, 6, 2)::int);
  return true;
exception when others then return false;
end $f$;

-- قائمة نصوص غير فارغة من مصفوفة jsonb (بنود الخطبة)
create or replace function public.sr_items(j jsonb) returns jsonb language sql immutable set search_path to 'public' as $f$
  select coalesce(jsonb_agg(left(btrim(x), 300)), '[]'::jsonb) from jsonb_array_elements_text(case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end) x where btrim(x) <> '' $f$;

-- عدد صحيح في حدود، وإلا null (حقل اختياري) أو خطأ برسالة
create or replace function public.sr_int(j jsonb, k text, lo int, hi int, msg text) returns int language plpgsql immutable set search_path to 'public' as $f$
declare v text := nullif(btrim(coalesce(j->>k, '')), ''); n int;
begin
  if v is null then return null; end if;
  if v !~ '^[0-9]{1,7}$' then raise exception '%', msg; end if;
  n := v::int; if n < lo or n > hi then raise exception '%', msg; end if; return n;
end $f$;

-- سياق النموذج للبوابة: لغة الجالية والمنسق، ومساجدها (من خطب الجمعة وتقاريرها السابقة)، وآخر تقاريرها بلا رقم مدني
create or replace function public.portal_me_sreport_ctx(p_s text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a portal_accounts := pa_acc(p_s);
begin
  return jsonb_build_object('ok', true, 'comm', a.comm, 'coord', a.name,
    'lang', (select x->>'lang' from refs r, jsonb_array_elements(r.data->'list') x where r.id = 'comms' and x->>'name' = a.comm limit 1),
    'mosques', (select coalesce(jsonb_agg(m order by m->>'name'), '[]') from (
        select distinct on (name) jsonb_build_object('name', name, 'area', area, 'gov', gov) m, name from (
          select k.data->>'mosque' name, k.data->>'area' area, k.data->>'gov' gov, 1 o from khatibs k where k.data->>'comm' = a.comm and coalesce(k.data->>'mosque', '') <> ''
          union all select s.mosque, s.area, s.gov, 2 from sermon_reports s where s.comm = a.comm) u order by name, o) q),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'day', s.day, 'mosque', s.mosque, 'area', s.area, 'gov', s.gov,
        'khatib', s.khatib, 'civil_tail', right(s.civil, 4), 'title', s.title, 'status', s.status, 'note', s.review->>'note', 'data', s.data - 'files') order by s.day desc, s.id desc), '[]')
      from (select * from sermon_reports where comm = a.comm order by day desc, id desc limit 20) s));
end $f$;

-- إرسال التقرير من البوابة. المفتاح client_key يولّده الجهاز مرة لكل مسودة: إعادة الإرسال بالمفتاح نفسه تعيد التقرير نفسه بلا تكرار
create or replace function public.portal_me_sreport(p_s text, p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a portal_accounts := pa_acc(p_s); ex sermon_reports; k text := btrim(coalesce(p->>'key', '')); knd text := p->>'kind';
  civ text := regexp_replace(coalesce(p->>'civil', ''), '\D', '', 'g'); d date; f1 jsonb := sr_items(p->'first'); f2 jsonb := sr_items(p->'second');
  fl jsonb; tr text := coalesce(nullif(p->>'trans', ''), 'لا'); dt jsonb; nid bigint; pfx text := 'portal/' || a.id || '/';
begin
  if k !~ '^[A-Za-z0-9-]{16,64}$' then raise exception 'تعذّر تجهيز الإرسال، أعيدوا فتح النموذج'; end if;
  select * into ex from sermon_reports where client_key = k;
  if found then
    if ex.comm <> a.comm then raise exception 'تعذّر الإرسال'; end if;
    return jsonb_build_object('ok', true, 'id', ex.id, 'dup', true);
  end if;
  if knd is null or knd not in ('خطبة جمعة', 'نشاط') then raise exception 'اختاروا نوع التقرير'; end if;
  if length(btrim(coalesce(p->>'khatib', ''))) < 3 then raise exception 'اكتبوا اسم الخطيب كاملًا'; end if;
  if civ = '' and (p->>'copy_of') ~ '^[0-9]+$' then
    select s.civil into civ from sermon_reports s where s.id = (p->>'copy_of')::bigint and s.comm = a.comm and s.khatib = btrim(p->>'khatib');
    civ := coalesce(civ, '');
  end if;
  if not sr_civil_ok(civ) then raise exception 'الرقم المدني للخطيب غير صحيح: 12 رقمًا'; end if;
  if length(btrim(coalesce(p->>'mosque', ''))) < 2 then raise exception 'اختاروا المسجد'; end if;
  begin d := (p->>'day')::date; exception when others then d := null; end;
  if d is null then raise exception 'اختاروا تاريخ الخطبة'; end if;
  if d > (now() at time zone 'Asia/Kuwait')::date or d < (now() at time zone 'Asia/Kuwait')::date - 120 then raise exception 'تاريخ الخطبة خارج المدة المسموحة'; end if;
  if knd = 'خطبة جمعة' and extract(isodow from d) <> 5 then raise exception 'تاريخ خطبة الجمعة يجب أن يوافق يوم جمعة'; end if;
  if length(btrim(coalesce(p->>'title', ''))) < 3 then raise exception 'اكتبوا عنوان الخطبة'; end if;
  if jsonb_array_length(f1) = 0 then raise exception 'أضيفوا عنصرًا واحدًا على الأقل في الخطبة الأولى'; end if;
  if knd = 'خطبة جمعة' and jsonb_array_length(f2) = 0 then raise exception 'أضيفوا عنصرًا واحدًا على الأقل في الخطبة الثانية'; end if;
  if tr not in ('كاملة', 'ملخص', 'لا') then raise exception 'اختاروا حالة الترجمة'; end if;
  select coalesce(jsonb_agg(x), '[]') into fl from jsonb_array_elements_text(case when jsonb_typeof(p->'files') = 'array' then p->'files' else '[]' end) x;
  if exists (select 1 from jsonb_array_elements_text(fl) x where left(x, length(pfx)) <> pfx or x !~ '^portal/[0-9a-f-]+/[0-9a-f-]+\.[a-z0-9]{2,4}$') then raise exception 'مرفق غير صالح، أعيدوا رفعه'; end if;
  if jsonb_array_length(fl) > 30 then raise exception 'المرفقات أكثر من المسموح (30)'; end if;
  dt := jsonb_strip_nulls(jsonb_build_object(
    'axis', left(nullif(btrim(p->>'axis'), ''), 60), 'goal', left(nullif(btrim(p->>'goal'), ''), 300),
    'first', f1, 'second', f2, 'evidence', left(nullif(btrim(p->>'evidence'), ''), 2000),
    'attend', sr_int(p, 'attend', 0, 20000, 'عدد المصلين غير صحيح'), 'lang_pct', sr_int(p, 'lang_pct', 0, 100, 'النسبة من 0 إلى 100'),
    'minutes', sr_int(p, 'minutes', 1, 180, 'مدة الخطبة بالدقائق من 1 إلى 180'), 'trans', tr,
    'trans_lang', case when tr <> 'لا' then left(nullif(btrim(p->>'trans_lang'), ''), 60) end,
    'converts', sr_int(p, 'converts', 0, 1000, 'عدد المهتدين غير صحيح'), 'questions', left(nullif(btrim(p->>'questions'), ''), 1500),
    'r_time', sr_int(p, 'r_time', 1, 5, 'التقييم من 1 إلى 5'), 'r_prep', sr_int(p, 'r_prep', 1, 5, 'التقييم من 1 إلى 5'), 'r_inter', sr_int(p, 'r_inter', 1, 5, 'التقييم من 1 إلى 5'),
    'issues', left(nullif(btrim(p->>'issues'), ''), 1500), 'needs', left(nullif(btrim(p->>'needs'), ''), 1500),
    'rec', case when p->>'rec' in ('نعم', 'لا') then p->>'rec' end, 'files', fl,
    'copy_of', case when (p->>'copy_of') ~ '^[0-9]+$' then (p->>'copy_of')::bigint end,
    'by', jsonb_build_object('name', a.name, 'role', a.role)));
  begin
    insert into sermon_reports(client_key, account_id, comm, lang, coord, kind, khatib, civil, mosque, area, gov, day, title, data)
    values (k, a.id, a.comm,
      (select x->>'lang' from refs r, jsonb_array_elements(r.data->'list') x where r.id = 'comms' and x->>'name' = a.comm limit 1),
      a.name, knd, left(btrim(p->>'khatib'), 120), civ, left(btrim(p->>'mosque'), 160), left(nullif(btrim(p->>'area'), ''), 80), left(nullif(btrim(p->>'gov'), ''), 80),
      d, left(btrim(p->>'title'), 200), dt)
    returning id into nid;
  exception when unique_violation then
    select * into ex from sermon_reports where client_key = k;
    if found and ex.comm = a.comm then return jsonb_build_object('ok', true, 'id', ex.id, 'dup', true); end if;
    raise exception 'سبق إرسال تقرير خطبة الجمعة لهذا المسجد في هذا التاريخ';
  end;
  return jsonb_build_object('ok', true, 'id', nid, 'dup', false);
end $f$;

-- إنجاز: تقارير شهر (YYYY-MM) لموظفي قسم الجاليات، مع الجاليات المتوقَّع منها تقرير (لها خطب جمعة). الرقم المدني كاملًا للمشرف فقط
create or replace function public.staff_sreports(p_month text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare d0 date; sup boolean := coalesce(my_role() in ('admin', 'editor'), false) and dept_ok('com_m');
begin
  if my_role() is null or not dept_ok('com_m') then raise exception 'غير مصرّح'; end if;
  if p_month !~ '^[0-9]{4}-[0-9]{2}$' then raise exception 'الشهر غير صحيح'; end if;
  d0 := (p_month || '-01')::date;
  return jsonb_build_object('sup', sup,
    'expected', (select coalesce(jsonb_agg(distinct k.data->>'comm'), '[]') from khatibs k where coalesce(k.data->>'comm', '') <> ''),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'comm', s.comm, 'lang', s.lang, 'coord', s.coord, 'kind', s.kind, 'khatib', s.khatib,
        'civil', case when sup then s.civil else '••••••••' || right(s.civil, 4) end, 'mosque', s.mosque, 'area', s.area, 'gov', s.gov, 'day', s.day,
        'title', s.title, 'data', s.data, 'status', s.status, 'review', s.review, 'created_at', s.created_at) order by s.day desc, s.id desc), '[]')
      from sermon_reports s where s.day >= d0 and s.day < (d0 + interval '1 month')::date));
end $f$;

-- إنجاز: رأي المشرف واعتماده أو ملاحظته (admin/editor في قسم الجاليات)
create or replace function public.staff_sreport_review(p_id bigint, p_status text, p_opinion text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare r jsonb;
begin
  if not (coalesce(my_role() in ('admin', 'editor'), false) and dept_ok('com_m')) then raise exception 'رأي المشرف لرئيس القسم أو المحرر'; end if;
  if p_status not in ('معتمد', 'ملاحظة') then raise exception 'اختر: اعتماد أو ملاحظة'; end if;
  if p_status = 'ملاحظة' and length(btrim(coalesce(p_opinion, ''))) < 3 then raise exception 'اكتب الملاحظة'; end if;
  update sermon_reports set status = p_status, updated_at = now(),
    review = jsonb_build_object('opinion', left(btrim(coalesce(p_opinion, '')), 1500), 'note', case when p_status = 'ملاحظة' then left(btrim(p_opinion), 1500) end,
      'by', auth.uid(), 'name', (select name from profiles where id = auth.uid()), 'at', now())
  where id = p_id returning review into r;
  if not found then raise exception 'التقرير غير موجود'; end if;
  return r;
end $f$;

-- تذكير نهاية الجمعة: يعيد استخدام portal_notify (إشعارات البوابة القائمة) للجاليات التي لها خطب جمعة ولم ترسل تقرير اليوم
create or replace function public.portal_sreport_remind() returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare t date := (now() at time zone 'Asia/Kuwait')::date; c text; n int := 0;
begin
  if extract(isodow from t) <> 5 then return jsonb_build_object('skip', 'not friday'); end if;
  for c in select distinct k.data->>'comm' from khatibs k join portal_accounts a on a.comm = k.data->>'comm' and a.active join portal_push p on p.account_id = a.id
           where coalesce(k.data->>'comm', '') <> '' and not exists (select 1 from sermon_reports s where s.comm = k.data->>'comm' and s.day = t and s.kind = 'خطبة جمعة') loop
    perform portal_notify(c, 'تقرير خطبة الجمعة', 'أرسلوا تقرير خطبة اليوم من «المراسلات» ثم «التقرير».'); n := n + 1;
  end loop;
  return jsonb_build_object('comms', n);
end $f$;

revoke all on function public.sr_civil_ok(text), public.sr_items(jsonb), public.sr_int(jsonb, text, int, int, text) from public, anon, authenticated;
revoke all on function public.portal_me_sreport_ctx(text), public.portal_me_sreport(text, jsonb) from public;
grant execute on function public.portal_me_sreport_ctx(text), public.portal_me_sreport(text, jsonb) to anon, authenticated;
revoke all on function public.staff_sreports(text), public.staff_sreport_review(bigint, text, text) from public, anon;
grant execute on function public.staff_sreports(text), public.staff_sreport_review(bigint, text, text) to authenticated;
revoke all on function public.portal_sreport_remind() from public, anon, authenticated;

-- الجمعة 11:00 UTC = 2:00 م بتوقيت الكويت (بعد الخطبة بوقت كافٍ)
select cron.schedule('portal-sreport-remind', '0 11 * * 5', 'select public.portal_sreport_remind()');
