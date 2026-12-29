-- تراجع v831b: نصوص الدوال كما كانت على القاعدة قبله حرفيًا
CREATE OR REPLACE FUNCTION public.jln_portal_expiry_push()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d record; k int; td date := (now() at time zone 'Asia/Kuwait')::date;
begin for d in select x.comm, x.no, coalesce(z.u, x.e) e from (select distinct on (x->>'no') x->>'comm' comm, x->>'no' no, (x->>'end')::date e from refs r, jsonb_array_elements(r.data->'list') x where r.id = public.jl_ref('docs') and x->>'end' ~ '^\d{4}-\d{2}-\d{2}$' order by x->>'no', x->>'end' desc) x
    left join (select q.doc, min(q.until) u from lesson_due(public.cur_dept()) q group by q.doc) z on z.doc = x.no
   where coalesce(z.u, x.e) - td in (14, 3, 0) and not exists (select 1 from renew_answers a where a.doc_no = x.no) and pa_renew_req(x.no) is null loop
    k := d.e - td;
    perform portal_notify(t.comm, case k when 14 then 'فُتح تجديد موافقتك اليوم' when 0 then 'انتهت موافقتك اليوم' else 'موافقتك تقترب من نهايتها' end,
      'الموافقة ' || d.no || case when k = 0 then ' تنتهي اليوم ' else ' تنتهي في ' end || to_char(d.e, 'DD/MM/YYYY') || '. افتح البوابة واضغط «تجديد»')
      from (select distinct a.comm from portal_accounts a where a.active and (a.comm = d.comm or nullif(pa_family(a.comm), '') = d.comm)) t;
  end loop; end $function$;
CREATE OR REPLACE FUNCTION public.permit_check_act(p_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a jsonb; dp text; ep date := permit_epoch_day(); ad date; miss text[]; h text; u record; nm text;
begin
  if ep is null then return; end if;
  select data, dept into a, dp from acts where id = p_id; if not found then return; end if;
  if btrim(coalesce(a->>'doc', '')) = '' or public.act_effective_status(a, dp) in ('ملغى', 'مكتمل', 'منتهٍ') then return; end if;
  if exists (select 1 from permits p where p.act_id = p_id and not coalesce(p.revoked, false)) or exists (select 1 from settings where key = 'pdone:' || p_id) then return; end if;
  ad := permit_appr_date(a->>'doc'); if ad is null or ad < ep then return; end if;
  miss := permit_missing(a);
  if cardinality(miss) = 0 then delete from permit_miss_log where act_id = p_id; return; end if;
  h := md5(array_to_string(miss, '|'));
  if exists (select 1 from permit_miss_log l where l.act_id = p_id and l.miss_hash = h) then return; end if;
  insert into permit_miss_log(act_id, miss_hash, at) values (p_id, h, now()) on conflict (act_id) do update set miss_hash = excluded.miss_hash, at = now();
  nm := coalesce(nullif(btrim(a->>'lect'), ''), nullif(btrim(a->>'title'), ''), 'نشاط رقم ' || coalesce(a->>'n', ''));
  for u in select id from permit_notify_recipients() as id loop
    perform notify(u.id, 'permit_missing', 'موافقة تحتاج تصريحًا وبياناتها ناقصة: ' || nm,
      'ناقص: ' || array_to_string(miss, '، ') || ' — اضغط لفتح النشاط وإكماله', '#act:' || p_id);
  end loop;
end $function$;
CREATE OR REPLACE FUNCTION public.permit_excluded_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare a public.permit_auto; dup text;
begin
  -- المستثنى في رد الجهة لا يصدر له تصريح من أي زر، ولو لم يكن له نشاط أو كُتب رقم الرد بدل كتابنا (طلب يوسف 27/12/2026)
  if tg_op = 'INSERT' and not coalesce(new.revoked, false) then dup := private.permit_cut_why(new.dept, coalesce(nullif(btrim(new.data->'book'->>'no'), ''), (select x.data->>'doc' from public.acts x where x.id = new.act_id)), new.data); if dup is not null then raise exception 'لا يصدر تصريح لدرس استثنته الجهة. %', dup using errcode = '22023'; end if; end if;
  if new.act_id is null then return new; end if;
  select * into a from public.permit_auto x where x.act_id = new.act_id and x.letter_no = new.data->'book'->>'no' and x.detail->>'dec' in ('no', 'time') and x.state in ('excluded', 'dismissed') limit 1;
  if found then raise exception 'الموافقة % استثنت هذا الدرس: %', a.letter_no, a.reason using errcode = '22023'; end if;
  -- الدرس الواحد في الموافقة الواحدة له تصريح ساري واحد لكل موعد، من الإصدار اليدوي والتلقائي معًا
  select p.no into dup from public.permits p where p.act_id = new.act_id and p.dept = new.dept and not coalesce(p.revoked, false) and not coalesce(new.revoked, false) and coalesce(new.data->'book'->>'no', '') <> '' and p.data->'book'->>'no' = new.data->'book'->>'no' and p.data->>'time' is not distinct from new.data->>'time' limit 1;
  if dup is not null then raise exception 'لهذا الدرس تصريح ساري من الموافقة نفسها: %', dup using errcode = '23505'; end if;
  -- الدرس نفسه بمحاضره ومسجده ويومه ووقته لا يصدر له تصريح ثان ينتهي مع الساري، ولو تكرر نشاطه أو كتابه
  if not coalesce(new.revoked, false) and coalesce(new.data->>'rep', 'weekly') in ('', 'weekly') and private.days_of(new.data) <> '[]' then
    select p.no into dup from public.permits p join public.acts x on x.id = p.act_id join public.acts y on y.id = new.act_id where p.dept = new.dept and not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date and p.until >= new.until - 30 and coalesce(p.data->>'rep', 'weekly') in ('', 'weekly')
      and x.data->>'mosque' = y.data->>'mosque' and private.lect_key(p.data->>'sheikh') = private.lect_key(new.data->>'sheikh') and private.days_of(p.data) = private.days_of(new.data) and private.pa_cmp(regexp_replace(p.data->>'time', '^[^،]*،\s*', '')) = private.pa_cmp(regexp_replace(new.data->>'time', '^[^،]*،\s*', '')) limit 1;
    if dup is not null then raise exception 'لهذا الدرس تصريح ساري: %. ألغه أولًا إن أردت بديلًا عنه', dup using errcode = '23505'; end if; end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.permit_wq_date(t text)
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select case when t ~ '\d{2}/\d{2}/\d{4}' then to_date(substring(t from '\d{2}/\d{2}/\d{4}'), 'DD/MM/YYYY') end $function$;
CREATE OR REPLACE FUNCTION private.approval_rows(p_dept text, p_no text, p_comm text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin return (
 with dc as (select private.iso_date(d->>'end') e, d->>'subj' subj from public.refs r, jsonb_array_elements(r.data->'list') d where r.id = private.ref_id(p_dept, 'docs') and d->>'no' = p_no and coalesce(d->>'subj', '') !~ '(حجز|محاضر|دور[ةه]|قاع[ةه])' limit 1),
 l as (select w.body from public.watheqa_docs w where w.dept = p_dept and w.no = p_no and w.dir = 'out' and coalesce(w.subj, '') !~ '(حجز|محاضر|دور[ةه]|قاع[ةه])' and exists (select 1 from dc) limit 1),
 rw as materialized (select z.n::int n, replace(regexp_replace(z.seg, 'وو', 'و', 'g'), 'الفحاحيل', 'الفحيحيل') seg, private.pa_row_raw(l.body, z.n, z.seg) raw, private.pa_days(z.seg) ds, regexp_replace((regexp_match(private.pa_row_raw(l.body, z.n, z.seg), '(بعد (?:صلاة )?(?:الفجر|الظهر|العصر|المغرب|العشاء|الجمعة))\s*$'))[1], '^بعد (?!صلاة)', 'بعد صلاة ') tm from l, private.pa_rows(l.body) z),
 mm as materialized (select m->>'id' id, m->>'area' area, m->>'gov' gov, btrim(regexp_replace(m->>'name', '\s*\(?ق ?[0-9]+\)?$', '')) nm,
   regexp_replace(private.pa_cmp(regexp_replace(m->>'name', '\s*\(?ق ?[0-9]+\)?$', '')), 'وو', 'و', 'g') k from public.refs r, jsonb_array_elements(r.data->'list') m where r.id = private.ref_id(p_dept, 'mosques')),
 h as (select rw.*, q.* from rw left join lateral (select mm.k mk, mm.nm, mm.area, mm.gov, exists (select 1 from mm o where o.k = mm.k and private.pa_cmp(regexp_replace(o.area, '\s*\(?ق ?[0-9]+\)?$', '')) <> private.pa_cmp(regexp_replace(mm.area, '\s*\(?ق ?[0-9]+\)?$', ''))) twin from mm where length(mm.k) > 6 and strpos(rw.seg, mm.k) > 0 order by length(mm.k) desc, mm.id limit 1) q on true),
 g as (select h.*, c.* from h left join lateral (select a.id by_act, p.no pno, p.until pu from public.acts a join mm on mm.id = a.data->>'mosque' and (mm.k = h.mk or length(mm.k) > 9 and strpos(h.mk, mm.k) > 0) join public.permits p on p.act_id = a.id and not coalesce(p.revoked, false), dc
   where a.dept = p_dept and a.data->>'comm' = p_comm and coalesce(a.data->>'status', '') not in ('ملغى', 'موقوف') and private.pa_int_days(a.data) @> h.ds and p.until > dc.e
     and (not h.twin or strpos(h.seg, private.pa_cmp(regexp_replace(mm.area, '\s*\(?ق ?[0-9]+\)?$', ''))) > 0)
     and (h.tm is not null and private.time_meets(regexp_replace(a.data->>'time', '^.*،', ''), h.tm) or (select count(*) from h o where o.mk = h.mk and o.ds && h.ds) = 1) order by p.until desc limit 1) c on true)
 select jsonb_build_object('letter', true, 'subj', (select replace(subj, ' — ', '، ') from dc), 'acts', jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', 'L' || n, 'type', 'درس ديني', 'mosque', nm, 'area', area, 'gov', gov, 'days', to_jsonb(ds),
     'time', tm, 'due', by_act is null, 'by', by_act, 'pno', pno, 'pu', pu, 'until', coalesce(pu, (select e from dc)))) order by n),
   'due', bool_or(by_act is null) and (select e from dc) <= (now() at time zone 'Asia/Kuwait')::date + 14, 'rend', coalesce(min((select e from dc)) filter (where by_act is null), min(pu)))
  from g having count(*) > 0 and bool_and(nm is not null and cardinality(ds) > 0));
exception when others then return null; end $function$;
CREATE OR REPLACE FUNCTION private.iso_date(p text)
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$ select case when p ~ '^\d{4}-\d{2}-\d{2}$' then p::date end $function$;
CREATE OR REPLACE FUNCTION private.pa_row_read(p_dept text, p_no text, p_actions text, p_raw text, p_when jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare raw text := private.mosque_aka(p_dept, btrim(coalesce(p_raw, ''))); at_ int; lc text; rest text; rs text; rep text := p_when->>'rep'; ds int[]; ty text; ids text[]; q public.mosques_n; cm text; k int; x record; tc text; grp jsonb; mine text[]; cut_ constant text := '(العاصمه|حولي|الفروانيه|الاحمدي|الجهراء|مباركالكبير)(ايام|يوم|كل)*(ال)?(احد|اثنين|ثلاثاء|اربعاء|خميس|جمعه|سبت).*$';
begin
  if raw = '' then return '{"why":"صف الكتاب غير مقروء"}'; end if;
  if p_when is null then return '{"why":"يوم الدرس أو وقته غير واضح في الجدول"}'; end if;
  ds := array(select v::int from jsonb_array_elements_text(p_when->'days') v); tc := private.pa_cmp(p_when->>'time');
  at_ := regexp_instr(raw, '(درس|دروس|محاضر|دورة|حلقة|مسجد|جامع|(?:ال)?(?:تعليم|تحفيظ|تفسير|تلاوة|تجويد)|حلقات|شرح(?!بيل)|برنامج|القرآن)'); if at_ < 6 then return '{"why":"اسم المحاضر غير واضح في الجدول"}'; end if;
  lc := btrim(regexp_replace(regexp_replace(left(raw, at_ - 1), ' و(الشيخ|الدكتور) ', ' / ', 'g'), '(^|/ ?|، ?)(بمشاركة )?(فضيلة )?(الشيخ|الدكتور|الأستاذ|الأخت الفاضلة|الأخ)( /)? ?', '\1', 'g'), ' /،'); rest := substr(raw, at_); rs := private.pa_cmp(rest);
  if length(lc) > 90 or exists (select 1 from regexp_split_to_table(lc, ' ?[/،] ?') z where z !~ '^[ء-يً-ْ]+( [ء-يً-ْ]+)+$') then return '{"why":"اسم المحاضر غير واضح في الجدول"}'; end if;
  lc := regexp_replace(lc, ' ?[/،] ?', ' / ', 'g');
  -- المسجد: اسمه كاملًا بعد نوع البرنامج، تليه منطقته فالمحافظة
  select array_agg(distinct a.id) into ids from (select b.id, b.dept, b.in_ref, b.area, b.gov, b.name from public.mosques_n b where b.dept = p_dept
    union all select b.id, b.dept, b.in_ref, b.area, b.gov, u.k from public.refs rf, jsonb_array_elements(rf.data->'list') e, jsonb_array_elements_text(case when jsonb_typeof(e->'aka') = 'array' then e->'aka' else '[]' end) u(k), public.mosques_n b where rf.id = private.ref_id(p_dept, 'mosques') and b.dept = p_dept and b.id = e->>'id') a where a.dept = p_dept and a.in_ref and coalesce(a.area, '') <> ''
    and rs ~ ('(مسجد|جامع|ديني|دينيه|اسبوعي|اسبوعيه|دائم|دائمه|شهري|شهريه|تعليمالقران|تحفيظالقران|الكريم|الشريف|علميه|العربيه|جديد|للبنين|للبنات|للرجال|للنساء)' || private.pa_cmp(regexp_replace(a.name, '^(مسجد|جامع)\s+', '')) || '(رضياللهعنه(ما)?)?' || (select case when z.s is null then '(قطعه[0-9]+(شارع[0-9]+)?|ق[0-9]+)?' || z.r || '(قطعه[0-9]+|ق[0-9]+)?'
        -- قطعة السجل تُترك في الكتاب أو تُكتب هي نفسها، وقطعة أخرى مسجد آخر
        else '((قطعه|ق)' || z.s || '(?![0-9]))?' || regexp_replace(z.r, '(قطعه|ق)[0-9]+$', '') || '((قطعه|ق)' || z.s || '(?![0-9]))?' end from (select regexp_replace(private.pa_cmp(a.area), '^(الجليب|جليبالشيوخ)$', '(الجليب|جليبالشيوخ)') r, (regexp_match(private.pa_cmp(a.area), '(?:قطعه|ق)([0-9]+)$'))[1] s) z) || coalesce(nullif(private.pa_cmp(a.gov), ''), '(العاصمه|حولي|الفروانيه|الاحمدي|الجهراء|مباركالكبير)'));
  if coalesce(cardinality(ids), 0) <> 1 then return jsonb_build_object('why', 'المسجد في الكتاب لا يطابق اسمًا واحدًا في سجل المساجد'); end if;
  select * into q from public.mosques_n a where a.dept = p_dept and a.id = ids[1]; q.gov := coalesce(nullif(q.gov, ''), (regexp_match(rest, '(العاصمة|حولي|الفروانية|الأحمدي|الجهراء|مبارك الكبير)'))[1]);
  if q.gov is null then return jsonb_build_object('why', 'محافظة مسجد ' || q.name || ' غير مسجلة'); end if;
  ty := case when rest ~ '^محاضر' then 'محاضرة' when rest ~ '^دورة' then 'دورة علمية' when rest ~ '^حلق' and rest ~ '(تحفيظ|القرآن)' then 'حلقة تحفيظ' else 'درس ديني' end;
  -- النشاط القائم في المسجد واليوم والوقت: يُستعمل إن طابق الصف في محاضريه وأيامه وتكراره، وغيره يُراجع
  for x in select a.id, a.data->>'n' n, a.data->>'lect' l, private.pa_int_days(a.data) = ds and coalesce(nullif(a.data->>'rep', ''), 'weekly') = rep and not p_when ? 'date' and private.pa_cmp(regexp_replace(a.data->>'time', '^.*،', '')) = tc
        and (select array_agg(regexp_replace(private.pa_cmp(z), '^مولانا|مولانا$', '') order by regexp_replace(private.pa_cmp(z), '^مولانا|مولانا$', '')) from regexp_split_to_table(lc, ' / ') z) = (select array_agg(regexp_replace(private.pa_cmp(y), '^مولانا|مولانا$', '') order by regexp_replace(private.pa_cmp(y), '^مولانا|مولانا$', '')) from regexp_split_to_table(a.data->>'lect', '\s*[/،]\s*') y) me,
        coalesce(nullif(a.data->>'rep', ''), 'weekly') = rep and not p_when ? 'date' and (select array_agg(regexp_replace(private.pa_cmp(z), '^مولانا|مولانا$', '') order by regexp_replace(private.pa_cmp(z), '^مولانا|مولانا$', '')) from regexp_split_to_table(lc, ' / ') z) = (select array_agg(regexp_replace(private.pa_cmp(y), '^مولانا|مولانا$', '') order by regexp_replace(private.pa_cmp(y), '^مولانا|مولانا$', '')) from regexp_split_to_table(a.data->>'lect', '\s*[/،]\s*') y) sl, private.pa_int_days(a.data) xd, regexp_replace(a.data->>'time', '^.*،', '') xt
      from public.acts a where a.dept = p_dept and a.data->>'mosque' = q.id and a.data->>'status' = 'مجدول' and private.pa_int_days(a.data) && ds and private.time_meets(regexp_replace(a.data->>'time', '^.*،', ''), p_when->>'time')
        and (nullif(a.data->>'end', '') is null or a.data->>'end' >= (now() at time zone 'Asia/Kuwait')::date::text) and not (p_when ? 'date' and a.data->>'start' = a.data->>'end' and a.data->>'end' <> p_when->>'date') order by 4 loop
    if x.me then return jsonb_build_object('act', x.id); end if;
    -- نشاط واحد بأكثر من يوم أو صلاة وكتابنا يكتبه صفوفًا: هو نفسه إن غطّت صفوف المحاضر والمسجد أنفسهما مواعيده كلها بلا زيادة ولا نقص
    if x.sl then
      select jsonb_agg(distinct g.n) filter (where g.w is not null), array_agg(distinct d.v || g.pr order by d.v || g.pr) into grp, mine from (select z.n, w.w, u.p[1] pr from public.watheqa_docs l, private.pa_rows(l.body) z, lateral (select private.pa_when(private.pa_row_raw(l.body, z.n, z.seg)) w) w, regexp_matches(private.pa_cmp(w.w->>'time'), 'ال(فجر|ظهر|عصر|مغرب|عشاء|جمعه)', 'g') u(p)
          where l.dept = p_dept and l.dir = 'out' and l.no = p_no and w.w->>'rep' = rep and w.w->>'time' ~ '^بعد' and not w.w ? 'date' and regexp_replace(z.seg, cut_, '') = regexp_replace(private.pa_cmp(p_raw), cut_, '')) g, lateral jsonb_array_elements_text(g.w->'days') d(v);
      if jsonb_array_length(grp) > 1 and private.pa_cmp(x.xt) ~ '^بعد(صلاه)?ال(فجر|ظهر|عصر|مغرب|عشاء|جمعه)(و(بعد)?(صلاه)?ال(فجر|ظهر|عصر|مغرب|عشاء|جمعه))*$' and mine = (select array_agg(distinct d || u.p[1] order by d || u.p[1]) from unnest(x.xd) d, regexp_matches(private.pa_cmp(x.xt), 'ال(فجر|ظهر|عصر|مغرب|عشاء|جمعه)', 'g') u(p)) then return jsonb_build_object('act', x.id, 'grp', grp); end if; end if;
    return jsonb_build_object('why', 'تعارض: النشاط ' || x.n || ' (' || x.l || ') في المسجد واليوم والوقت نفسها'); end loop;
  -- الجالية: هاتف منسقها في تأشيرة الكتاب، ثم سجل المحاضر، ثم بقية دروس الكتاب
  select count(distinct c->>'comm'), min(c->>'comm') into k, cm from public.refs r, jsonb_array_elements(r.data->'list') c where r.id = private.ref_id(p_dept, 'coords') and coalesce(c->>'status', '') <> 'سابق' and coalesce(c->>'comm', '') <> ''
    and right(regexp_replace(coalesce(c->>'phone', ''), '\D', '', 'g'), 8) in (select z[1] from regexp_matches(coalesce(p_actions, ''), '(?<![0-9])([4569][0-9]{7})(?![0-9])', 'g') z);
  -- ثم جالية طلب البوابة المذكور في تأشيرتنا (ط53)، ثم الجمعية أو المركز المسمى في موضوع الكتاب
  if k = 0 then select count(distinct z.data->>'comm'), min(z.data->>'comm') into k, cm from public.requests z where z.dept = p_dept and coalesce(z.data->>'comm', '') <> '' and z.no::text in (select g[1] from private.wq_notes(p_actions) y, regexp_matches(y.note, '(?:^|[^ء-ي])ط ?-? ?([0-9]{1,5})\s*$') g where y.own); end if;
  if k = 0 then select count(distinct c->>'comm'), min(c->>'comm') into k, cm from public.refs r, jsonb_array_elements(r.data->'list') c, public.watheqa_docs l where r.id = private.ref_id(p_dept, 'coords') and l.dept = p_dept and l.dir = 'out' and l.no = p_no and coalesce(c->>'status', '') <> 'سابق'
    and c->>'comm' ~ '^(جمعية|مركز) ' and strpos(private.pa_cmp(coalesce(l.subj, '')), private.pa_cmp(split_part(c->>'comm', ' - ', 1))) > 0; end if;
  if k = 0 then select count(distinct z.c), min(z.c) into k, cm from (select a.data->>'comm' c from public.acts a, regexp_split_to_table(a.data->>'lect', '\s*[/،]\s*') y where a.dept = p_dept and coalesce(a.data->>'status', '') <> 'ملغى' and private.pa_cmp(y) in (select private.pa_cmp(u) from regexp_split_to_table(lc, ' / ') u)) z where coalesce(z.c, '') <> ''; end if;
  if k = 0 then select count(distinct a.data->>'comm'), min(a.data->>'comm') into k, cm from public.acts a where a.dept = p_dept and a.data->>'doc' = p_no and coalesce(a.data->>'comm', '') <> ''; end if;
  if k <> 1 then return jsonb_build_object('why', 'جالية المحاضر ' || lc || ' غير محددة'); end if;
  return jsonb_strip_nulls(jsonb_build_object('lect', lc, 'mosRaw', q.name, 'area', q.area, 'gov', q.gov, 'mid', q.id, 'days', to_jsonb(ds), 'time', p_when->>'time', 'type', ty, 'title', '', 'comm', cm, 'rep', nullif(rep, 'weekly'), 'clear', case when p_when ? 'date' or rep <> 'weekly' then true end));
end $function$;
CREATE OR REPLACE FUNCTION private.perf_watch()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r record; t timestamptz; ms int; best int; o jsonb := '{}'; i int; c text := (select k.comm from public.coord_links k join public.acts a on a.data->>'comm' = k.comm where k.active group by k.comm order by count(*) desc limit 1);
begin
  for r in select * from (values ('source_conflicts', 1000, 'select count(*) from public.source_conflicts()'), ('lesson_cover', 400, 'select count(*) from public.lesson_cover(''com_m'')'),
      ('portal_info', 400, format('select length(public.portal_info((select token from public.coord_links where comm = %L and active limit 1))::text)', c))) v(k, lim, q) loop
    best := null;
    for i in 1..2 loop t := clock_timestamp(); begin execute r.q; exception when others then best := 0; o := o || jsonb_build_object(r.k || '_err', left(sqlerrm, 80)); exit; end; ms := round(extract(epoch from clock_timestamp() - t) * 1000); best := least(best, ms); end loop;   -- الأسرع من قياسين: زحمة عابرة ليست بطئًا
    o := o || jsonb_build_object(r.k, best);
    if best > r.lim then
      insert into public.health_events(key, source, severity, message, action) values ('perf:' || r.k, 'الأداء', 'تحذير', r.k || ' تستغرق ' || best || ' مللي ثانية، وحدّها ' || r.lim, 'قِس فروع الدالة وأصلح الأثقل')
        on conflict (key) do update set last_seen = now(), hits = public.health_events.hits + 1, message = excluded.message, status = 'مفتوح', closed_at = null;
    else update public.health_events set status = 'مغلق', closed_at = now() where key = 'perf:' || r.k and status = 'مفتوح'; end if;
  end loop;
  return o;
end $function$;
CREATE OR REPLACE FUNCTION private.permit_auto_reply(p_reply_id text, p_key text DEFAULT NULL::text, p_by uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare ad text; lbl_ text; same_ boolean; w public.watheqa_docs; l public.watheqa_docs; cfg jsonb := private.permit_auto_cfg(); v jsonb; dp text; t date := (now() at time zone 'Asia/Kuwait')::date; rd date; ren text; s date; e date; m text[]; doc jsonb;
  att text; why0 text; ov0 text; wait0 text; can boolean; nrows int; r record; a public.acts; rq public.requests; ra jsonb; k text; why text; st text; det jsonb; p public.permits; tab boolean; rb text; rrows text[]; cnt int; mid text; hit int; other text; prevst text; u uuid; n_iss int := 0; n_rev int := 0; i int; gv text; newact boolean; miss text[]; rj jsonb := '[]'; rd_ jsonb; q jsonb; m3 text[]; s0 date; e0 date; m2 text[]; re_ date; msg text; n_cut int := 0; raw text; wn jsonb; cov boolean; covno text; covrv boolean; covok boolean; grp jsonb;
begin
  select * into w from public.watheqa_docs where id = p_reply_id; if w.dir = 'out' then w := private.wq_note_reply(w); end if; if w.id is null or w.dir is distinct from 'in' or w.parent is null then return '{"skip":"no_parent"}'; end if;
  select * into l from public.watheqa_docs where id = w.parent; if not found or l.dir is distinct from 'out' or l.dept is distinct from w.dept then return '{"skip":"not_ours"}'; end if;
  dp := l.dept; perform pg_advisory_xact_lock(hashtext('permit_auto:' || l.id)); perform set_config('app.dept', dp, true); perform set_config('permit.batch', 'on', true);
  rd := public.permit_wq_date(w.doc_date);

  -- أ) ما يخص الكتاب كله
  if w.parent_by not in ('ref', 'thread', 'wqx_thread', 'wqx_ref', 'human') then why0 := coalesce(why0, 'ربط الرد بكتابنا تقديري، أكّده من مركز وثيقة'); end if;
  if rd is null then why0 := coalesce(why0, 'تاريخ الرد غير معروف'); end if;
  select w2.no into other from public.watheqa_docs w2 where w2.parent = l.id and w2.id <> w.id and w2.dir = 'in' and coalesce(w2.kind, '') <> 'موافقة' and coalesce(w2.body, '') <> '' limit 1;
  if other is not null then why0 := coalesce(why0, 'على كتابنا رد آخر غير موافقة: ' || other); end if;
  select state into att from public.wq_att_queue where doc_id = w.id; if w.id = l.id then att := 'none_verified'; ov0 := 'الموافقة في تأشيرة الكتاب لا في كتاب رد: «' || case when length(w.body) > 300 then '…' || right(w.body, 300) else w.body end || '». اقرأها ثم أصدر'; if private.wq_note_clear(l.actions) then ov0 := null; end if; end if;
  if att = 'complete' and w.att_text is null and coalesce(jsonb_array_length(w.att_meta), 0) > 0 or att in ('unchecked', 'in_progress', 'temp_failed') or att is null then wait0 := 'بانتظار قراءة مرفقات الرد'; end if;
  if att = 'needs_review' then ov0 := coalesce(ov0, 'تعذّر فتح مرفقات الرد في وثيقة، تأكد منها ثم أصدر'); end if;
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
      -- «اعتبارًا من 01/01/2027 ولمدة 6 أشهر» في كتابنا، والبداية بعد رد الجهة: يبدأ التصريح من تاريخنا لا من تاريخ الرد
      if s is null then m3 := regexp_match(regexp_replace(translate(public.wqx_norm(l.body), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\s+', ' ', 'g'), 'اعتبارا من (?:تاريخ )?(0?[1-9]|[12][0-9]|3[01])/(0?[1-9]|1[0-2])/(20[0-9]{2}) ?م? ?و?لمده \(?(?:6|سته)\)? ?اشهر');
        if m3 is not null and public.wqx_norm(w.body) !~ '(من تاريخ|من اليوم|من الان|ابتداء|اعتبارا)' and make_date(m3[3]::int, m3[2]::int, 1) + (m3[1]::int - 1) between rd + 1 and rd + 92 then s := make_date(m3[3]::int, m3[2]::int, 1) + (m3[1]::int - 1); end if; end if;
      s := coalesce(s, rd); e := (s + interval '6 months')::date - 1;
    end if; end if;
  -- «اعتبارًا من تاريخ الموافقة»: البداية تاريخ الرد نفسه، لا تاريخ كتابنا ولا نهاية الموافقة السابقة
  if doc is null and rd is not null and public.wqx_norm(w.body) ~ 'من تاريخ (ال)?موافق' then s := rd; e := (rd + interval '6 months')::date - 1; end if;
  -- مدة صريحة في الرد تخالف كتابنا: لا يصدر التصريح بأطول مما وافقت عليه الجهة
  m2 := regexp_match(public.wqx_norm(w.body), 'من\s+(?:تاريخ\s*:?\s*)?(\d{1,2}/\d{1,2}/20\d\d)\s*م?\s*الي\s+(\d{1,2}/\d{1,2}/20\d\d)');
  if m2 is not null then re_ := to_date(m2[2], 'DD/MM/YYYY');
  else m2 := regexp_match(public.wqx_norm(w.body), 'لمده[^.\n]{0,40}من\s+(?:تاريخ\s*:?\s*)?(\d{1,2}/\d{1,2}/20\d\d)'); if m2 is not null then re_ := (to_date(m2[1], 'DD/MM/YYYY') + interval '6 months')::date - 1; end if; end if;
  -- «صالح لمدة ستة أشهر من تاريخ صدوره»: نهاية موافقة الجهة ستة أشهر من تاريخ ردها، ولو طلبنا أبعد
  if re_ is null and rd is not null and private.pa_cmp(w.body) ~ 'ستهاشهرمنتاريخصدور' then re_ := (rd + interval '6 months')::date - 1; end if;
  -- مدة الجهة أقصر من طلبنا: يصدر التصريح إلى نهاية موافقتها هي (قرار يوسف 22/12/2026 في 2612-5374). والقريبة جدًا من البداية تُراجع
  if re_ < e then if re_ < s + 28 then why0 := coalesce(why0, 'مدة الموافقة في الرد تنتهي ' || to_char(re_, 'DD/MM/YYYY') || ' وطلبنا يبدأ ' || to_char(s, 'DD/MM/YYYY')); else e := re_; end if; end if;
  if s is null or e is null or e < s then why0 := coalesce(why0, 'مدة الموافقة غير واضحة'); elsif e < t then why0 := coalesce(why0, 'مدة الموافقة انتهت'); elsif e > (s + interval '6 months')::date and doc is null then why0 := coalesce(why0, 'مدة الموافقة أطول من ستة أشهر'); end if;

  -- ج) الرد الذي يذكر جدولًا أو يومًا: كل صف يجب أن يَرِد فيه بمسجده ويومه ووقته (الموافقة الجزئية)
  rb := private.pa_cmp(w.body); tab := strpos(w.body, '|') > 0 or exists (select 1 from private.pa_rows(w.body)) or cardinality(private.pa_days(private.pa_cmp(coalesce((select string_agg(z.o, ' ') from private.wq_clauses(w.body) z where z.k not in ('no', 'ex')), '')))) > 0;
  gv := (regexp_match(public.wqx_norm(concat_ws(' ', w.signer, w.body)), 'مساجد (?:محافظه )?(العاصمه|حولي|الفروانيه|الاحمدي|الجهراء|مبارك الكبير)'))[1];

  -- د) قرار كل صف من نص الرد كاملًا (نصه وتأشيراته ومرفقاته): الاستثناء يُربط بصفه بالمسجد والشيخ واليوم والوقت، ولا يوقف غيره
  select count(*), coalesce(jsonb_agg(private.pa_row_info(dp, array[l.no, ren], z.n, z.seg) order by z.n), '[]') into nrows, rj from private.pa_rows(l.body) z;
  rd_ := public.permit_read(w.body, rj, concat_ws(E'\n', w.actions, w.att_text)); v := jsonb_strip_nulls(jsonb_build_object('cond', rd_->>'cond'));
  s0 := s; e0 := e;
  for r in select * from private.pa_rows(l.body) union all select 0, null where not exists (select 1 from private.pa_rows(l.body)) order by 1 loop
    a := null; rq := null; ra := null; why := why0; can := false; st := null; q := coalesce(rd_->'rows'->(r.n::text), jsonb_build_object('d', 'unclear', 'why', coalesce(rd_->>'why', 'القرار غير محدد لهذا الصف'))); det := jsonb_strip_nulls(jsonb_build_object('row', r.n, 'dec', q->>'d', 'ev', q->>'ev', 'todo', q->>'todo')); newact := false; k := 'row:' || r.n; s := s0; e := e0;
    -- محاضرة ليوم واحد: تاريخها في الصف نفسه، فمدتها ذلك اليوم وحده
    m3 := regexp_match((regexp_match(regexp_replace(translate(l.body, '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\s+', ' ', 'g'), '(?:الأحد|الاحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت) ?(?:فقط|الموافق)? ?(\d{1,2}/\d{1,2}/20\d\d)'))[1], '(\d{1,2})/(\d{1,2})/(\d{4})');
    if m3 is not null and nrows = 1 and l.subj ~ 'محاضر' then s := make_date(m3[3]::int, m3[2]::int, m3[1]::int); e := s; if s < t then why := coalesce(why, 'موعد المحاضرة مضى'); end if; else m3 := null; end if;
    continue when p_by is null and p_key is null and exists (select 1 from public.permit_auto x where x.letter_id = l.id and x.detail->>'row' = r.n::text and x.state in ('issued', 'skipped', 'dismissed'));   -- حُسم سابقًا
    lbl_ := private.pa_row_label(dp, l.body, r.n); raw := private.pa_row_raw(l.body, r.n, r.seg); wn := private.pa_when(raw); cov := false; grp := null;
    -- صف بتاريخ محدد: التصريح لذلك اليوم وحده. وما مضى تاريخه لا تصريح له
    if m3 is null and coalesce(wn->>'only', wn->>'date')::date < coalesce(public.permit_wq_date(l.doc_date), rd) then why := coalesce(why, 'تاريخ الدرس في الجدول أقدم من الكتاب نفسه، راجعه'); wn := null; end if;
    if wn ? 'only' then if m3 is null and (wn->>'only')::date < t then why := 'انتهى موعده في ' || to_char((wn->>'only')::date, 'DD/MM/YYYY'); end if; wn := null; end if;
    if m3 is null and wn ? 'date' then s := (wn->>'date')::date; e := s; m3 := array['1']; if s < t then why := 'انتهى موعده في ' || to_char(s, 'DD/MM/YYYY'); end if;
    elsif r.n = 0 and private.pa_dates_past(l.body) < t then why := 'انتهى موعده في ' || to_char(private.pa_dates_past(l.body), 'DD/MM/YYYY'); end if;
    if r.seg is null then why := coalesce(why, 'جدول كتابنا غير مقروء آليًا');
    else
      -- النشاط القائم: من الموافقة المجدَّدة أو المسجَّل برقم كتابنا
      select count(*), min(x.id) into cnt, k from public.acts x left join public.mosques_n q on q.dept = x.dept and q.id = x.data->>'mosque'
        where x.dept = dp and x.data->>'doc' in (l.no, ren) and coalesce(x.data->>'status', '') not in ('ملغى', 'مكتمل') and not (wn is not null and private.act_day(x.dept, x.data) is not null and private.act_day(x.dept, x.data) is distinct from wn->>'date') and private.pa_match(r.seg, x.data->>'lect', q.name, private.pa_int_days(x.data), x.data->>'time');
      -- الدرس مسجل برقم كتاب آخر: يُعرف بمحاضره ومسجده ويومه ووقته معًا
      if cnt = 0 then select z.c, z.i into cnt, k from private.pa_act_any(dp, r.seg, lbl_, public.wqx_norm(l.subj) ~ 'اضافه') z; end if;
      -- نشاط ليوم واحد بتاريخ آخر ليس هذا الصف
      if cnt = 1 and wn is not null and exists (select 1 from public.acts x where x.id = k and private.act_day(x.dept, x.data) is not null and private.act_day(x.dept, x.data) is distinct from wn->>'date') then cnt := 0; end if;
      if cnt = 0 then select z.no, z.act, z.revoked, z.sure into covno, other, covrv, covok from private.pa_covered(dp, array_remove(array[l.no, w.no, ren] || array(select z2[1] from regexp_matches(coalesce(l.subj, ''), '(\d{4}-\d{4})', 'g') z2), null), r.seg, wn, e) z; cov := covno is not null; end if;
      if cnt = 0 and not cov then ra := private.pa_row_read(dp, l.no, l.actions, raw, wn); if ra ? 'act' then cnt := 1; k := ra->>'act'; grp := ra->'grp'; ra := null; end if; end if;
      if cov and not covok then cov := false; k := 'row:' || r.n; why := coalesce(why, 'له تصريح قريب منه ' || covno || '، راجع المسجد واليوم قبل الإصدار');
      elsif cov then select * into a from public.acts where id = other; k := 'row:' || r.n; why := case when covrv then 'ألغى موظف تصريحه ' else 'له تصريح ساري: ' end || covno; st := 'skipped';
      elsif cnt = 1 then select * into a from public.acts where id = k; k := 'act:' || a.id;
      elsif cnt > 1 then k := 'row:' || r.n; why := coalesce(why, 'الصف يطابق أكثر من نشاط');
      else
        k := 'row:' || r.n;
        -- طلب بوابة مفتوح يطابق الصف، وإلا فالصف نفسه إن كملت خاناته (ra)
        select count(*) into cnt from public.requests z, jsonb_array_elements(case when jsonb_typeof(z.data->'acts') = 'array' then z.data->'acts' else '[]' end) q(x) where z.dept = dp and z.status in ('بانتظار الموافقة', 'قيد المراجعة', 'معتمد', 'جديد') and z.data->>'kind' in ('جديد', 'نشاط غير مسجل') and z.created_at::date <= coalesce(public.permit_wq_date(l.doc_date), t)
          and private.pa_match(r.seg, q.x->>'lect', q.x->>'mosRaw', private.pa_int_days(q.x), q.x->>'time');
        if cnt = 1 then
          select z.* into rq from public.requests z, jsonb_array_elements(z.data->'acts') q(x) where jsonb_typeof(z.data->'acts') = 'array' and z.dept = dp and z.status in ('بانتظار الموافقة', 'قيد المراجعة', 'معتمد', 'جديد') and z.data->>'kind' in ('جديد', 'نشاط غير مسجل') and z.created_at::date <= coalesce(public.permit_wq_date(l.doc_date), t) and private.pa_match(r.seg, q.x->>'lect', q.x->>'mosRaw', private.pa_int_days(q.x), q.x->>'time') limit 1;
          select q.x, q.o into ra, i from jsonb_array_elements(rq.data->'acts') with ordinality q(x, o) where private.pa_match(r.seg, q.x->>'lect', q.x->>'mosRaw', private.pa_int_days(q.x), q.x->>'time') limit 1; k := 'req:' || rq.id || ':' || i;
        elsif cnt > 1 then why := coalesce(why, 'أكثر من طلب بوابة يطابق الصف');
        elsif ra ? 'why' then why := coalesce(why, ra->>'why'); ra := null; end if;   -- درس جديد كامل البيانات في كتابنا الرسمي: يُسجَّل نشاطه منه
      end if;
    end if;
    -- نشاط تجمعه عدة صفوف: تصريحه واحد، ولا يصدر إلا إن وافقت الجهة عليها كلها
    if grp is not null and exists (select 1 from jsonb_array_elements_text(grp) g where coalesce(rd_->'rows'->g->>'d', '') <> 'ok') then a := null; k := 'row:' || r.n;
      if q->>'d' not in ('no', 'time') then why := coalesce(why, 'الدرس مسجل بأكثر من موعد ولم توافق الجهة عليها كلها، عدّل مواعيده في النشاط ثم أصدر'); end if; end if;
    continue when p_key is not null and p_key <> k and p_key <> 'row:' || r.n;
    select state into prevst from public.permit_auto where letter_id = l.id and (act_key = k or r.n > 0 and state = 'issued' and (detail->>'row')::int = r.n) order by (state = 'issued') desc limit 1; continue when prevst in ('issued', 'skipped', 'dismissed') and p_by is null or prevst = 'issued';
    -- رد آخر على الكتاب نفسه استثنى هذا الصف: لا يُلغى الاستثناء آليًا بموافقة عامة
    if q->>'d' = 'ok' and r.n > 0 then
      select w2.no into other from public.watheqa_docs w2 where w2.parent = l.id and w2.id <> w.id and w2.dir = 'in' and w2.kind = 'موافقة' and exists (select 1 from (select public.permit_read(w2.body, rj, null) v) z where z.v->'rows'->(r.n::text)->>'d' in ('no', 'time', 'retime') or (z.v->>'partial')::boolean and z.v->'rows'->(r.n::text)->>'d' = 'unclear') limit 1;
      if found then why := coalesce(why, 'رد آخر على الكتاب (' || other || ') استثنى هذا الموعد، احسمه بعد قراءة الردين'); end if; end if;

    -- استثنته الجهة في تأشيرة، ثم جاء رد عام: يحسمه الموظف
    if q->>'d' = 'ok' and r.n > 0 and p_by is null and w.id <> l.id and exists (select 1 from private.wq_notes(l.actions) z where not z.own and z.note <> '' and public.permit_read(z.note, rj)->'rows'->(r.n::text)->>'d' in ('no', 'time')) then why := coalesce(why, 'تأشيرة الجهة على كتابنا استثنت هذا الدرس، اقرأها مع الرد ثم قرر'); can := true; end if;
    if why is null and p_by is null and private.wq_pending_ok(concat_ws(E'\n', w.body, w.att_text)) then why := 'الموافقة معلّقة على موافقة جهة أخرى، لا يصدر قبل وصولها'; can := true; end if;
    if a.id is null and ra is not null and coalesce(why, '') = '' then
      mid := private.mosque_find(dp, ra->>'mosRaw', coalesce(ra->>'area', (select min(q.area) from public.mosques_n q where q.dept = dp and private.mosque_key(q.name) = private.mosque_key(ra->>'mosRaw') and strpos(r.seg, private.pa_cmp(q.area)) > 0)));
      mid := coalesce(ra->>'mid', mid); if mid is null then why := 'المسجد «' || coalesce(ra->>'mosRaw', '') || '» غير محدد في سجل المساجد'; end if;
      a.id := 'ap' || left(md5(l.id || k), 12); a.dept := dp; newact := true;
      a.data := jsonb_build_object('n', coalesce((select max((x.data->>'n')::int) from public.acts x where x.data->>'n' ~ '^\d{1,9}$'), 0) + 1, 'type', coalesce(nullif(ra->>'type', ''), 'درس ديني'), 'comm', coalesce(rq.data->>'comm', ra->>'comm', ''), 'mosque', coalesce(mid, ''),
        'gov', coalesce((select nullif(q.gov, '') from public.mosques_n q where q.dept = dp and q.id = mid), ra->>'gov', ''), 'days', private.days_of(ra), 'daily', false, 'time', btrim(ra->>'time'), 'lect', regexp_replace(btrim(ra->>'lect'), '\s+', ' ', 'g'), 'title', coalesce(ra->>'title', ''),
        'start', greatest(s, t)::text, 'end', e::text, 'status', 'مجدول', 'rep', ra->>'rep', 'doc', l.no, 'notes', 'أُضيف تلقائيًا من موافقة ' || w.no || coalesce(' على الطلب ط-' || rq.no, '')); a.data := jsonb_strip_nulls(a.data);
    end if;

    if q->>'d' in ('ok', 'unclear') and r.seg ~ 'بعدصلاه(ال(فجر|ظهر|عصر|مغرب|جمعه)(وال(فجر|ظهر|عصر|مغرب|جمعه))*و)?العشاء' and public.wqx_norm(w.body) ~ 'ينتهي (ال)?(درس|دروس|نشاط)( [^ ]+){0,2} (مع|قبل|عند) اذان (صلاه )?العشاء' then
      q := q || jsonb_build_object('d', 'time', 'why', 'الوقت بعد صلاة العشاء يخالف شرط الموافقة: ينتهي الدرس عند أذان العشاء', 'todo', 'اتفق مع المنسق على وقت آخر، ثم أرسل كتابًا جديدًا بالموعد'); det := det || jsonb_build_object('dec', 'time', 'todo', q->>'todo'); end if;
    -- المستثنى بنص الرد لا يصدر له تصريح ولو قرر المخوّل: له كتاب جديد. والملتبس وحده يعود للقراءة
    if q->>'d' in ('no', 'time') then why := q->>'why'; st := 'excluded'; can := false;
    elsif q->>'d' in ('retime', 'unlisted') then why := q->>'why'; can := false;
    elsif q->>'d' = 'unclear' and why is null and p_by is null then why := case when w.id = l.id then coalesce(ov0, q->>'why') else q->>'why' end; can := true; end if;
    if why is null and ov0 is not null then why := ov0; can := true; end if;
    -- كتاب إضافة محاضر: يُضاف اسمه إلى النشاط، والتصريح الساري يتبعه وحده
    if a.id is not null and not newact and why is null and wait0 is null and q->>'d' = 'ok' and public.wqx_norm(l.subj) ~ 'اضافه (محاضر|شيخ|الشيخ|خطيب)' and not (cfg->'hold' ? a.id) then
      ad := btrim((regexp_match(lbl_, '(?:^|/ ?)([^/()·]{5,60}?) ?\(إضافة\)'))[1]);
      if ad is null then why := 'اسم المحاضر المضاف غير واضح في الجدول';
      else
        if strpos(private.lect_key(a.data->>'lect'), private.lect_key(ad)) = 0 then
          update public.acts x set data = x.data || jsonb_build_object('lect', (x.data->>'lect') || ' / ' || ad) where x.id = a.id returning * into a;
          insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op, new_v) values (p_by, case when p_by is null then 'auto' else 'permit' end, 'acts', a.id, 'auto_add_lecturer', jsonb_build_object('letter', l.no, 'reply', w.no, 'lect', ad)); end if;
        select p2.no into other from public.permits p2 where p2.act_id = a.id and not coalesce(p2.revoked, false) and p2.until >= t order by p2.until desc limit 1;
        if found then why := 'أُضيف ' || ad || ' إلى التصريح الساري ' || other; st := 'skipped'; can := false; end if; end if; end if;
    if a.id is not null and not newact and st is distinct from 'excluded' then
      select p2.no into other from public.permits p2 where p2.act_id = a.id and not coalesce(p2.revoked, false) and (p2.data->'book'->>'no' = l.no or p2.until >= e - case when s = e then 0 else 30 end) limit 1;
      if found and st is distinct from 'skipped' then why := 'له تصريح ساري: ' || other; st := 'skipped'; can := false; end if; end if;
    -- ألغى موظف تصريح هذا الكتاب: لا يعيده النظام، ويصدره المخوّل إن أراد
    if a.id is not null and st is null and p_by is null then
      select p2.no into other from public.permits p2 where p2.act_id = a.id and coalesce(p2.revoked, false) and (p2.data->'book'->>'no' in (l.no, w.no) or coalesce(p2.data->'book'->>'no', '') = '' and a.data->>'doc' in (l.no, w.no)) limit 1;
      if found then if why is null then can := true; end if; why := concat_ws('. ', why, 'ألغى موظف تصريحه ' || other); end if; end if;
    -- تكرار الصف (أسبوعي أو آخر جمعة من الشهر) غير تكرار النشاط
    if a.id is not null and not newact and why is null and wn is not null and not wn ? 'date' and coalesce(nullif(a.data->>'rep', ''), 'weekly') <> wn->>'rep' then why := 'تكرار الدرس في الكتاب غير تكراره في النشاط'; end if;
    if a.id is not null and not newact and why is null and wn->>'time' ~ '( وال|^بين)' and replace(private.pa_cmp(regexp_replace(a.data->>'time', '^.*،', '')), 'بينصلاتي', 'بين') <> replace(private.pa_cmp(wn->>'time'), 'بينصلاتي', 'بين') then why := 'وقت الدرس في الكتاب (' || (wn->>'time') || ') غير وقته في النشاط'; end if;
    -- اسم المسجد يتكرر في مناطق: نشاط في منطقة ليست في الصف، أو اسمه جزء من اسم مسجد آخر في الصف، ليس هو
    if a.id is not null and not newact and why is null and exists (select 1 from public.mosques_n q, public.mosques_n b where q.dept = dp and q.id = a.data->>'mosque' and b.dept = dp and b.id <> q.id and coalesce(b.area, '') <> ''
        and strpos(r.seg, private.pa_cmp(regexp_replace(b.name, '^(مسجد|جامع)\s+', '')) || private.pa_cmp(b.area)) > 0 and strpos(r.seg, private.pa_cmp(regexp_replace(q.name, '^(مسجد|جامع)\s+', '')) || private.pa_cmp(q.area)) = 0
        and strpos(private.pa_cmp(b.name), private.pa_cmp(regexp_replace(q.name, '^(مسجد|جامع)\s+', ''))) > 0 and not private.mosque_same(dp, q.id, b.id)) then why := 'المسجد في الكتاب غير مسجد النشاط المسجل، راجعه'; end if;
    -- المحاضر لا يكون في مسجدين في وقت واحد: المسجد نفسه باسم آخر مغطى بتصريحه، وغيره يُراجع
    if a.id is not null and why is null then   -- والشهري أيضًا
      select p2.no, private.mosque_same(dp, x.data->>'mosque', a.data->>'mosque') and private.pa_cmp(x.data->>'time') = private.pa_cmp(a.data->>'time') and p2.until >= e - 30 and coalesce(nullif(x.data->>'rep', ''), 'weekly') = coalesce(nullif(a.data->>'rep', ''), 'weekly') into other, same_ from public.permits p2 join public.acts x on x.id = p2.act_id where p2.dept = dp and not coalesce(p2.revoked, false) and p2.until >= greatest(s, t) and x.id <> a.id and coalesce(x.data->>'status', '') = 'مجدول'
         and private.lect_key(x.data->>'lect') = private.lect_key(a.data->>'lect') and private.pa_int_days(x.data) && private.pa_int_days(a.data) and private.time_meets(x.data->>'time', a.data->>'time') and (coalesce(nullif(x.data->>'rep', ''), 'weekly') = coalesce(nullif(a.data->>'rep', ''), 'weekly') or 'weekly' in (coalesce(nullif(x.data->>'rep', ''), 'weekly'), coalesce(nullif(a.data->>'rep', ''), 'weekly'))) order by 2 desc nulls last limit 1;
      if found and same_ then why := 'له تصريح ساري: ' || other; st := 'skipped'; can := false;
      elsif found then why := 'للمحاضر تصريح ساري في اليوم والوقت نفسيهما: ' || other; end if; end if;
    -- د) ما يخص النشاط
    if a.id is not null and why is null then
      if cfg->'hold' ? a.id then why := 'النشاط له حكم خاص ولا يصدر له تصريح تلقائي';
      elsif coalesce(a.data->>'status', '') <> 'مجدول' then why := 'حالة النشاط: ' || coalesce(a.data->>'status', 'غير محددة');
      elsif coalesce(a.data->>'notes', '') ~ '⚠' and p_by is null and not coalesce(cfg->'cleared' ? a.id, false) then why := 'على النشاط ملاحظة تحذير تحتاج قرارًا: ' || left(btrim(regexp_replace(substring(a.data->>'notes' from '⚠[^·]*'), '⚠', '', 'g')), 160); can := true;
      elsif coalesce(a.data->>'type', '') !~ 'درس|حلق' and m is null and m3 is null and not coalesce((ra->>'clear')::boolean, false) then why := 'محاضرة أو دورة: مواعيدها غير صريحة في الكتاب';
      elsif coalesce(a.data->>'rep', 'weekly') not in ('', 'weekly', 'n1', 'n2', 'n3', 'n4', 'last') and not exists (select 1 from public.permits q where q.act_id = a.id) then why := 'تكرار النشاط شهري: حدّد موعده';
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
        -- كتاب بدرس واحد وذكر الرد محاضره ويومه ووقته ونصه كله معروف: يصدره المخوّل (كتاب 24/12/2026)
        if hit = 0 and p_by is not null and nrows = 1 and strpos(rb, private.pa_cmp(a.data->>'lect')) > 0 and private.pa_days(replace(replace(rb, private.pa_cmp(a.data->>'lect'), '|'), private.pa_cmp(a.data->>'time'), '|')) = private.pa_int_days(a.data) and strpos(rb, private.pa_cmp(a.data->>'time')) > 0 and private.pa_plain_ok(w.body, a.data->>'lect', a.data->>'time') then hit := 1; end if;
        if hit = 0 and not coalesce(r.seg = any (rrows), false) then why := 'لم يَرِد هذا الموعد في جدول الموافقة'; end if;
      end if;
      if why is null and exists (select 1 from public.portal_accounts q where q.dept = dp and q.comm = a.data->>'comm' and q.role = 'منسق') and not exists (select 1 from public.portal_accounts q where q.dept = dp and q.comm = a.data->>'comm' and q.role = 'منسق' and not public.pa_blocked(q.phone)) then why := 'منسق الجالية موقوف'; end if;
      if why is null then
        select p2.no into other from public.permits p2 join public.acts x on x.id = p2.act_id where p2.dept = dp and not coalesce(p2.revoked, false) and p2.until >= greatest(s, t) and x.id <> a.id and (x.data->>'mosque' = a.data->>'mosque' or x.data->>'comm' is distinct from a.data->>'comm' and x.data->>'doc' is distinct from a.data->>'doc' and private.mosque_kin(dp, x.data->>'mosque', a.data->>'mosque')) and coalesce(x.data->>'status', '') = 'مجدول'
           and private.pa_int_days(x.data) && private.pa_int_days(a.data) and private.time_meets(x.data->>'time', a.data->>'time') and coalesce(x.data->>'rep', 'weekly') in ('', 'weekly') limit 1;
        if found then why := 'تعارض مع التصريح ' || other || (select case when y.data->>'mosque' = a.data->>'mosque' then ' في المسجد والوقت نفسيهما' else ' بالوقت نفسه، وقد يكون المسجد نفسه باسم: ' || coalesce((select q.name from public.mosques_n q where q.dept = dp and q.id = y.data->>'mosque'), '') end from public.permits p3 join public.acts y on y.id = p3.act_id where p3.no = other limit 1); end if; end if;
    end if;
    -- ما مضى موعده لا يحتاج تصريحًا ولا قرارًا
    if st is null and why ~ '^(مدة الموافقة انتهت|موعد المحاضرة مضى|انتهى موعده)' then st := 'skipped'; can := false; end if;
    det := det || jsonb_strip_nulls(jsonb_build_object('lbl', case when a.id is null and ra is null then private.pa_row_label(dp, l.body, r.n) end, 'lect', coalesce(a.data->>'lect', ra->>'lect'), 'mosque', private.mosque_label(dp, a.data->>'mosque', a.data->>'gov'), 'seg', case when a.id is null then left(r.seg, 160) end, 'start', s, 'end', e, 'cond', v->>'cond', 'can', case when can then true end));

    if r.n > 0 and why is null and wait0 is null then update public.permit_auto x set act_key = k where x.letter_id = l.id and x.act_key <> k and (x.detail->>'row')::int = r.n and x.state in ('review', 'waiting') and not exists (select 1 from public.permit_auto y where y.letter_id = l.id and y.act_key = k); end if;
    if why is null and wait0 is null then
      begin
        if newact then insert into public.acts(id, data, dept, updated_by) values (a.id, a.data, dp, p_by) on conflict (id) do nothing; select * into a from public.acts where id = a.id; end if;
        p := private.permit_auto_issue(a, l, w, s, e, v->>'cond', p_by);
        -- الموافقة تدخل سجل «الموافقات» عند أول تصريح لها
        update public.refs f set data = jsonb_set(f.data, '{list}', private.docs_put(f.data->'list', dp, w.no, jsonb_build_object('no', l.no, 'date', rd::text, 'subj', 'موافقة ' || coalesce(nullif(a.data->>'type', ''), 'درس ديني') || '، ' || coalesce(a.data->>'comm', ''), 'comm', coalesce(a.data->>'comm', ''), 'start', s::text, 'end', e::text, 'notes', 'رد ' || w.no || case when ren is not null then '، تجديد ' || ren else '' end)))
          where f.id = private.ref_id(dp, 'docs') and not exists (select 1 from jsonb_array_elements(f.data->'list') x where x->>'no' = l.no);
        if rq.id is not null then
          update public.requests z set data = z.data || jsonb_build_object('doc', l.no, 'permits', (case when jsonb_typeof(z.data->'permits') = 'array' then z.data->'permits' else '[]' end) || to_jsonb(p.id::text)), updated_at = now() where z.id = rq.id returning * into rq;
          -- الطلب يكتمل بصدور تصاريح كل أنشطته. «معتمد» قرار رسمي لرئيس القسم فلا يضعه النظام
          if rq.status <> 'معتمد' and jsonb_array_length(rq.data->'acts') > 0 and (select bool_and(z->>'st' = 'issued') from jsonb_array_elements(private.req_results(rq.id, k, p.id)) z) then update public.requests z set status = 'مكتمل', data = z.data || jsonb_build_object('reply', 'صدرت الموافقة والتصريح، وهو متاح في «التصاريح» بالبوابة.', 'reply_at', now()) where z.id = rq.id; end if;
        end if;
        insert into public.permit_auto(dept, letter_id, letter_no, reply_id, reply_no, act_key, act_id, req_id, permit_id, state, reason, detail, decided_by, decided_at) values (dp, l.id, l.no, w.id, w.no, k, a.id, rq.id, p.id, 'issued', '', det || jsonb_build_object('no', p.no), p_by, case when p_by is not null then now() end)
          on conflict (letter_id, act_key) do update set reply_id = excluded.reply_id, reply_no = excluded.reply_no, act_id = excluded.act_id, req_id = excluded.req_id, permit_id = excluded.permit_id, state = 'issued', reason = '', detail = excluded.detail, updated_at = now(), decided_by = excluded.decided_by, decided_at = excluded.decided_at;
        insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op, new_v) values (p_by, case when p_by is null then 'auto' else 'permit' end, 'permits', p.id::text, 'auto_issue', jsonb_build_object('no', p.no, 'letter', l.no, 'reply', w.no, 'act', a.id, 'start', s, 'end', e, 'cond', v->>'cond', 'ev', q->>'ev'));
        n_iss := n_iss + 1; continue;
      exception when others then why := 'لم يكتمل الإصدار: ' || left(sqlerrm, 160); end;
    end if;
    -- الصف سجل واحد دائمًا: إن عُرف نشاطه بعد أن كان بلا نشاط (أو تغيّر) ينتقل سجله ولا يُضاف سجل ثان
    if r.n > 0 then update public.permit_auto x set act_key = k, act_id = case when newact then null else a.id end where x.letter_id = l.id and x.act_key <> k and (x.detail->>'row')::int = r.n and x.state in ('review', 'waiting')
      and not exists (select 1 from public.permit_auto y where y.letter_id = l.id and y.act_key = k); end if;
    st := case when why is null then 'waiting' when st in ('skipped', 'excluded') then st else 'review' end; n_rev := n_rev + 1;
    select reason into other from public.permit_auto where letter_id = l.id and act_key = k;
    insert into public.permit_auto(dept, letter_id, letter_no, reply_id, reply_no, act_key, act_id, req_id, state, reason, detail) values (dp, l.id, l.no, w.id, w.no, k, case when newact then null else a.id end, rq.id, st, coalesce(why, wait0), det)
      on conflict (letter_id, act_key) do update set reply_id = excluded.reply_id, reply_no = excluded.reply_no, act_id = excluded.act_id, state = excluded.state, reason = excluded.reason, detail = excluded.detail, updated_at = now();
    if st in ('review', 'excluded') and other is distinct from why and p_by is null then n_cut := n_cut + (st = 'excluded')::int; msg := concat_ws(E'\n', msg, concat_ws(' · ', coalesce(det->>'lect', det->>'lbl'), det->>'mosque', why, det->>'todo')); end if;
  end loop;
  -- كل دروس الكتاب لها تصاريح سارية: تُسجَّل الموافقة وحدها فلا يبقى الكتاب مطلوبًا
  if doc is null and s0 is not null and e0 is not null and n_iss = 0 and exists (select 1 from public.permit_auto x where x.letter_id = l.id and x.state = 'skipped' and x.act_id is not null) and not exists (select 1 from public.permit_auto x where x.letter_id = l.id and x.state not in ('skipped', 'excluded', 'dismissed')) then
    update public.refs f set data = jsonb_set(f.data, '{list}', (f.data->'list') || (select jsonb_build_array(jsonb_build_object('no', l.no, 'date', rd::text, 'subj', 'موافقة ' || coalesce(nullif(y.data->>'type', ''), 'درس ديني') || '، ' || coalesce(y.data->>'comm', ''), 'comm', coalesce(y.data->>'comm', ''), 'start', s0::text, 'end', e0::text, 'notes', 'رد ' || w.no || case when ren is not null then '، تجديد ' || ren else '' end))
        from public.permit_auto x join public.acts y on y.id = x.act_id where x.letter_id = l.id and x.state = 'skipped' order by x.id limit 1))
      where f.id = private.ref_id(dp, 'docs') and not exists (select 1 from jsonb_array_elements(f.data->'list') x where x->>'no' in (l.no, w.no)) and exists (select 1 from public.permit_auto x join public.acts y on y.id = x.act_id where x.letter_id = l.id and x.state = 'skipped'); end if;
  -- إشعار واحد للكتاب يجمع دروسه: إشعارات الرابط الواحد يحل آخرها محل سابقها
  if msg is not null then for u in select * from public.permit_notify_recipients() loop perform public.notify(u, 'permit_missing', case when n_cut > 0 then 'درس مستثنى من الموافقة ' else 'موافقة تحتاج استكمالًا، أسندها لموظف: ' end || l.no || case when n_iss > 0 then ' (صدر تصريح ' || n_iss || ' من ' || nrows || ')' else '' end, left(msg, 900), '#pau:' || w.id); end loop; end if;
  for r in select y.data->>'comm' c, count(*) n, min(p2.no) no, min(p2.data->>'mosque') mos, max(p2.until) u, string_agg(p2.data->>'sheikh', '، ' order by p2.no) sh from public.permit_auto x join public.permits p2 on p2.id = x.permit_id join public.acts y on y.id = x.act_id where x.letter_id = l.id and x.state = 'issued' and p2.issued_at = now() group by 1 loop
    perform private.portal_permit_push(r.c, case when r.n = 1 then 'تمت الموافقة وصدر تصريح نشاطكم' else 'تمت الموافقة وصدرت تصاريح أنشطتكم' end, case when r.n = 1 then private.permit_push_body(r.mos, r.sh, r.u) else private.permit_push_body(null, r.sh, null, r.n) end); end loop;
  perform set_config('permit.batch', '', true);
  perform set_config('app.dept', '', true);
  return jsonb_build_object('issued', n_iss, 'review', n_rev);
end $function$;
drop function if exists private.dmy(text);
drop index if exists private.portal_notice_reads_notice_idx;
