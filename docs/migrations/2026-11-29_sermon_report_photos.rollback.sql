-- تراجع 2026-11-29_sermon_report_photos.sql: يعيد portal_me_sreport وportal_me_sreport_ctx كما في 2026-11-29_sermon_reports.sql حرفيًا،
-- ويحذف الدوال الجديدة. الصور والمقاطع المحفوظة في data.media تبقى في الجدول ولا تُحذف.
drop function if exists public.portal_me_sreports_mine(text);
drop function if exists public.portal_me_sreport_media(text, bigint, jsonb);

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

drop function if exists public.sr_media(portal_accounts, jsonb, jsonb);
drop function if exists public.sr_path_ok(portal_accounts, text);
