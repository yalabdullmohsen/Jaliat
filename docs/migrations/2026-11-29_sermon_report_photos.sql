-- JL-SREPORT-PHOTOS (طلب يوسف 2026-11-29): «صور ومقاطع من الخطبة أو النشاط» في تقرير الخطبة.
-- إضافية: دوال جديدة، وتعديل دالتين من 2026-11-29_sermon_reports.sql (portal_me_sreport وportal_me_sreport_ctx) بلا مساس بالجدول أو بياناته.
-- التراجع: 2026-11-29_sermon_report_photos.rollback.sql (يعيد الدالتين كما طُبّقتا حرفيًا، ويحذف الجديدة).
-- * الصور والمقاطع في data.media: [{path, kind, tag, dur, poster, by: منسق|خطيب, name, at}]، والملفات الأخرى (صوت/PDF) تبقى في data.files.
-- * رفع المقطع يحتاج نشر supabase/functions/portal-upload (في هذا الـPR، غير منشورة) لأن النسخة الحية لا تقبل الفيديو؛ والحد 50 م.ب (حد الملف في الخطة المجانية).
-- * المرفق يُقبل فقط من مجلد الحساب نفسه أو من حساب نشط في الجالية نفسها (sr_path_ok)، بدل مجلد الحساب وحده.
-- * الإضافة اللاحقة: المنسق (أو نائبه) لأي تقرير في جاليته، وحساب «شيخ» (الخطيب) لتقاريره هو فقط (pa_lect_match)، وما دام التقرير غير معتمد.

-- مسار مرفق مقبول: portal/<حساب>/<uuid>.<امتداد>، والحساب هو نفسه أو حساب نشط في الجالية نفسها
create or replace function public.sr_path_ok(a portal_accounts, x text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select coalesce(x ~ '^portal/[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{2,4}$'
    and exists (select 1 from portal_accounts o where o.id::text = split_part(x, '/', 2) and o.comm = a.comm and (o.active or o.id = a.id)), false) $f$;

-- وسائط جديدة (صور ومقاطع) تُضاف إلى قائمة قائمة: [{path, kind: image|video, tag, dur, poster, by, name, at}]
-- الصورة jpg/png/webp/heic، والمقطع mp4/mov ومعه صورته المصغّرة (poster) ومدته بالثواني كما استُخرجتا في المتصفح عند الرفع.
-- الوسم اختياري: خطيب، حضور، درس، أخرى. بلا تكرار للمسار، وحتى 30 وسيطًا، ولكلٍّ من رفعه (منسق أو خطيب).
create or replace function public.sr_media(a portal_accounts, j jsonb, cur jsonb) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare m jsonb; x text; k text; pst text; tg text; d int; out jsonb := coalesce(cur, '[]'::jsonb); who text := case when a.role = 'شيخ' then 'خطيب' else 'منسق' end;
begin
  for m in select v from jsonb_array_elements(case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end) v loop
    if jsonb_typeof(m) = 'string' then m := jsonb_build_object('path', m #>> '{}'); end if;
    x := m->>'path'; pst := nullif(m->>'poster', ''); tg := nullif(m->>'tag', '');
    k := case when x ~ '\.(jpg|jpeg|png|webp|heic)$' then 'image' when x ~ '\.(mp4|mov)$' then 'video' end;
    if x is null or k is null or not sr_path_ok(a, x) then raise exception 'صورة أو مقطع غير صالح، أعيدوا رفعه'; end if;
    if pst is not null and (pst !~ '\.(jpg|jpeg|png|webp)$' or not sr_path_ok(a, pst)) then raise exception 'صورة المقطع غير صالحة'; end if;
    if tg is not null and tg not in ('خطيب', 'حضور', 'درس', 'أخرى') then raise exception 'الوسم غير صحيح'; end if;
    d := case when (m->>'dur') ~ '^[0-9]{1,5}$' and (m->>'dur')::int <= 10800 then (m->>'dur')::int end;
    if not exists (select 1 from jsonb_array_elements(out) e where e->>'path' = x) then
      out := out || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('path', x, 'kind', k, 'tag', tg, 'dur', case when k = 'video' then d end,
        'poster', case when k = 'video' then pst end, 'by', who, 'name', a.name, 'at', now())));
    end if;
  end loop;
  if jsonb_array_length(out) > 30 then raise exception 'الصور والمقاطع أكثر من المسموح (30)'; end if;
  return out;
end $f$;

-- (معدّلة) الصور والمقاطع في data.media مع من رفعها، والمرفقات من مجلد الحساب أو حساب في الجالية نفسها (sr_path_ok)
create or replace function public.portal_me_sreport(p_s text, p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a portal_accounts := pa_acc(p_s); ex sermon_reports; k text := btrim(coalesce(p->>'key', '')); knd text := p->>'kind';
  civ text := regexp_replace(coalesce(p->>'civil', ''), '\D', '', 'g'); d date; f1 jsonb := sr_items(p->'first'); f2 jsonb := sr_items(p->'second');
  fl jsonb; ph jsonb; tr text := coalesce(nullif(p->>'trans', ''), 'لا'); dt jsonb; nid bigint;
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
  if exists (select 1 from jsonb_array_elements_text(fl) x where not sr_path_ok(a, x)) then raise exception 'مرفق غير صالح، أعيدوا رفعه'; end if;
  if jsonb_array_length(fl) > 30 then raise exception 'المرفقات أكثر من المسموح (30)'; end if;
  ph := sr_media(a, p->'media', '[]'::jsonb);
  dt := jsonb_strip_nulls(jsonb_build_object(
    'axis', left(nullif(btrim(p->>'axis'), ''), 60), 'goal', left(nullif(btrim(p->>'goal'), ''), 300),
    'first', f1, 'second', f2, 'evidence', left(nullif(btrim(p->>'evidence'), ''), 2000),
    'attend', sr_int(p, 'attend', 0, 20000, 'عدد المصلين غير صحيح'), 'lang_pct', sr_int(p, 'lang_pct', 0, 100, 'النسبة من 0 إلى 100'),
    'minutes', sr_int(p, 'minutes', 1, 180, 'مدة الخطبة بالدقائق من 1 إلى 180'), 'trans', tr,
    'trans_lang', case when tr <> 'لا' then left(nullif(btrim(p->>'trans_lang'), ''), 60) end,
    'converts', sr_int(p, 'converts', 0, 1000, 'عدد المهتدين غير صحيح'), 'questions', left(nullif(btrim(p->>'questions'), ''), 1500),
    'r_time', sr_int(p, 'r_time', 1, 5, 'التقييم من 1 إلى 5'), 'r_prep', sr_int(p, 'r_prep', 1, 5, 'التقييم من 1 إلى 5'), 'r_inter', sr_int(p, 'r_inter', 1, 5, 'التقييم من 1 إلى 5'),
    'issues', left(nullif(btrim(p->>'issues'), ''), 1500), 'needs', left(nullif(btrim(p->>'needs'), ''), 1500),
    'rec', case when p->>'rec' in ('نعم', 'لا') then p->>'rec' end, 'files', fl, 'media', ph,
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

-- (معدّلة) تعيد عدد الصور والمرفقات بدل مساراتها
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
        'khatib', s.khatib, 'civil_tail', right(s.civil, 4), 'title', s.title, 'status', s.status, 'note', s.review->>'note', 'data', s.data - 'files' - 'media', 'media_n', jsonb_array_length(coalesce(s.data->'media', '[]')), 'files_n', jsonb_array_length(coalesce(s.data->'files', '[]'))) order by s.day desc, s.id desc), '[]')
      from (select * from sermon_reports where comm = a.comm order by day desc, id desc limit 20) s));
end $f$;

-- إضافة صور ومقاطع لاحقًا إلى تقرير مرسل لم يُعتمد: المنسق لتقارير جاليته، والخطيب (حساب «شيخ») لتقاريره فقط
create or replace function public.portal_me_sreport_media(p_s text, p_id bigint, p_media jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a portal_accounts := pa_acc(p_s, true); r sermon_reports; ph jsonb;
begin
  select * into r from sermon_reports where id = p_id and comm = a.comm for update;
  if not found then raise exception 'التقرير غير موجود'; end if;
  if a.role = 'شيخ' and not pa_lect_match(r.khatib, a.name) then raise exception 'هذا التقرير لخطيب آخر'; end if;
  if r.status = 'معتمد' then raise exception 'اعتُمد التقرير، فلا تُضاف إليه صور'; end if;
  if jsonb_typeof(p_media) <> 'array' or jsonb_array_length(p_media) = 0 then raise exception 'اختاروا صورة أو مقطعًا واحدًا على الأقل'; end if;
  ph := sr_media(a, p_media, r.data->'media');
  update sermon_reports set data = jsonb_set(data, '{media}', ph), updated_at = now() where id = r.id;
  return jsonb_build_object('ok', true, 'media_n', jsonb_array_length(ph));
end $f$;

-- تقارير الخطيب (حساب «شيخ») في جاليته، أو كل تقارير الجالية للمنسق: بلا رقم مدني ولا مسارات
create or replace function public.portal_me_sreports_mine(p_s text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a portal_accounts := pa_acc(p_s, true);
begin
  return jsonb_build_object('ok', true, 'reports', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'day', s.day, 'mosque', s.mosque, 'title', s.title,
      'status', s.status, 'note', s.review->>'note', 'media_n', jsonb_array_length(coalesce(s.data->'media', '[]'))) order by s.day desc, s.id desc), '[]')
    from (select * from sermon_reports x where x.comm = a.comm and (a.role <> 'شيخ' or pa_lect_match(x.khatib, a.name)) order by x.day desc, x.id desc limit 20) s));
end $f$;

revoke all on function public.sr_path_ok(portal_accounts, text), public.sr_media(portal_accounts, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.portal_me_sreport_media(text, bigint, jsonb), public.portal_me_sreports_mine(text) from public;
grant execute on function public.portal_me_sreport_media(text, bigint, jsonb), public.portal_me_sreports_mine(text) to anon, authenticated;
