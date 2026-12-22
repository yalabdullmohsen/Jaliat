-- الإصدار التلقائي للتصاريح من موافقات وثيقة (أمر يوسف 22/12/2026).
-- الموافقة الصريحة المكتملة تُصدر تصريحها على الخادم. أي غموض أو نقص أو تعارض أو مرفق لم يُقرأ يُحال إلى الموظف بسببه. لا رفض ولا إلغاء آليًا.
set local lock_timeout = '4s';

create table if not exists public.permit_auto (
  id bigint generated always as identity primary key, dept text not null, letter_id text not null, letter_no text not null, reply_id text not null, reply_no text not null default '',
  act_key text not null, act_id text, req_id uuid, permit_id uuid references public.permits(id) on delete set null,
  state text not null check (state in ('issued', 'review', 'waiting', 'skipped', 'dismissed')), reason text not null default '', detail jsonb not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), decided_by uuid, decided_at timestamptz, unique (letter_id, act_key));
create index if not exists permit_auto_state_idx on public.permit_auto(dept, state);
create index if not exists permit_auto_permit_idx on public.permit_auto(permit_id);
alter table public.permit_auto enable row level security;
revoke all on public.permit_auto from anon, authenticated;
grant select on public.permit_auto to authenticated;
drop policy if exists permit_auto_read on public.permit_auto;
create policy permit_auto_read on public.permit_auto for select to authenticated
  using ((select public.my_role()) is not null and dept = (select public.cur_dept()) and (select public.dept_ok((select public.cur_dept()))));
insert into public.data_sources(entity, label, source, key_col, writers, links, lifecycle, derived, tables)
  values ('permit_auto', 'الإصدار التلقائي للتصاريح', 'permit_auto', 'letter_id + act_key', 'الخادم، وقرار المخوّل بالتصاريح', 'watheqa_docs، acts، requests، permits', 'انتظار أو مراجعة ثم صدور أو تخطٍّ', 'سجل لا مصدر: التصريح نفسه في permits', '{permit_auto}')
  on conflict (entity) do update set tables = excluded.tables, source = excluded.source;

-- نص مدمج بلا مسافات ولا رموز: جدول كتابنا يصل من وثيقة ملتصق الخلايا
create or replace function private.pa_cmp(p text) returns text language sql immutable set search_path to 'pg_catalog', 'public' as
$$ select regexp_replace(public.wqx_norm(p), '[^ء-ي0-9]', '', 'g') $$;
create or replace function private.pa_days(p text) returns int[] language sql immutable set search_path to 'pg_catalog' as
$$ select coalesce(array_agg(d order by d), '{}') from unnest(array['الاحد', 'الاثنين', 'الثلاثاء', 'الاربعاء', 'الخميس', 'الجمعه', 'السبت']) with ordinality x(nm, o), lateral (select (o - 1)::int d) z
   where strpos(replace(p, 'صلاهالجمعه', ''), nm) > 0 $$;

-- حكم صارم على نص الرد: موافقة صريحة فقط. كل استثناء أو طلب أو تعارض أو شرط غير معروف يعود إلى الموظف
create or replace function public.permit_verdict(p_body text) returns jsonb language plpgsql immutable set search_path to 'pg_catalog', 'public' as $$
declare t text := regexp_replace(public.wqx_norm(p_body), '\s+', ' ', 'g'); u text; c text; x text;
begin
  if btrim(t) = '' then return jsonb_build_object('ok', false, 'why', 'نص الرد فارغ'); end if;
  -- صيغ معتادة لا تحمل قيدًا جديدًا
  u := regexp_replace(t, '(ولا|لا) ?يوجد (اي )?تعارض', ' ', 'g');
  u := regexp_replace(u, 'ويعتبر ملغيا اذا لم يبدا العمل به خلال شهرين', ' ', 'g');
  u := regexp_replace(u, '(وعدم|عدم) مخالفه ميثاق المسجد', ' ', 'g');
  x := substring(u from '(عدم|نعتذر|يتعذر|تعذر|ناسف|لا نوافق|غير موافق|رفض|لم يتم|عدا|استثناء|فقط|لكن|الا ان|غير ان|تعارض|الغاء|ملغي|ايقاف|تاجيل|تعديل|تغيير|بدلا|استبدال|استكمال|تزويد|موافاتنا|مبدئي|لحين|حتي يتم|قيد الدراس|للدراس|للنظر|سيتم)');
  if x is not null then return jsonb_build_object('ok', false, 'why', 'في الرد عبارة تحتاج قراءة: «' || x || '»'); end if;
  if u !~ '(تمت? الموافق|لا مانع|ليس لدي(ها|نا|هم) مانع|نوافق|نفيدكم بالموافق|موافق علي|تم التجديد|تم تجديد)' then return jsonb_build_object('ok', false, 'why', 'لا توجد موافقة صريحة في النص'); end if;
  c := btrim(substring(u from '((?:بشرط|شريطه|علي ان |مع الالتزام|مع ضروره|مع مراعاه|بعد التنسيق|مع التنسيق|وفق اللوائح).*)$'));
  if c is not null then
    c := btrim(regexp_replace(c, '[.؛\n(|].*$', ''));
    x := btrim(regexp_replace(' ' || regexp_replace(c, '[،,.\s]+', ' ', 'g') || ' ', '\s(بشرط|شريطه|علي|ان|مع|بعد|و|ضروره|مراعاه|التنسيق|المسبق|يتم|ائمه|امام|المساجد|المسجد|والالتزام|الالتزام|بتعاميم|بشروط|بقرارات|بلوائح|بنظم|باداب|وتعاميم|وقرارات|ولوائح|ونظم|وقوانين|وفق|اللوائح|والقوانين|والنظم|المعمول|بها|لدي|الوزاره|الصادره|عن|من|وتفضلوا|بقبول|فائق|وافر|الاحترام|والتقدير|التقدير|والاحترام)(?=\s)', '', 'g'));
    if x <> '' then return jsonb_build_object('ok', false, 'why', 'في الرد شرط غير معتاد: «' || left(x, 80) || '»', 'cond', c); end if;
    -- نص الشرط على التصريح من أصل الكتاب بإملائه، لا من النسخة الموحَّدة
    c := btrim(regexp_replace(substring(p_body from '((?:بشرط|شريط[ةه]|عل[ىي] [أا]ن |مع الالتزام|مع ضرور[ةه]|مع مراعا[ةه]|بعد التنسيق|مع التنسيق|وفق اللوائح)[^.؛\n(|]*)'), '[،,\s]*وتفضلوا.*$', ''));
    if coalesce(c, '') = '' then return jsonb_build_object('ok', false, 'why', 'تعذّر نقل نص الشرط من الرد'); end if;
    return jsonb_build_object('ok', true, 'cond', regexp_replace(c, '\s+', ' ', 'g'));
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- صفوف جدول كتابنا: من «الوقت» إلى الخاتمة، بترقيم متتابع
create or replace function private.pa_rows(p_body text) returns table(n int, seg text) language plpgsql immutable set search_path to 'pg_catalog', 'public' as $$
declare t text := private.pa_cmp(p_body); i int := 1; a int; b int; s text;
begin
  t := regexp_replace(t, '^.*?(اليوم(والتاريخ)?)(الوقت|التوقيت)', ''); t := regexp_replace(t, '(وتفضلوا|علمابان|المرفقات).*$', '');
  if left(t, 1) <> '1' then return; end if;
  a := 1;
  loop
    b := 0; s := substr(t, a + length(i::text));
    -- الصف التالي يبدأ برقمه بعد نهاية وقت (فجر، ظهر، مساء، ص، م) ويليه حرف
    b := regexp_instr(s, '(الفجر|الصبح|الظهر|العصر|المغرب|العشاء|الجمعه|صباحا|مساء|ظهرا|[0-9](ص|م))' || (i + 1) || '(?=[ء-ي])', 1, 1, 0);
    if b > 0 then b := b + length((regexp_match(substr(s, b), '^(الفجر|الصبح|الظهر|العصر|المغرب|العشاء|الجمعه|صباحا|مساء|ظهرا|[0-9](?:ص|م))'))[1]); end if;
    n := i; seg := case when b > 0 then left(s, b - 1) else s end; return next;
    exit when b = 0 or i >= 60; a := a + length(i::text) + b - 1; i := i + 1;
  end loop;
end $$;

-- هل يطابق الصف نشاطًا: كل المحاضرين، والمسجد، والأيام نفسها تمامًا، والوقت
create or replace function private.pa_match(p_seg text, p_lect text, p_mosque text, p_days int[], p_time text) returns boolean language plpgsql immutable set search_path to 'pg_catalog', 'public' as $$
declare s text := p_seg; w text; m text := private.pa_cmp(regexp_replace(btrim(coalesce(p_mosque, '')), '^(مسجد|جامع)\s+', '')); t text := private.pa_cmp(p_time); any_l boolean := false;
begin
  if coalesce(m, '') = '' or t = '' or cardinality(p_days) = 0 then return false; end if;
  for w in select private.pa_cmp(x) from regexp_split_to_table(coalesce(p_lect, ''), '\s*[/،]\s*|\s+و\s+') x loop
    continue when w = ''; any_l := true; if strpos(s, w) = 0 then return false; end if; s := replace(s, w, '|'); end loop;
  if not any_l or strpos(s, m) = 0 then return false; end if; s := replace(s, m, '|');
  if strpos(s, t) = 0 then return false; end if;
  return private.pa_days(replace(s, t, '|')) = p_days;
end $$;

create or replace function private.pa_int_days(p jsonb) returns int[] language sql immutable set search_path to 'pg_catalog', 'public' as
$$ select coalesce(array_agg(v::int order by v::int), '{}') from jsonb_array_elements_text(private.days_of(p)) v $$;

create or replace function private.permit_auto_cfg() returns jsonb language sql stable security definer set search_path to 'pg_catalog', 'public' as
$$ select coalesce((select value from public.settings where key = 'permit_auto'), '{}') $$;

-- إصدار تصريح واحد لنشاط قائم بعد اكتمال الفحوص. القالب والترقيم ورمز التحقق كما في الإصدار اليدوي
create or replace function private.permit_auto_issue(p_act public.acts, p_letter public.watheqa_docs, p_reply public.watheqa_docs, p_start date, p_end date, p_cond text, p_by uuid) returns public.permits
language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare a jsonb := p_act.data; t date := (now() at time zone 'Asia/Kuwait')::date; ds jsonb := private.days_of(p_act.data); prev jsonb; d date; x jsonb; p public.permits; topic text; hd text; f text := 'DD/MM/YYYY'; rd date := public.permit_wq_date(p_reply.doc_date);
begin
  select data into prev from public.permits where act_id = p_act.id order by issued_at desc limit 1;
  d := greatest(p_start, t); if a->>'type' ~ 'درس' then while not ds @> to_jsonb(extract(dow from d)::int) loop d := d + 1; end loop; end if;
  topic := btrim(coalesce(nullif(prev->>'topic', ''), a->>'title', ''));
  if topic = '' or topic ~ '^(طلب|موافقة|كتاب)(\s|$|[(:–-])' or topic ~ '(تجديد|إقامة|اقامة|إيقاف|تعديل)\s+(دروس|أنشطة|انشطة|نشاط)' or topic ~ '^(درس|دروس|محاضرة|دورة|نشاط)$' then topic := coalesce(nullif(a->>'type', ''), 'درس ديني'); end if;
  hd := coalesce(nullif((select value->>'head' from public.settings where key = 'permit_assets'), ''), (select q.data->>'head' from public.permits q where q.dept = p_act.dept and coalesce(q.data->>'head', '') <> '' order by q.issued_at desc limit 1));
  x := jsonb_build_object('rep', 'weekly') || jsonb_strip_nulls(jsonb_build_object('rep', prev->'rep', 'nth', prev->'nth'))
    || private.permit_time(a->>'time', ds, coalesce(prev, '{"rep":"weekly"}'))
    || jsonb_build_object('sheikh', regexp_replace(btrim(a->>'lect'), '\s+/\s+', ' و ', 'g'), 'mosque', private.mosque_label(p_act.dept, a->>'mosque', a->>'gov'), 'topic', topic, 'kind', coalesce(nullif(a->>'type', ''), 'درس ديني'),
         'lang', coalesce(nullif(a->>'lang', ''), prev->>'lang', (select c.lang from public.comms_n c where c.dept = p_act.dept and c.name = a->>'comm' limit 1), ''),
         'date', d::text, 'head', hd, 'dur', 'من ' || to_char(p_start, f) || ' إلى ' || to_char(p_end, f), 'comm', a->>'comm',
         'note', case when coalesce(p_cond, '') <> '' then 'شروط الموافقة: ' || p_cond else 'موافقة ' || p_letter.no || ' سارية حتى ' || to_char(p_end, f) end,
         'book', jsonb_build_object('no', p_letter.no, 'req', p_letter.no, 'date', rd::text, 'to', p_end::text), 'auto', jsonb_build_object('reply', p_reply.no, 'at', now(), 'by', p_by));
  insert into public.permits(data, until, act_id, dept, issued_by) values (x, p_end, p_act.id, p_act.dept, p_by) returning * into p;
  return p;
end $$;

-- معالجة رد واحد: كل صف في كتابنا قرار مستقل
create or replace function private.permit_auto_reply(p_reply_id text, p_key text default null, p_by uuid default null) returns jsonb
language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare w public.watheqa_docs; l public.watheqa_docs; cfg jsonb := private.permit_auto_cfg(); v jsonb; dp text; t date := (now() at time zone 'Asia/Kuwait')::date; rd date; ren text; s date; e date; m text[]; doc jsonb;
  att text; why0 text; ov0 text; wait0 text; can boolean; nrows int; r record; a public.acts; rq public.requests; ra jsonb; k text; why text; st text; det jsonb; p public.permits; tab boolean; rb text; rrows text[]; cnt int; mid text; hit int; other text; prevst text; u uuid; n_iss int := 0; n_rev int := 0; i int; gv text; newact boolean; miss text[];
begin
  select * into w from public.watheqa_docs where id = p_reply_id; if not found or w.dir is distinct from 'in' or w.parent is null then return '{"skip":"no_parent"}'; end if;
  select * into l from public.watheqa_docs where id = w.parent; if not found or l.dir is distinct from 'out' or l.dept is distinct from w.dept then return '{"skip":"not_ours"}'; end if;
  dp := l.dept; perform pg_advisory_xact_lock(hashtext('permit_auto:' || l.id)); perform set_config('app.dept', dp, true);
  rd := public.permit_wq_date(w.doc_date);

  -- أ) ما يخص الكتاب كله
  v := public.permit_verdict(w.body);
  if not (v->>'ok')::boolean then ov0 := v->>'why'; end if;
  if w.parent_by not in ('ref', 'thread', 'human') then why0 := coalesce(why0, 'ربط الرد بكتابنا تقديري، أكّده من مركز وثيقة'); end if;
  if rd is null then why0 := coalesce(why0, 'تاريخ الرد غير معروف'); end if;
  select w2.no into other from public.watheqa_docs w2 where w2.parent = l.id and w2.id <> w.id and w2.dir = 'in' and coalesce(w2.kind, '') <> 'موافقة' and coalesce(w2.body, '') <> '' limit 1;
  if other is not null then why0 := coalesce(why0, 'على كتابنا رد آخر غير موافقة: ' || other); end if;
  select state into att from public.wq_att_queue where doc_id = w.id;
  if att = 'complete' and w.att_text is null and coalesce(jsonb_array_length(w.att_meta), 0) > 0 or att in ('unchecked', 'in_progress', 'temp_failed') or att is null then wait0 := 'بانتظار قراءة مرفقات الرد'; end if;
  if att = 'needs_review' then ov0 := coalesce(ov0, 'تعذّر فتح مرفقات الرد في وثيقة، تأكد منها ثم أصدر'); end if;
  if att = 'complete' and btrim(coalesce(w.att_text, '')) <> '' then
    if public.wqx_norm(w.att_text) ~ '(عدم الموافق|نعتذر|يتعذر|لا نوافق|عدا|استثناء|تعارض)' and public.wqx_norm(w.att_text) !~ 'لا ?يوجد (اي )?تعارض' then ov0 := coalesce(ov0, 'في مرفق الرد عبارة تحتاج قراءة'); end if; end if;
  if wait0 is not null and (w.synced_at < now() - interval '24 hours' or p_by is not null) then ov0 := coalesce(ov0, 'لم تكتمل قراءة مرفقات الرد خلال يوم'); wait0 := null; end if;
  if p_by is not null then ov0 := null; end if;   -- قرأها المخوّل وقرر

  -- ب) المدة: موافقة مسجلة، ثم تاريخان صريحان في كتابنا، ثم اليوم التالي لنهاية الموافقة المجدَّدة، ثم تاريخ الرد. ستة أشهر حدًّا أقصى
  ren := (regexp_match(coalesce(l.subj, '') || ' ' || coalesce(l.body, ''), 'تجديد[^0-9]{0,60}(\d{4}-\d{4})'))[1];
  select x into doc from public.refs f, jsonb_array_elements(f.data->'list') x where f.id = private.ref_id(dp, 'docs') and x->>'no' = l.no limit 1;
  if doc is not null then s := private.iso_date(doc->>'start'); e := private.iso_date(doc->>'end'); end if;
  if e is null then
    m := regexp_match(l.body, 'من\s+(\d{1,2}/\d{1,2}/20\d\d)\s*م?\s*(?:إلى|الى)\s+(\d{1,2}/\d{1,2}/20\d\d)');
    if m is not null then s := to_date(m[1], 'DD/MM/YYYY'); e := to_date(m[2], 'DD/MM/YYYY');
    else
      if ren is not null then select private.iso_date(x->>'end') + 1 into s from public.refs f, jsonb_array_elements(f.data->'list') x where f.id = private.ref_id(dp, 'docs') and x->>'no' = ren order by x->>'end' desc limit 1; end if;
      s := coalesce(s, rd); e := (s + interval '6 months')::date - 1;
    end if; end if;
  if s is null or e is null or e < s then why0 := coalesce(why0, 'مدة الموافقة غير واضحة'); elsif e < t then why0 := coalesce(why0, 'مدة الموافقة انتهت'); elsif e > (s + interval '6 months')::date and doc is null then why0 := coalesce(why0, 'مدة الموافقة أطول من ستة أشهر'); end if;

  -- ج) الرد الذي يذكر جدولًا أو يومًا: كل صف يجب أن يَرِد فيه بمسجده ويومه ووقته (الموافقة الجزئية)
  rb := private.pa_cmp(w.body); tab := cardinality(private.pa_days(rb)) > 0 or strpos(w.body, '|') > 0;
  gv := (regexp_match(public.wqx_norm(concat_ws(' ', w.signer, w.body)), 'مساجد (?:محافظه )?(العاصمه|حولي|الفروانيه|الاحمدي|الجهراء|مبارك الكبير)'))[1];

  select count(*) into nrows from private.pa_rows(l.body);
  for r in select * from private.pa_rows(l.body) union all select 0, null where not exists (select 1 from private.pa_rows(l.body)) order by 1 loop
    a := null; rq := null; ra := null; why := why0; can := false; st := null; det := jsonb_build_object('row', r.n); newact := false; k := 'row:' || r.n;
    if r.seg is null then why := coalesce(why, 'جدول كتابنا غير مقروء آليًا');
    else
      -- النشاط القائم: من الموافقة المجدَّدة أو المسجَّل برقم كتابنا
      select count(*), min(x.id) into cnt, k from public.acts x left join public.mosques_n q on q.dept = x.dept and q.id = x.data->>'mosque'
        where x.dept = dp and x.data->>'doc' in (l.no, ren) and coalesce(x.data->>'status', '') not in ('ملغى', 'مكتمل') and private.pa_match(r.seg, x.data->>'lect', q.name, private.pa_int_days(x.data), x.data->>'time');
      if cnt = 1 then select * into a from public.acts where id = k; k := 'act:' || a.id;
      elsif cnt > 1 then k := 'row:' || r.n; why := coalesce(why, 'الصف يطابق أكثر من نشاط');
      else
        k := 'row:' || r.n;
        -- طلب بوابة مفتوح يطابق الصف
        select count(*) into cnt from public.requests z, jsonb_array_elements(case when jsonb_typeof(z.data->'acts') = 'array' then z.data->'acts' else '[]' end) q(x) where z.dept = dp and z.status in ('بانتظار الموافقة', 'قيد المراجعة', 'معتمد', 'جديد') and z.data->>'kind' in ('جديد', 'نشاط غير مسجل') and z.created_at::date <= coalesce(public.permit_wq_date(l.doc_date), t)
          and private.pa_match(r.seg, q.x->>'lect', q.x->>'mosRaw', private.pa_int_days(q.x), q.x->>'time');
        if cnt = 1 then
          select z.* into rq from public.requests z, jsonb_array_elements(z.data->'acts') q(x) where jsonb_typeof(z.data->'acts') = 'array' and z.dept = dp and z.status in ('بانتظار الموافقة', 'قيد المراجعة', 'معتمد', 'جديد') and z.data->>'kind' in ('جديد', 'نشاط غير مسجل') and z.created_at::date <= coalesce(public.permit_wq_date(l.doc_date), t) and private.pa_match(r.seg, q.x->>'lect', q.x->>'mosRaw', private.pa_int_days(q.x), q.x->>'time') limit 1;
          select q.x, q.o into ra, i from jsonb_array_elements(rq.data->'acts') with ordinality q(x, o) where private.pa_match(r.seg, q.x->>'lect', q.x->>'mosRaw', private.pa_int_days(q.x), q.x->>'time') limit 1; k := 'req:' || rq.id || ':' || i;
        elsif cnt > 1 then why := coalesce(why, 'أكثر من طلب بوابة يطابق الصف');
        else why := coalesce(why, 'لا نشاط ولا طلب بوابة يطابق الصف ' || r.n || ' في كتابنا'); end if;
      end if;
    end if;
    continue when p_key is not null and p_key <> k and p_key <> 'row:' || r.n;
    select state into prevst from public.permit_auto where letter_id = l.id and act_key = k; continue when prevst in ('issued', 'skipped', 'dismissed') and p_by is null or prevst = 'issued';

    if a.id is null and ra is not null and coalesce(why, '') = '' then
      mid := private.mosque_find(dp, ra->>'mosRaw', coalesce(ra->>'area', (select min(q.area) from public.mosques_n q where q.dept = dp and private.mosque_key(q.name) = private.mosque_key(ra->>'mosRaw') and strpos(r.seg, private.pa_cmp(q.area)) > 0)));
      if mid is null then why := 'المسجد «' || coalesce(ra->>'mosRaw', '') || '» غير محدد في سجل المساجد'; end if;
      a.id := 'ap' || left(md5(l.id || k), 12); a.dept := dp; newact := true;
      a.data := jsonb_build_object('n', coalesce((select max((x.data->>'n')::int) from public.acts x where x.data->>'n' ~ '^\d{1,9}$'), 0) + 1, 'type', coalesce(nullif(ra->>'type', ''), 'درس ديني'), 'comm', coalesce(rq.data->>'comm', ''), 'mosque', coalesce(mid, ''),
        'gov', coalesce((select q.gov from public.mosques_n q where q.dept = dp and q.id = mid), ra->>'gov', ''), 'days', private.days_of(ra), 'daily', false, 'time', btrim(ra->>'time'), 'lect', regexp_replace(btrim(ra->>'lect'), '\s+', ' ', 'g'), 'title', coalesce(ra->>'title', ''),
        'start', greatest(s, t)::text, 'end', e::text, 'status', 'مجدول', 'doc', l.no, 'notes', 'أُضيف تلقائيًا من موافقة ' || w.no || ' على الطلب ط-' || rq.no);
    end if;

    if why is null and ov0 is not null then why := ov0; can := true; end if;
    -- د) ما يخص النشاط
    if a.id is not null and why is null then
      if cfg->'hold' ? a.id then why := 'النشاط له حكم خاص ولا يصدر له تصريح تلقائي';
      elsif coalesce(a.data->>'status', '') <> 'مجدول' then why := 'حالة النشاط: ' || coalesce(a.data->>'status', 'غير محددة');
      elsif coalesce(a.data->>'notes', '') ~ '⚠' and p_by is null then why := 'على النشاط ملاحظة تحذير تحتاج قرارًا'; can := true;
      elsif coalesce(a.data->>'type', '') !~ 'درس' and m is null then why := 'محاضرة أو دورة: مواعيدها غير صريحة في الكتاب';
      elsif coalesce(a.data->>'rep', 'weekly') not in ('', 'weekly') and not exists (select 1 from public.permits q where q.act_id = a.id) then why := 'تكرار النشاط شهري: حدّد موعده';
      end if;
      if why is null then
        miss := array_remove(public.permit_missing(a.data || jsonb_build_object('start', s::text)), 'التاريخ');
        if cardinality(miss) > 0 then why := 'بيانات ناقصة: ' || array_to_string(miss, '، '); end if; end if;
      if why is null and gv is not null and public.wqx_norm(a.data->>'gov') <> gv then why := 'الرد من إدارة مساجد ' || gv || ' والمسجد في ' || coalesce(a.data->>'gov', 'محافظة غير محددة'); end if;
      if why is null and tab then
        select regexp_replace(name, '^مسجد\s+', '') into other from public.mosques_n where dept = dp and id = a.data->>'mosque';
        rrows := case when strpos(w.body, '|') > 0 then array(select private.pa_cmp(z) from regexp_split_to_table(w.body, '\n|(?<=\D)(?=\d{1,2}\s+[ء-ي])') z where strpos(z, '|') > 0) else null end;
        if rrows is null or cardinality(rrows) = 0 then rrows := array(select z.seg from private.pa_rows(w.body) z); end if;
        if cardinality(rrows) = 0 and nrows = 1 then rrows := array[rb]; end if;
        select count(*) into hit from unnest(rrows) z where strpos(z, private.pa_cmp(other)) > 0 and private.pa_days(replace(replace(z, private.pa_cmp(other), '|'), private.pa_cmp(a.data->>'time'), '|')) @> private.pa_int_days(a.data) and strpos(z, private.pa_cmp(a.data->>'time')) > 0;
        if hit = 0 then why := 'لم يَرِد هذا الموعد في جدول الموافقة'; end if;
      end if;
      if why is null and exists (select 1 from public.portal_accounts q where q.dept = dp and q.comm = a.data->>'comm' and q.role = 'منسق') and not exists (select 1 from public.portal_accounts q where q.dept = dp and q.comm = a.data->>'comm' and q.role = 'منسق' and not public.pa_blocked(q.phone)) then why := 'منسق الجالية موقوف'; end if;
      if why is null then
        select p2.no into other from public.permits p2 where p2.act_id = a.id and not coalesce(p2.revoked, false) and (p2.data->'book'->>'no' = l.no or p2.until >= e) limit 1;
        if found then why := 'له تصريح ساري: ' || other; st := 'skipped'; end if; end if;
      if why is null then
        select p2.no into other from public.permits p2 join public.acts x on x.id = p2.act_id where p2.dept = dp and not coalesce(p2.revoked, false) and p2.until >= greatest(s, t) and x.id <> a.id and x.data->>'mosque' = a.data->>'mosque' and coalesce(x.data->>'status', '') = 'مجدول'
           and private.pa_int_days(x.data) && private.pa_int_days(a.data) and private.pa_cmp(x.data->>'time') = private.pa_cmp(a.data->>'time') and coalesce(x.data->>'rep', 'weekly') in ('', 'weekly') limit 1;
        if found then why := 'تعارض مع التصريح ' || other || ' في المسجد والوقت نفسيهما'; end if; end if;
    end if;
    det := det || jsonb_strip_nulls(jsonb_build_object('lect', coalesce(a.data->>'lect', ra->>'lect'), 'mosque', private.mosque_label(dp, a.data->>'mosque', a.data->>'gov'), 'seg', case when a.id is null then left(r.seg, 160) end, 'start', s, 'end', e, 'cond', v->>'cond', 'can', case when can then true end));

    if why is null and wait0 is null then
      begin
        if newact then insert into public.acts(id, data, dept, updated_by) values (a.id, a.data, dp, p_by) on conflict (id) do nothing; select * into a from public.acts where id = a.id; end if;
        p := private.permit_auto_issue(a, l, w, s, e, v->>'cond', p_by);
        -- الموافقة تدخل سجل «الموافقات» عند أول تصريح لها
        update public.refs f set data = jsonb_set(f.data, '{list}', (f.data->'list') || jsonb_build_array(jsonb_build_object('no', l.no, 'date', rd::text, 'subj', 'موافقة ' || coalesce(nullif(a.data->>'type', ''), 'درس ديني') || '، ' || coalesce(a.data->>'comm', ''), 'comm', coalesce(a.data->>'comm', ''), 'start', s::text, 'end', e::text, 'notes', 'رد ' || w.no || case when ren is not null then '، تجديد ' || ren else '' end)))
          where f.id = private.ref_id(dp, 'docs') and not exists (select 1 from jsonb_array_elements(f.data->'list') x where x->>'no' = l.no);
        if rq.id is not null then
          update public.requests z set data = z.data || jsonb_build_object('doc', l.no, 'permits', (case when jsonb_typeof(z.data->'permits') = 'array' then z.data->'permits' else '[]' end) || to_jsonb(p.id::text)), updated_at = now() where z.id = rq.id returning * into rq;
          -- الطلب يكتمل بصدور تصاريح كل أنشطته. «معتمد» قرار رسمي لرئيس القسم فلا يضعه النظام
          if rq.status <> 'معتمد' and jsonb_array_length(rq.data->'permits') >= jsonb_array_length(rq.data->'acts') then update public.requests z set status = 'مكتمل', data = z.data || jsonb_build_object('reply', 'صدرت الموافقة والتصريح، وهو متاح في «التصاريح» بالبوابة.', 'reply_at', now()) where z.id = rq.id; end if;
        end if;
        insert into public.permit_auto(dept, letter_id, letter_no, reply_id, reply_no, act_key, act_id, req_id, permit_id, state, reason, detail, decided_by, decided_at) values (dp, l.id, l.no, w.id, w.no, k, a.id, rq.id, p.id, 'issued', '', det || jsonb_build_object('no', p.no), p_by, case when p_by is not null then now() end)
          on conflict (letter_id, act_key) do update set reply_id = excluded.reply_id, reply_no = excluded.reply_no, act_id = excluded.act_id, req_id = excluded.req_id, permit_id = excluded.permit_id, state = 'issued', reason = '', detail = excluded.detail, updated_at = now(), decided_by = excluded.decided_by, decided_at = excluded.decided_at;
        insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op, new_v) values (p_by, case when p_by is null then 'auto' else 'permit' end, 'permits', p.id::text, 'auto_issue', jsonb_build_object('no', p.no, 'letter', l.no, 'reply', w.no, 'act', a.id, 'start', s, 'end', e, 'cond', v->>'cond'));
        n_iss := n_iss + 1; continue;
      exception when others then why := 'لم يكتمل الإصدار: ' || left(sqlerrm, 160); end;
    end if;
    st := case when why is null then 'waiting' when st = 'skipped' then 'skipped' else 'review' end; n_rev := n_rev + 1;
    select reason into other from public.permit_auto where letter_id = l.id and act_key = k;
    insert into public.permit_auto(dept, letter_id, letter_no, reply_id, reply_no, act_key, act_id, req_id, state, reason, detail) values (dp, l.id, l.no, w.id, w.no, k, case when newact then null else a.id end, rq.id, st, coalesce(why, wait0), det)
      on conflict (letter_id, act_key) do update set reply_id = excluded.reply_id, reply_no = excluded.reply_no, state = excluded.state, reason = excluded.reason, detail = excluded.detail, updated_at = now();
    if st = 'review' and other is distinct from why and p_by is null then for u in select * from public.permit_notify_recipients() loop perform public.notify(u, 'permit_missing', 'موافقة تحتاج مراجعتك قبل التصريح: ' || l.no, why, '#permits'); end loop; end if;
  end loop;
  perform set_config('app.dept', '', true);
  return jsonb_build_object('issued', n_iss, 'review', n_rev);
end $$;

-- الدورة: كل ردود الموافقة الواصلة منذ التشغيل ولم تكتمل. ما نقصت بياناته يُعاد فحصه، فيصدر وحده متى اكتمل
create or replace function public.permit_auto_run() returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare cfg jsonb := private.permit_auto_cfg(); r record; o jsonb := '[]'; x jsonb;
begin
  if coalesce((cfg->>'on')::boolean, false) is not true or cfg->>'since' is null then return '{"off":true}'; end if;
  if not pg_try_advisory_xact_lock(hashtext('permit_auto_run')) then return '{"busy":true}'; end if;
  for r in select w.id, w.no from public.watheqa_docs w where w.dir = 'in' and w.kind = 'موافقة' and w.parent is not null and w.synced_at >= (cfg->>'since')::timestamptz and public.permit_wq_date(w.doc_date) >= (cfg->>'since')::timestamptz::date - 3 and public.wq_is_jaliyat(w.subj, w.body)
             and exists (select 1 from public.watheqa_docs p where p.id = w.parent and p.dir = 'out' and p.subj ~ 'درس|دروس|محاضر|دور|حلق')
             and (not exists (select 1 from public.permit_auto a where a.letter_id = w.parent) or exists (select 1 from public.permit_auto a where a.letter_id = w.parent and a.state in ('waiting', 'review') and a.updated_at < now() - interval '10 minutes'))
           order by w.synced_at limit 20 loop
    begin x := private.permit_auto_reply(r.id); exception when others then x := jsonb_build_object('error', left(sqlerrm, 200)); insert into public.health_events(key, source, severity, message, action) values ('permit_auto', 'التصاريح التلقائية', 'حرج', 'تعذّرت معالجة الرد ' || r.no || ': ' || left(sqlerrm, 160), 'راجع permit_auto_run') on conflict (key) do update set last_seen = now(), hits = health_events.hits + 1, message = excluded.message, status = 'مفتوح', closed_at = null; end;
    o := o || jsonb_build_array(jsonb_build_object('reply', r.no) || x);
  end loop;
  return jsonb_build_object('done', o);
end $$;
revoke all on function public.permit_auto_run() from public, anon, authenticated;

-- قرار المخوّل بالتصاريح: «أصدر» بعد قراءته المرفقات أو الملاحظة، أو «لا يحتاج». النقص والتعارض لا يُتجاوزان
create or replace function public.permit_auto_decide(p_id bigint, p_issue boolean) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare a public.permit_auto; x jsonb;
begin
  if not coalesce(public.my_can_permit(), false) then raise exception 'إصدار التصاريح للمخوّل فقط' using errcode = '42501'; end if;
  select * into a from public.permit_auto where id = p_id and dept = public.cur_dept_strict() and state in ('review', 'waiting', 'skipped') for update; if not found then raise exception 'غير موجود أو محسوم' using errcode = 'P0002'; end if;
  if not p_issue then
    update public.permit_auto set state = 'dismissed', decided_by = auth.uid(), decided_at = now(), updated_at = now() where id = a.id;
    insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op, new_v) values (auth.uid(), public.my_role(), 'permit_auto', a.id::text, 'dismiss', jsonb_build_object('letter', a.letter_no, 'reason', a.reason)); return '{"ok":true}'; end if;
  x := private.permit_auto_reply(a.reply_id, a.act_key, auth.uid());
  select * into a from public.permit_auto where id = p_id;
  return jsonb_build_object('ok', a.state = 'issued', 'state', a.state, 'reason', a.reason, 'permit', a.permit_id, 'no', a.detail->>'no');
end $$;
revoke all on function public.permit_auto_decide(bigint, boolean) from public, anon;
grant execute on function public.permit_auto_decide(bigint, boolean) to authenticated;
revoke all on function public.permit_verdict(text) from public, anon;
grant execute on function public.permit_verdict(text) to authenticated, service_role;
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('injaz-permit-auto', '* * * * *', 'select public.permit_auto_run()'); end if; end $$;
-- التصريح يحمل موافقته في book: لا يُحسب متجاوزًا إن كان ضمن مدتها (تجديد صدر قبل نهاية الموافقة السابقة)
do $$ declare s text; begin
  if to_regprocedure('public.source_conflicts()') is null then return; end if; s := pg_get_functiondef('public.source_conflicts()'::regprocedure);
  if position('book' in s) = 0 then execute replace(s, 'x on x.en < p.until', 'x on greatest(x.en, private.iso_date(p.data->''book''->>''to'')) < p.until'); end if; end $$;
