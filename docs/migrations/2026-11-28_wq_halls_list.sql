begin;
-- JL-HALLS-3 (إضافة يوسف 2026-11-28): قائمة القاعات من الكتب نفسها، ومطابقة الرد المنفصل بالمحتوى، وموعد لكل تاريخ.
-- القاعات وأسماؤها البديلة في جدول واحد (public.halls). كل اسم بديل دليله من الكتب:
--   «مسرح الجاليات» و«مسرح المسجد الكبير» = مسرح النساء: الطلب 2609-6868 موضوعه «مسرح الجاليات» ونصه «مسرح النساء»، وردّه 2610-2239 «مسرح النساء»،
--     و2609-0518/0519 موضوعهما «مسرح المسجد الكبير» ونصهما «مسرح الجاليات بالمسجد الكبير».
--   «صالة المحاضرات (الجاليات)» = مسرح الجاليات: الطلب 2609-0815 ليومي 19 و25 سبتمبر، ووافق الرد 2609-3402 على «مسرح الجاليات» في اليومين نفسيهما.
--   «الخيمة الكبرى» = القاعة الكبرى: الطلب 2601-4887 موضوعه «القاعة الكبرى» ونصه «الخيمة الكبرى»، و2609-6868 مرفقه «القاعة الكبرى».
--   قاعتا عمر بن الخطاب وعثمان بن عفان (جديدتان): «التابعة لإدارتكم» في 2607-4734 إلى الجهة نفسها (#5147110) التي يتبعها مسرح ثنيان الغانم
--     «(مسرح مبنى تدريب الأئمة والمؤذنين)» كما في 2611-1953.
create table if not exists public.halls (
  id text primary key, name text not null, venue text not null, aliases text[] not null default '{}', evidence text, sort int not null default 0);
alter table public.halls enable row level security;
drop policy if exists halls_read on public.halls;
create policy halls_read on public.halls for select to authenticated using (true);
insert into public.halls(id, name, venue, aliases, evidence, sort) values
 ('thunayan', 'المسرح', 'مركز ثنيان الغانم', array['ثنيان الغانم','مسرح الوزاره','مسرح الوزارة'], 'قائمة إنجاز', 1),
 ('gm-women', 'مسرح النساء', 'المسجد الكبير', array['مسرح النساء','مسرح الجاليات','مسرح الحاليات','قاعه الجاليات','قاعة الجاليات','مسرح المسجد الكبير','صاله المحاضرات','صالة المحاضرات'], '2609-6868/2610-2239، 2609-0518، 2609-0815/2609-3402', 2),
 ('gm-hall', 'القاعة الكبرى', 'المسجد الكبير', array['القاعه الكبرى','القاعة الكبرى','الخيمه الكبرى','الخيمة الكبرى'], '2601-4887، 2609-6868', 3),
 ('gm-admin', 'مسرح الإدارة', 'المسجد الكبير', array['مسرح الاداره','مسرح الادارة'], 'قائمة إنجاز', 4),
 ('tic-omar', 'قاعة عمر بن الخطاب', 'مبنى تدريب الأئمة والمؤذنين', array['قاعه عمر بن الخطاب','قاعة عمر بن الخطاب'], '2607-4734 (#5147110 = جهة مسرح ثنيان الغانم)', 5),
 ('tic-othman', 'قاعة عثمان بن عفان', 'مبنى تدريب الأئمة والمؤذنين', array['قاعه عثمان بن عفان','قاعة عثمان بن عفان'], '2607-4734', 6)
on conflict (id) do nothing;

-- القاعات المذكورة (بلا ذِكر نفي: «نظرًا لعدم توفر قاعة …» ليس طلبًا لها)؛ اسم قاعة بلا تعريف يُعاد «?اسم»
create or replace function public.wq_hall_ids(t text) returns text[] language plpgsql stable set search_path to 'public' as $$
declare s text := regexp_replace(wq_hall_norm(t), '(عدم\s+(توفر|توافر|اتاح[ةه]))\s+(\S+\s+){1,5}', ' ', 'g'); out text[] := '{}'; h record; m text[];
begin
  for h in select id, aliases from halls order by sort loop
    if exists (select 1 from unnest(h.aliases) a where position(a in s) > 0) then out := out || h.id; end if;
  end loop;
  -- اسم قاعة لا يطابق أي اسم معروف: قاعة جديدة محتملة (سؤال)
  for m in select regexp_matches(s, '((?:مسرح|قاع[ةه]|صال[ةه]|خيم[ةه])\s+(?!(?:التابع|الموقر|حسب|المرفق|المذكور|خلال|لاقام|لعقد|لصالح|للجالي|لنشاط|نشاط|في|من|على|بالوزار|المسجد|تهديكم|بالاشار|وتفضلوا|يرجى|نرجو)\S*)[ء-ي]{3,}(?:\s+[ء-ي]{3,})?)', 'g') loop
    if not exists (select 1 from halls, unnest(aliases) a where position(a in m[1]) > 0 or position(m[1] in a) > 0) then out := out || ('?' || m[1]); end if;
  end loop;
  return (select coalesce(array_agg(distinct x order by x), '{}') from unnest(out) x);
end $$;

-- التواريخ: يوم/شهر/سنة، وسنة/شهر/يوم، و«21 اغسطس 2026» بأسماء الشهور، مع موضع كلٍّ في النص (للجداول)
create or replace function public.wq_hall_date_hits(t text, doc_date text) returns table(d date, pos int, len int) language plpgsql stable as $$
declare s text := wq_hall_norm(t); base date; rest int := 1; m text[]; whole text; at int; dd date;
  mon text[] := array['يناير','فبراير','مارس','ابريل','مايو','يونيو','يوليو','اغسطس','سبتمبر','اكتوبر','نوفمبر','ديسمبر'];
begin
  begin base := to_date(doc_date, 'DD/MM/YYYY'); exception when others then base := null; end;
  for m in select regexp_matches(s, '((\d{1,4})\s*/\s*(\d{1,2})\s*/\s*(\d{2,4})|(\d{1,2})\s+(يناير|فبراير|مارس|ابريل|مايو|يونيو|يوليو|اغسطس|سبتمبر|اكتوبر|نوفمبر|ديسمبر)\s+(\d{4}))', 'g') loop
    whole := m[1]; at := strpos(substr(s, rest), whole) + rest - 1; rest := at + length(whole);
    begin
      dd := case when m[2] is not null and length(m[2]) = 4 then make_date(m[2]::int, m[3]::int, m[4]::int)
                 when m[4] is not null and length(m[4]) = 4 then make_date(m[4]::int, m[3]::int, m[2]::int)
                 when m[5] is not null then make_date(m[7]::int, array_position(mon, m[6]), m[5]::int) end;
    exception when others then dd := null; end;
    if dd is not null and (base is null or (dd >= base - 1 and dd <= base + 365)) then d := dd; pos := at; len := length(whole); return next; end if;
  end loop;
end $$;

create or replace function public.wq_hall_days(t text, doc_date text) returns date[] language sql stable as $$
  select coalesce(array_agg(distinct d order by d), '{}') from wq_hall_date_hits(t, doc_date)
$$;

-- الأوقات الصريحة (علامة ص/م/مساء/عصر/ظهر على النهاية على الأقل)، مع موضع كلٍّ في النص
create or replace function public.wq_hall_time_hits(t text) returns table(t_from text, t_to text, pos int) language plpgsql immutable as $$
declare s text := wq_hall_norm(t); rest int := 1; m text[]; h1 int; m1 int; h2 int; m2 int; p1 text; p2 text; at int;
begin
  for m in select regexp_matches(s,
      '(من\s*:?\s*\(?\s*(?:الساع[ةه]\s*)?(\d{1,2})(?:[:.](\d{2}))?\s*\)?\s*(صباح\S*|مساء\S*|ظهر\S*|عصر\S*|ص(?![ء-ي])|م(?![ء-ي]))?\s*(?:الى|إلى|حتى|-)\s*:?\s*\(?\s*(?:الساع[ةه]\s*)?(\d{1,2})(?:[:.](\d{2}))?\s*\)?\s*(صباح\S*|مساء\S*|ظهر\S*|عصر\S*|ص(?![ء-ي])|م(?![ء-ي]))?)', 'g') loop
    at := strpos(substr(s, rest), m[1]) + rest - 1; rest := at + length(m[1]);
    p2 := m[7]; if p2 is null then continue; end if;
    p1 := coalesce(m[4], p2);
    h1 := m[2]::int; m1 := coalesce(m[3], '0')::int; h2 := m[5]::int; m2 := coalesce(m[6], '0')::int;
    if h1 > 12 or h2 > 12 or m1 > 59 or m2 > 59 then continue; end if;
    if p1 ~ '^(م|مساء|ظهر|عصر)' and h1 < 12 then h1 := h1 + 12; end if;
    if p2 ~ '^(م|مساء|ظهر|عصر)' and h2 < 12 then h2 := h2 + 12; end if;
    if p1 ~ '^(ص|صباح)' and h1 = 12 then h1 := 0; end if;
    if h2 * 60 + m2 <= h1 * 60 + m1 then continue; end if;
    t_from := lpad(h1::text, 2, '0') || ':' || lpad(m1::text, 2, '0'); t_to := lpad(h2::text, 2, '0') || ':' || lpad(m2::text, 2, '0'); pos := at;
    return next;
  end loop;
end $$;

create or replace function public.wq_hall_times(t text) returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(distinct jsonb_build_object('from', t_from, 'to', t_to)), '[]') from wq_hall_time_hits(t)
$$;

-- مواعيد الكتاب: لكل تاريخ أول وقت بعده وقبل التاريخ التالي (صفوف الجداول)، وإلا وقت واحد للكتاب كله إن لم يذكر غيره
create or replace function public.wq_hall_slots(t text, doc_date text) returns jsonb language plpgsql stable as $$
declare dh record; nxt int; tm record; out jsonb := '[]'; one jsonb; allt jsonb := wq_hall_times(t); miss int := 0;
begin
  for dh in select d, pos, len, lead(pos) over (order by pos) np from wq_hall_date_hits(t, doc_date) order by pos loop
    select * into tm from wq_hall_time_hits(t) x where x.pos > dh.pos and (dh.np is null or x.pos < dh.np) order by x.pos limit 1;
    if not found and jsonb_array_length(allt) = 1 then tm := null; one := jsonb_build_object('day', dh.d, 'from', allt->0->>'from', 'to', allt->0->>'to');
    elsif found then one := jsonb_build_object('day', dh.d, 'from', tm.t_from, 'to', tm.t_to);
    else miss := miss + 1; continue; end if;
    if not out @> jsonb_build_array(one) then out := out || jsonb_build_array(one); end if;
  end loop;
  return jsonb_build_object('slots', out, 'missing', miss);
end $$;

create or replace function public.wq_hall_parse(p_subj text, p_body text, p_doc_date text) returns jsonb language plpgsql stable as $$
declare halls text[] := wq_hall_ids(coalesce(p_subj, '') || ' ' || coalesce(p_body, '')); days date[] := wq_hall_days(p_body, p_doc_date);
  sl jsonb := wq_hall_slots(p_body, p_doc_date); known text[];
begin
  known := array(select h from unnest(halls) h where h not like '?%');
  if cardinality(halls) = 0 then return jsonb_build_object('ok', false, 'reason', 'لم تُذكر قاعة معروفة'); end if;
  if cardinality(known) = 0 then return jsonb_build_object('ok', false, 'reason', 'القاعة غير موجودة في قائمة قاعات إنجاز: ' || array_to_string(array(select substr(h, 2) from unnest(halls) h), '، '), 'halls', to_jsonb(halls)); end if;
  if cardinality(known) > 1 then return jsonb_build_object('ok', false, 'reason', 'أكثر من قاعة في الكتاب', 'halls', to_jsonb(halls), 'days', to_jsonb(days)); end if;
  if cardinality(days) = 0 then return jsonb_build_object('ok', false, 'reason', 'لا تاريخ صريح للحجز', 'hall', known[1]); end if;
  if jsonb_array_length(sl->'slots') = 0 or (sl->>'missing')::int > 0 then
    return jsonb_build_object('ok', false, 'reason', 'لا وقت صريح (من … إلى … ص/م)', 'hall', known[1], 'days', to_jsonb(days)); end if;
  return jsonb_build_object('ok', true, 'hall', known[1], 'days', to_jsonb(days), 'slots', sl->'slots');
end $$;

-- (تعديل) الوقت: «الي»، و«م» ملتصقة بما بعدها («8:00 متفضلوا»)، وبلا «من» إن كانت العلامتان صريحتين («03:00 عصرا الى 09:00 مساء»)
create or replace function public.wq_hall_time_hits(t text) returns table(t_from text, t_to text, pos int) language plpgsql immutable as $$
declare s text := wq_hall_norm(t); rest int := 1; m text[]; h1 int; m1 int; h2 int; m2 int; p1 text; p2 text; at int;
  mk text := '(صباح\S*|مساء\S*|ظهر\S*|عصر\S*|ص(?![ء-ي])|م(?![ء-ي])|م(?=و?تفضل))';
begin
  for m in select regexp_matches(s,
      '((من)?\s*:?\s*\(?\s*(?:الساع[ةه]\s*)?(\d{1,2})(?:[:.](\d{2}))?\s*\)?\s*' || mk || '?\s*(?:الى|إلى|الي|حتى|-)\s*:?\s*\(?\s*(?:الساع[ةه]\s*)?(\d{1,2})(?:[:.](\d{2}))?\s*\)?\s*' || mk || '?)', 'g') loop
    at := strpos(substr(s, rest), m[1]) + rest - 1; rest := at + length(m[1]);
    p2 := m[8]; if p2 is null then continue; end if;
    if m[2] is null and (m[5] is null or m[4] is null or m[7] is null) then continue; end if;   -- بلا «من»: علامتان ودقائق صريحة
    p1 := coalesce(m[5], p2);
    h1 := m[3]::int; m1 := coalesce(m[4], '0')::int; h2 := m[6]::int; m2 := coalesce(m[7], '0')::int;
    if h1 > 12 or h2 > 12 or m1 > 59 or m2 > 59 then continue; end if;
    if p1 ~ '^(م|مساء|ظهر|عصر)' and h1 < 12 then h1 := h1 + 12; end if;
    if p2 ~ '^(م|مساء|ظهر|عصر)' and h2 < 12 then h2 := h2 + 12; end if;
    if p1 ~ '^(ص|صباح)' and h1 = 12 then h1 := 0; end if;
    if h2 * 60 + m2 <= h1 * 60 + m1 then continue; end if;
    t_from := lpad(h1::text, 2, '0') || ':' || lpad(m1::text, 2, '0'); t_to := lpad(h2::text, 2, '0') || ':' || lpad(m2::text, 2, '0'); pos := at;
    return next;
  end loop;
end $$;

-- طلبات صادرة محتملة لرد منفصل: قبله خلال 120 يومًا، القاعة نفسها، ويشتركان في اليوم أو في 3 كلمات من الموضوع والنشاط
create or replace function public.wq_hall_candidates(p_id text) returns text[]
language sql stable security definer set search_path to 'public' as $$
  with d as (select * from watheqa_docs where id = p_id),
  w as (select array(select distinct x from regexp_split_to_table(wq_hall_norm(coalesce(d.subj, '') || ' ' || left(coalesce(d.body, ''), 600)), '[^ء-ي]+') x
          where length(x) > 3 and x !~ '^(الرد|طلب|حجز|قاع|مسرح|الموضوع|بالاشار|اعلاه|نود|ابلاغكم|المحترم|السيد|الفاضل|تمت|الموافق|برجاء|تعبئ|المرفقات|وذلك|تاريخ)') ws from d)
  select coalesce(array_agg(q.no order by q.no), '{}') from watheqa_docs q, d, w
   where q.dir = 'out' and q.subj ~ '(حجز|جدز)' and q.id <> d.id
     and to_date(q.doc_date, 'DD/MM/YYYY') between to_date(d.doc_date, 'DD/MM/YYYY') - 120 and to_date(d.doc_date, 'DD/MM/YYYY')
     and array(select h from unnest(wq_hall_ids(coalesce(q.subj, '') || ' ' || coalesce(q.body, ''))) h where h not like '?%')
      && array(select h from unnest(wq_hall_ids(coalesce(d.subj, '') || ' ' || coalesce(d.body, ''))) h where h not like '?%')
     and (wq_hall_days(q.body, q.doc_date) && wq_hall_days(d.body, d.doc_date)
          or (select count(*) from unnest(w.ws) x where position(x in wq_hall_norm(coalesce(q.subj, '') || ' ' || q.body)) > 0) >= 3)
$$;

-- الربط الواثق: الأب، أو رقم كتابنا (لاحقة أو مرجع أو في النص)، أو مرشح وحيد يوافقه في القاعة واليوم
create or replace function public.wq_hall_request_of(p_id text) returns text
language plpgsql stable security definer set search_path to 'public' as $$
declare d watheqa_docs; rid text; c text[];
begin
  select * into d from watheqa_docs where id = p_id; if not found then return null; end if;
  select id into rid from watheqa_docs where id = d.parent and dir = 'out' and subj ~ '(حجز|جدز)';
  if rid is not null then return rid; end if;
  select id into rid from watheqa_docs q where q.dir = 'out' and q.subj ~ '(حجز|جدز)' and q.id <> d.id
    and (d.no like q.no || '-%' or q.no = any(coalesce(d.refs, '{}'))
         or wq_hall_norm(d.body) ~ (split_part(q.no, '-', 2) || '\s*[-–]\s*' || split_part(q.no, '-', 1) || '|' || split_part(q.no, '-', 1) || '\s*[-–]\s*' || split_part(q.no, '-', 2)))
    order by q.no limit 1;
  if rid is not null then return rid; end if;
  select array_agg(q.id) into c from watheqa_docs q where q.no = any(wq_hall_candidates(d.id))
    and wq_hall_days(q.body, q.doc_date) && wq_hall_days(d.body, d.doc_date);
  return case when cardinality(c) = 1 then c[1] end;
end $$;

create or replace function public.wq_hall_sync(p_id text) returns text
language plpgsql security definer set search_path to 'public' as $$
declare d watheqa_docs; q watheqa_docs; p jsonb; pp jsonb; root text; st text; ex bookings; cls text; rid text; r record; sl jsonb; s jsonb;
  conf uuid[] := '{}'; made int := 0; title text; res text; vh text; cand text[];
begin
  select * into d from watheqa_docs where id = p_id;
  if not found then return 'skip'; end if;

  if d.dir is distinct from 'out' then   -- ===== رد وارد =====
    rid := wq_hall_request_of(d.id);
    if rid is null and coalesce(d.subj, '') !~ '(حجز|جدز)' then return 'skip'; end if;
    if rid is not null then select * into q from watheqa_docs where id = rid; end if;
    cls := wq_hall_reply(d.body, d.actions);
    if cls = 'fwd' then delete from watheqa_hall_review where doc_id = d.id; return 'forward'; end if;
    if q.id is null then
      cand := wq_hall_candidates(d.id);
      perform wq_hall_review_set(d.id, coalesce(case cls when 'ok' then 'موافقة' when 'no' then 'رفض' end, 'رد غير واضح')
        || case when cardinality(cand) > 0 then ': طلبها المحتمل ' || array_to_string(cand, ' أو ') || ' (لم يُربط)' else ' لم يُعرف كتاب طلبها' end,
        jsonb_build_object('candidates', to_jsonb(cand)));
      return 'review';
    end if;
    if cls is null then perform wq_hall_review_set(d.id, 'رد غير واضح على الطلب ' || q.no || ': لم يُعرف أهو موافقة أم رفض', jsonb_build_object('request', q.no)); return 'review'; end if;
    root := coalesce(substring(q.no from '^\d{4}-\d{4}'), q.no);
    if cls = 'no' then
      update bookings set status = 'ملغى', updated_at = now(),
        data = data || jsonb_build_object('watheqa_docs', (select to_jsonb(array(select distinct x from jsonb_array_elements_text(coalesce(data->'watheqa_docs', '[]') || to_jsonb(d.no)) x))), 'reply', d.no, 'reply_state', 'رفض')
       where data->>'src' = 'watheqa' and data->>'watheqa_no' = root and status <> 'ملغى';
      update watheqa_hall_review set dismissed = true, reason = 'رُفض بالرد ' || d.no, updated_at = now() where doc_id = q.id;
      delete from watheqa_hall_review where doc_id = d.id;
      return 'refused';
    end if;
    if exists (select 1 from bookings where data->>'src' = 'watheqa' and data->>'watheqa_no' = root and status <> 'ملغى') then
      update bookings set status = 'مؤكد', updated_at = now(),
        data = data || jsonb_build_object('watheqa_docs', (select to_jsonb(array(select distinct x from jsonb_array_elements_text(coalesce(data->'watheqa_docs', '[]') || to_jsonb(d.no)) x))), 'reply', d.no, 'reply_state', 'موافقة')
       where data->>'src' = 'watheqa' and data->>'watheqa_no' = root and status <> 'ملغى';
      update watheqa_hall_review set dismissed = true, reason = 'حُسم بالموافقة ' || d.no, updated_at = now() where doc_id = q.id and conflict_ids = '{}';
      delete from watheqa_hall_review where doc_id = d.id;
      return 'confirmed';
    end if;
    -- موافقة بلا حجز بعد: القاعة والأيام من الرد إن ذكرها (قد يوافق على قاعة أو يوم دون غيره)، والوقت من الطلب لكل يوم
    p := wq_hall_parse(d.subj, d.body, d.doc_date); pp := wq_hall_parse(q.subj, q.body, q.doc_date);
    if (p->>'ok')::boolean then sl := p->'slots'; vh := p->>'hall';
    else
      vh := coalesce(p->>'hall', pp->>'hall');
      pp := wq_hall_slots(q.body, q.doc_date);   -- مواعيد الطلب ولو تعددت قاعاته
      sl := coalesce((select jsonb_agg(x) from jsonb_array_elements(pp->'slots') x
                       where p->'days' is null or (p->'days') @> jsonb_build_array(x->>'day')), '[]');
      if jsonb_array_length(sl) = 0 and p->'days' is not null and jsonb_array_length(wq_hall_times(q.body)) = 1 then
        sl := (select jsonb_agg(jsonb_build_object('day', x, 'from', wq_hall_times(q.body)->0->>'from', 'to', wq_hall_times(q.body)->0->>'to')) from jsonb_array_elements_text(p->'days') x);
      end if;
      if vh is null or jsonb_array_length(coalesce(sl, '[]')) = 0 or (p->'days' is not null and jsonb_array_length(sl) < jsonb_array_length(p->'days')) then
        perform wq_hall_review_set(d.id, 'موافقة على الطلب ' || q.no || ' وينقصها ' || concat_ws('، ', case when vh is null then 'القاعة' end,
          case when coalesce(p->'days', '[]') = '[]' and jsonb_array_length(coalesce(sl, '[]')) = 0 then 'التاريخ' end,
          case when jsonb_array_length(coalesce(sl, '[]')) = 0 or (p->'days' is not null and jsonb_array_length(sl) < jsonb_array_length(p->'days')) then 'الوقت' end),
          jsonb_build_object('hall', vh, 'days', p->'days', 'request', q.no));
        update watheqa_hall_review set dismissed = true, reason = 'السؤال على الرد ' || d.no, updated_at = now() where doc_id = q.id;
        return 'review';
      end if;
    end if;
    st := 'مؤكد'; d := q;
  else   -- ===== طلب صادر =====
    if coalesce(d.subj, '') !~ '(حجز|جدز)' then return 'skip'; end if;
    root := coalesce(substring(d.no from '^\d{4}-\d{4}'), d.no);
    p := wq_hall_parse(d.subj, d.body, d.doc_date);
    if (p->>'ok')::boolean then sl := p->'slots'; vh := p->>'hall';
    else perform wq_hall_review_set(d.id, p->>'reason', p); res := 'review'; end if;
    st := 'مبدئي';   -- لا رد بعد
  end if;

  if res is null then
    title := left(btrim(regexp_replace(d.subj, '^\s*(الرد على\s+)?(طلب\s+)?(الموافق[ةه] على\s+)?(تصريح\s+)?', '')), 120);
    for s in select x from jsonb_array_elements(sl) x loop
      select * into ex from bookings where data->>'watheqa_no' = root and bookings.hall = vh and day = (s->>'day')::date order by created_at limit 1;
      if not found then
        select * into ex from bookings where data->>'src' = 'watheqa' and bookings.hall = vh and day = (s->>'day')::date
          and t_from = (s->>'from')::time and t_to = (s->>'to')::time and status <> 'ملغى' order by created_at limit 1;
      end if;
      if found then
        update bookings set updated_at = now(), status = case when ex.status = 'ملغى' then ex.status when st = 'مؤكد' then 'مؤكد' else ex.status end,
          data = data || jsonb_build_object('watheqa_docs', (select to_jsonb(array(select distinct x from jsonb_array_elements_text(coalesce(data->'watheqa_docs', '[]') || to_jsonb(d.no)) x))))
         where id = ex.id;
      else
        begin
          insert into bookings(hall, day, t_from, t_to, status, data, created_by)
          values (vh, (s->>'day')::date, (s->>'from')::time, (s->>'to')::time, st,
            jsonb_build_object('title', title, 'type', 'أخرى', 'src', 'watheqa', 'watheqa_no', root, 'watheqa_id', d.id,
              'watheqa_docs', jsonb_build_array(d.no), 'notes', 'سُجّل تلقائيًا من كتاب وثيقة ' || d.no), null);
          made := made + 1;
        exception when exclusion_violation then
          conf := conf || array(select b.id from bookings b where b.hall = vh and b.day = (s->>'day')::date and b.status <> 'ملغى'
            and tsrange('2000-01-01'::date + b.t_from, '2000-01-01'::date + b.t_to) && tsrange('2000-01-01'::date + (s->>'from')::time, '2000-01-01'::date + (s->>'to')::time));
        end;
      end if;
    end loop;
    if cardinality(conf) > 0 then perform wq_hall_review_set(d.id, 'تعارض مع حجز قائم (لم يُكتب فوقه)', jsonb_build_object('hall', vh, 'slots', sl), conf); res := 'conflict';
    else delete from watheqa_hall_review where doc_id = d.id; res := case when made > 0 then 'booked' else 'linked' end; end if;
  end if;

  if st = 'مبدئي' then   -- ردوده الموجودة تُطبَّق الآن
    for r in select w.id from watheqa_docs w where w.dir is distinct from 'out' and w.id <> d.id
        and (w.parent = d.id or w.no like root || '-%' or root = any(coalesce(w.refs, '{}'))) order by w.no loop
      perform wq_hall_sync(r.id);
    end loop;
  end if;
  return res;
end $$;
revoke all on function public.wq_hall_sync(text), public.wq_hall_request_of(text), public.wq_hall_candidates(text) from public, anon, authenticated;

create or replace function public.ev_bookings() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare hn text;
begin
  if current_setting('jl.halls_backfill', true) = '1' then return null; end if;
  hn := coalesce((select name || ' — ' || venue from halls where id = new.hall), new.hall);
  if tg_op = 'INSERT' then
    perform notify_team('booking_new', 'حجز جديد: ' || hn, to_char(new.day, 'DD/MM/YYYY') || ' — ' || coalesce(nullif(new.data->>'title',''), new.data->>'comm', '') || ' — ' || coalesce(who(new.created_by),''), '#bk:' || new.id, new.created_by);
  elsif (new.status is distinct from old.status or new.day is distinct from old.day or new.t_from is distinct from old.t_from) and new.created_by is distinct from auth.uid() then
    perform notify(new.created_by, 'booking_changed', 'تعديل على حجزك: ' || hn, new.status || ' — ' || to_char(new.day, 'DD/MM/YYYY') || ' — بواسطة ' || coalesce(who(auth.uid()),''), '#bk:' || new.id);
  end if;
  return null;
end $function$;

create or replace function public.wq_hall_selftest() returns text language plpgsql stable as $$
declare r jsonb;
begin
  r := wq_hall_parse('طلب حجز قاعة علي ثنيان الغانم', 'بتاريخ 23/10/2026 … الجمعة 13/11/2026 من الساعة 5:00 مساءً إلى 9:30 مساءً', '06/11/2026');
  if not (r->>'ok')::boolean or r->>'hall' <> 'thunayan' or r->'slots' <> '[{"day": "2026-11-13", "from": "17:00", "to": "21:30"}]' then raise exception 'selftest 1: %', r; end if;
  r := wq_hall_parse('حفل', 'مسرح الوزارة الاربعاء 25/11/2026 من 6:00 الى 8:00 مساء', '06/11/2026');
  if r->'slots'->0->>'from' <> '18:00' or r->'slots'->0->>'to' <> '20:00' then raise exception 'selftest 2 (علامة النهاية تسري على البداية): %', r; end if;
  r := wq_hall_parse('حجز', 'مسرح الوزارة يوم 2026/09/16 من الساعة 6 الى الساعة 9', '23/08/2026');
  if (r->>'ok')::boolean then raise exception 'selftest 3 (وقت بلا ص/م لا يُخمَّن): %', r; end if;
  r := wq_hall_parse('حجز مسرح الجاليات بالمسجد الكبير', '19/12/2026 من 4:00 م إلى 8:00 م', '19/11/2026');
  if r->>'hall' <> 'gm-women' then raise exception 'selftest 4 (مسرح الجاليات = مسرح النساء): %', r; end if;
  r := wq_hall_parse('حجز القاعة الكبرى ومسرح النساء', '13/11/2026 من 4:00 م إلى 8:00 م', '21/10/2026');
  if (r->>'ok')::boolean then raise exception 'selftest 5 (قاعتان): %', r; end if;
  r := wq_hall_parse('حجز', 'التاريخ 24/02/2026 من الساعة 8:00 صباحا حتى الساعة 2:00 ظهرا قاعة ثنيان الغانم', '03/02/2026');
  if r->'slots'->0->>'from' <> '08:00' or r->'slots'->0->>'to' <> '14:00' then raise exception 'selftest 6 (صباحًا إلى ظهرًا): %', r; end if;
  r := wq_hall_parse('حجز ثنيان الغانم', 'موعد سابق 1/1/2026 من 4:00 م إلى 8:00 م', '06/11/2026');
  if (r->>'ok')::boolean then raise exception 'selftest 7 (تاريخ قبل الكتاب مرجع لا موعد): %', r; end if;
  r := wq_hall_parse('حجز صالة المسجد الكبير', 'صالة المحاضرات بالمسجد الكبير السبت 19 سبتمبر 2026م من 9:30 صباحا الى 1:00 ظهرا … الجمعة 25 سبتمبر 2026م من 4:00 مساء الى 8:00 مساء', '03/09/2026');
  if r->'slots' <> '[{"day": "2026-09-19", "from": "09:30", "to": "13:00"}, {"day": "2026-09-25", "from": "16:00", "to": "20:00"}]' then raise exception 'selftest 8 (لكل تاريخ وقته، وأسماء الشهور): %', r; end if;
  r := wq_hall_parse('حجز مسرح الجاليات', 'ونظرا لعدم توفر قاعة علي ثنيان الغانم في الموعد … الجمعة 11 سبتمبر 2026م من الساعة 5:00 مساء الى 9:30 مساء', '02/09/2026');
  if r->>'hall' <> 'gm-women' then raise exception 'selftest 9 (القاعة المنفية لا تُعدّ): %', r; end if;
  r := wq_hall_parse('حجز مسرح المسجد الكبير', 'الجمعة 21 اغسطس 2026م03:00 عصرا الى 09:00 مساءتكريم', '16/08/2026');
  if r->'slots'->0->>'from' <> '15:00' or r->'slots'->0->>'to' <> '21:00' then raise exception 'selftest 10 (عصرًا بلا «من»): %', r; end if;
  return 'ok';
end $$;

commit;
