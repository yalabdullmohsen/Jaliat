-- v750a: التصاريح التلقائية تتعرف على التصريح القائم، وتقرأ صف الكتاب كاملًا، وتقول سببًا واحدًا واضحًا، ومعها زر المزامنة
-- أيام الصف كما وردت، ومنها «آخر جمعة من كل شهر» بلا أل التعريف
create or replace function private.pa_row_days(p_seg text) returns int[] language sql immutable set search_path to 'pg_catalog', 'public' as $f$
  select case when private.pa_days(p_seg) <> '{}' then private.pa_days(p_seg) else array(select g from generate_series(0, 6) g where strpos(replace(p_seg, 'صلاهالجمعه', ''), (array['احد','اثنين','ثلاثاء','اربعاء','خميس','جمعه','سبت'])[g + 1]) > 0) end $f$;

-- صف الكتاب بنصه الأصلي: المقطع الذي يطابق قراءة pa_rows حرفًا بحرف، وإلا فلا شيء (رقم قطعة أو ساعة لا يُحسب رقم صف)
create or replace function private.pa_row_raw(p_body text, p_n integer, p_seg text) returns text language plpgsql immutable set search_path to 'pg_catalog', 'public' as $f$
declare t text := regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'); a int; b int; i int := 1; j int; x text;
begin
  if coalesce(p_seg, '') = '' or p_n < 1 then return null; end if;
  t := regexp_replace(t, '^.*?اليوم(?: ?والتاريخ)? ?(?:الوقت|التوقيت)', ''); t := regexp_replace(t, '(وتفضلوا|علم[اًا]+ ب|المرفقات).*$', '');
  loop
    a := regexp_instr(t, '(?<![0-9])' || p_n || '(?= ?[ء-ي])', 1, i); exit when a = 0 or i > 40; a := a + length(p_n::text); j := 1;
    loop
      b := regexp_instr(substr(t, a), '(?<![0-9])' || (p_n + 1) || '(?= ?[ء-ي])', 1, j); x := case when b > 0 then substr(t, a, b - 1) else substr(t, a) end;
      if private.pa_cmp(x) = p_seg then return btrim(x); end if;
      exit when b = 0 or j > 20; j := j + 1; end loop;
    i := i + 1; end loop;
  return null;
end $f$;

/* موعد الصف من آخره: أيام صريحة أو «آخر جمعة من كل شهر»، ثم تاريخ اليوم إن كُتب، ثم وقت واحد. أي كلمة زائدة (إلى، ما عدا، بساعة، تاريخ لا يوافق يومه) تعيد null ويقرؤه الموظف */
create or replace function private.pa_when(p_raw text) returns jsonb language plpgsql immutable set search_path to 'pg_catalog', 'public' as $f$
declare z text := translate(public.wqx_norm(coalesce(p_raw, '')), '٠١٢٣٤٥٦٧٨٩', '0123456789'); m text[]; h text[]; i int; ds int[]; dt date; tm text; h1 int; h2 int; p1 text; p2 text; dn constant text[] := array['احد','اثنين','ثلاثاء','اربعاء','خميس','جمعه','سبت']; mn constant text[] := array['يناير','فبراير','مارس','ابريل','مايو','يونيو','يوليو','اغسطس','سبتمبر','اكتوبر','نوفمبر','ديسمبر'];
  g constant text := '(?:العاصمه|حولي|الفروانيه|الاحمدي|الجهراء|مباركالكبير)'; d constant text := '(?:ال)?(?:احد|اثنين|ثلاثاء|اربعاء|خميس|جمعه|سبت)';
begin
  for i in 1..12 loop z := regexp_replace(z, '([0-9]) ?' || mn[i] || ' ?(20[0-9]{2})', '\1/' || i || '/\2', 'g'); end loop;
  z := regexp_replace(regexp_replace(z, '(20[0-9]{2})/([0-9]{1,2})/([0-9]{1,2})(?![0-9])', '\3/\2/\1', 'g'), '[^ء-ي0-9/:]', '', 'g');
  m := regexp_match(z, g || '(?:ايام|يوم|كل)*(?:(اول|ثاني|ثالث|رابع|اخر)(?:يوم)?(' || d || ')منكلشهر|(' || d || '(?:و?' || d || ')*)(?:الموافق)?([0-9]{1,2}/[0-9]{1,2}/20[0-9]{2})?)(بعدصلاه(?:الفجر|الظهر|العصر|المغرب|العشاء|الجمعه)|من(?:الساعه)?[0-9]{1,2}(?::[0-9]{2})?(?:صباحا|مساء|ص|م)?(?:الي|حتي)(?:الساعه)?[0-9]{1,2}(?::[0-9]{2})?(?:صباحا|مساء|ص|م))$');
  if m is null then   -- يومه وتاريخه واضحان ووقته لا: يكفي ليُعرف أن موعده مضى
    m := regexp_match(z, g || '(?:يوم)?' || d || '(?:فقط)?(?:الموافق)?([0-9]{1,2})/([0-9]{1,2})/(20[0-9]{2})م?(?:من)?(?:بعدصلاه[ء-ي]+|(?:الساعه)?[0-9]{1,2}(?::[0-9]{2})?(?:ص|م)[ء-ي]*)(?![0-9/])'); if m is null or z ~ '(فصاعد|لمده|حتي[0-9]|الي[0-9]|من[0-9]+/|اعتبار|ابتداء|اسبوعي|دائم|كل|شهر)' or z ~ '20[0-9]{2}.*20[0-9]{2}' then return null; end if;
    begin return jsonb_build_object('only', make_date(m[3]::int, m[2]::int, m[1]::int)); exception when others then return null; end; end if;
  if m[1] is null and z ~ 'شهر' or m[4] is not null and z ~ '(اسبوعي|دائم)' then return null; end if;
  select array_agg(x - 1 order by x) into ds from generate_series(1, 7) x where strpos(coalesce(m[2], m[3]), dn[x]) > 0;
  if m[4] is not null then
    begin dt := make_date(split_part(m[4], '/', 3)::int, split_part(m[4], '/', 2)::int, split_part(m[4], '/', 1)::int); exception when others then return null; end;
    if cardinality(ds) <> 1 or extract(dow from dt)::int <> ds[1] then return null; end if; end if;
  if m[5] ~ '^بعد' then tm := (array['بعد صلاة الفجر','بعد صلاة الظهر','بعد صلاة العصر','بعد صلاة المغرب','بعد صلاة العشاء','بعد صلاة الجمعة'])[array_position(array['الفجر','الظهر','العصر','المغرب','العشاء','الجمعه'], substr(m[5], 8))];
  else
    h := regexp_match(m[5], '^من(?:الساعه)?([0-9]{1,2})(?::([0-9]{2}))?(ص|م)?[^0-9]*?(?:الي|حتي)(?:الساعه)?([0-9]{1,2})(?::([0-9]{2}))?(ص|م)'); if h is null then return null; end if;
    h1 := h[1]::int; h2 := h[4]::int; p2 := h[6]; p1 := h[3]; if h1 not between 1 and 12 or h2 not between 1 and 12 or greatest(coalesce(h[2], '0')::int, coalesce(h[5], '0')::int) > 59 then return null; end if;
    -- بداية بلا «صباحًا أو مساءً» تأخذ فترة النهاية إن كانت قبلها في الفترة نفسها، وإلا فهي ملتبسة
    if p1 is null then if (h1 % 12) * 60 + coalesce(h[2], '0')::int >= (h2 % 12) * 60 + coalesce(h[5], '0')::int then return null; end if; p1 := p2; end if;
    if (h1 % 12 + case p1 when 'م' then 12 else 0 end) * 60 + coalesce(h[2], '0')::int >= (h2 % 12 + case p2 when 'م' then 12 else 0 end) * 60 + coalesce(h[5], '0')::int then return null; end if;
    tm := 'من ' || h1 || ':' || coalesce(h[2], '00') || ' ' || p1 || ' إلى ' || h2 || ':' || coalesce(h[5], '00') || ' ' || p2; end if;
  if tm is null or ds is null then return null; end if;
  return jsonb_strip_nulls(jsonb_build_object('days', to_jsonb(ds), 'time', tm, 'date', dt, 'rep', case m[1] when 'اول' then 'n1' when 'ثاني' then 'n2' when 'ثالث' then 'n3' when 'رابع' then 'n4' when 'اخر' then 'last' else 'weekly' end));
end $f$;

/* صف له تصريح صدر يدويًا أو باسم مكتوب بطريقة أخرى. sure: المحاضر والمسجد كله وكل الأيام والوقت والتكرار سواء. وغير ذلك «قريب» يراجعه الموظف ولا يُخفى.
   p_nos أولها رقم كتابنا ثم رقم رده. تصريح الموافقة السابقة لا يغطي تجديدها ما لم يبلغ نهايتها. والملغى من الكتاب نفسه ألغاه موظف فلا يصدر ثانية آليًا */
create or replace function private.pa_covered(p_dept text, p_nos text[], p_seg text, p_when jsonb, p_end date) returns table(no text, act text, revoked boolean, sure boolean) language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  with d as (select case when p_when is null then private.pa_row_days(p_seg) else array(select v::int from jsonb_array_elements_text(p_when->'days') v) end ds, regexp_instr(p_seg, '(درس|دروس|محاضر|دوره|حلقه)') at_),
    c0 as materialized (select p.no, p.act_id, p.until, p.data, coalesce(p.revoked, false) rv, x.data->>'status' = 'مجدول' live, coalesce(x.data->>'doc', '') = any (p_nos[1:2]) or coalesce(p.data->'book'->>'no', '') = any (p_nos[1:2]) mine
      from public.permits p join public.acts x on x.id = p.act_id where p.dept = p_dept and p.until >= (now() at time zone 'Asia/Kuwait')::date),
    c1 as materialized (select c0.*, array(select private.pa_cmp(z) from regexp_split_to_table(c0.data->>'sheikh', '\s*[/،]\s*|\s+و\s+|\s+-\s+') z where length(private.pa_cmp(z)) > 6 order by length(z) desc) lc from c0 where c0.mine and c0.rv or c0.until >= p_end - 30 or coalesce(c0.data->'book'->>'no', '') = p_nos[1]),
    c2 as materialized (select c1.*, case when d.at_ > 0 then left(p_seg, d.at_ - 1) else p_seg end names, case when d.at_ > 0 then substr(p_seg, d.at_) else p_seg end part from c1, d where exists (select 1 from unnest(c1.lc) z where strpos(p_seg, z) > 0)),
    -- ما بقي من أسماء الصف بعد أسماء التصريح: محاضر ليس فيه
    c3 as materialized (select c2.*, regexp_replace(regexp_replace(case when cardinality(lc) > 0 then regexp_replace(names, '(' || array_to_string(lc, '|') || ')', '', 'g') else names end, '(بمشاركه|فضيله|الشيخ|الدكتور|الحافظ)', '', 'g'), '^و$', '') left_, regexp_replace(part, '(' || array_to_string(lc, '|') || ')', '|', 'g') mp,
        string_to_array(regexp_replace(c2.data->>'mosque', '\([^)]*\)?', '', 'g'), '،') ma from c2),
    c as materialized (select p.*, private.pa_int_days(p.data) ds, private.pa_cmp(regexp_replace(p.data->>'time', '^.*،', '')) tm, case when p.data->>'rep' = 'once' or p.until::text = p.data->>'date' then 'once' else coalesce(nullif(p.data->>'rep', ''), 'weekly') end rep,
        coalesce(private.pa_cmp(regexp_replace(p.ma[2], 'ق ?[0-9]+', '', 'g')), '') ar,
        (select count(*) filter (where strpos(p.mp, w) > 0)::numeric / nullif(count(*), 0) from (select private.pa_cmp(z) w from regexp_split_to_table(regexp_replace(btrim(p.ma[1]), '^(مسجد|جامع)\s+', ''), '\s+') z) y where length(w) > 2 or w ~ '^ق[0-9]') mos from c3 p),
    k as (select c.*, c.mos = 1 and c.ar <> '' and strpos(c.mp, c.ar) > 0 and (c.live or c.rv) and case when p_when is null then c.mine and p_seg !~ '(عدا|الاحدالي|الي(الاثنين|الثلاثاء|الاربعاء|الخميس|الجمعه|السبت))' and (d.at_ = 0 or c.left_ = '')
            else c.left_ = '' and c.rep = case when p_when ? 'date' then 'once' else p_when->>'rep' end and (not p_when ? 'date' or c.data->>'date' = p_when->>'date') end and c.ds @> d.ds ok from c, d
      where c.mos >= 0.5 and c.ds && d.ds
        and case when p_when is null then (p_seg ~ 'بعدصلاه') = (c.tm ~ 'بعدصلاه') and (c.tm !~ 'بعدصلاه' or strpos(p_seg, substring(c.tm from 'بعدصلاه.*$')) > 0) else c.tm = private.pa_cmp(p_when->>'time') end
        -- تصريح ليوم آخر بتاريخه لا صلة له بهذا الصف
        and not (c.rep = 'once' and p_when ? 'date' and c.data->>'date' is distinct from p_when->>'date'))
  select k.no, k.act_id, k.rv, k.ok from k where k.ok or not k.rv order by k.ok desc, k.rv, k.mine desc, k.until desc limit 1 $f$;

-- جدول «اليوم والتاريخ» كله مضى: آخر تواريخه، وإلا null. لا يُحسب تاريخ ورد في غير الجدول
create or replace function private.pa_dates_past(p_body text) returns date language plpgsql immutable set search_path to 'pg_catalog', 'public' as $f$
declare t text := (regexp_match(regexp_replace(translate(coalesce(p_body, ''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\s+', ' ', 'g'), 'اليوم ?و?التاريخ ?1(?=[ء-ي ])(.*?)(?:وتفضلوا|علم|المرفقات|$)'))[1]; o date;
begin
  if t is null or t ~ '(من|إلى|الى|حتى|اعتبار|ابتداء) ?[0-9]' then return null; end if;
  if (select count(*) from regexp_matches(t, '(?:الأحد|الاحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت) ?[0-9]{1,2}/[0-9]{1,2}/20[0-9]{2}', 'g')) <> (select count(*) from regexp_matches(t, '(?:الأحد|الاحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت)', 'g')) then return null; end if;
  select max(make_date(z[3]::int, z[2]::int, z[1]::int)) into o from regexp_matches(t, '([0-9]{1,2})/([0-9]{1,2})/(20[0-9]{2})', 'g') z; return o;
exception when others then return null;
end $f$;

/* قراءة صف كامل من جدول كتابنا لتسجيل نشاطه: كل خانة من مصدر مؤكد (الموعد من pa_when، والمسجد باسمه كاملًا ومنطقته من السجل، والجالية من منسقها أو من سجل المحاضر)،
   وما لم يُقرأ بثقة يعود why بسبب واحد واضح. لا يُخمَّن شيء */
create or replace function private.pa_row_read(p_dept text, p_no text, p_actions text, p_raw text, p_when jsonb) returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
declare raw text := btrim(coalesce(p_raw, '')); at_ int; lc text; rest text; rs text; rep text := p_when->>'rep'; ds int[]; ty text; ids text[]; q public.mosques_n; cm text; k int; x record; tc text;
begin
  if raw = '' then return '{"why":"صف الكتاب غير مقروء"}'; end if;
  if p_when is null then return '{"why":"يوم الدرس أو وقته غير واضح في الجدول"}'; end if;
  ds := array(select v::int from jsonb_array_elements_text(p_when->'days') v); tc := private.pa_cmp(p_when->>'time');
  at_ := regexp_instr(raw, '(درس|دروس|محاضر|دورة|حلقة|مسجد|جامع)'); if at_ < 6 then return '{"why":"اسم المحاضر غير واضح في الجدول"}'; end if;
  lc := btrim(regexp_replace(regexp_replace(left(raw, at_ - 1), ' و(الشيخ|الدكتور) ', ' / ', 'g'), '(^|/ ?|، ?)(بمشاركة )?(فضيلة )?(الشيخ|الدكتور|الأستاذ|الأخت الفاضلة|الأخ)( /)? ?', '\1', 'g'), ' /،'); rest := substr(raw, at_); rs := private.pa_cmp(rest);
  if length(lc) > 90 or exists (select 1 from regexp_split_to_table(lc, ' ?[/،] ?') z where z !~ '^[ء-يً-ْ]+( [ء-يً-ْ]+)+$') then return '{"why":"اسم المحاضر غير واضح في الجدول"}'; end if;
  lc := regexp_replace(lc, ' ?[/،] ?', ' / ', 'g');
  -- المسجد: اسمه كاملًا بعد نوع البرنامج، تليه منطقته فالمحافظة
  select array_agg(a.id) into ids from public.mosques_n a where a.dept = p_dept and a.in_ref and coalesce(a.area, '') <> ''
    and rs ~ ('(مسجد|جامع|ديني|دينيه|اسبوعي|اسبوعيه|دائم|دائمه|شهري|شهريه|الكريم|الشريف|علميه)' || private.pa_cmp(regexp_replace(a.name, '^(مسجد|جامع)\s+', '')) || '(قطعه[0-9]+(شارع[0-9]+)?|ق[0-9]+)?' || private.pa_cmp(a.area) || '(قطعه[0-9]+|ق[0-9]+)?' || coalesce(nullif(private.pa_cmp(a.gov), ''), '(العاصمه|حولي|الفروانيه|الاحمدي|الجهراء|مباركالكبير)'));
  if coalesce(cardinality(ids), 0) <> 1 then return jsonb_build_object('why', 'المسجد في الكتاب لا يطابق اسمًا واحدًا في سجل المساجد'); end if;
  select * into q from public.mosques_n a where a.dept = p_dept and a.id = ids[1]; q.gov := coalesce(nullif(q.gov, ''), (regexp_match(rest, '(العاصمة|حولي|الفروانية|الأحمدي|الجهراء|مبارك الكبير)'))[1]);
  if q.gov is null then return jsonb_build_object('why', 'محافظة مسجد ' || q.name || ' غير مسجلة'); end if;
  ty := case when rest ~ '^محاضر' then 'محاضرة' when rest ~ '^دورة' then 'دورة علمية' else 'درس ديني' end;
  -- النشاط القائم في المسجد واليوم والوقت: يُستعمل إن طابق الصف في محاضريه وأيامه وتكراره، وغيره يُراجع
  for x in select a.id, a.data->>'n' n, a.data->>'lect' l, private.pa_int_days(a.data) = ds and coalesce(nullif(a.data->>'rep', ''), 'weekly') = rep and not p_when ? 'date'
        and (select array_agg(private.pa_cmp(z) order by private.pa_cmp(z)) from regexp_split_to_table(lc, ' / ') z) = (select array_agg(private.pa_cmp(y) order by private.pa_cmp(y)) from regexp_split_to_table(a.data->>'lect', '\s*[/،]\s*') y) me
      from public.acts a where a.dept = p_dept and a.data->>'mosque' = q.id and a.data->>'status' = 'مجدول' and private.pa_int_days(a.data) && ds and private.pa_cmp(regexp_replace(a.data->>'time', '^.*،', '')) = tc
        and (nullif(a.data->>'end', '') is null or a.data->>'end' >= (now() at time zone 'Asia/Kuwait')::date::text) and not (p_when ? 'date' and a.data->>'start' = a.data->>'end' and a.data->>'end' <> p_when->>'date') order by 4 loop
    if x.me then return jsonb_build_object('act', x.id); end if;
    return jsonb_build_object('why', 'تعارض: النشاط ' || x.n || ' (' || x.l || ') في المسجد واليوم والوقت نفسها'); end loop;
  -- الجالية: هاتف منسقها في تأشيرة الكتاب، ثم سجل المحاضر، ثم بقية دروس الكتاب
  select count(distinct c->>'comm'), min(c->>'comm') into k, cm from public.refs r, jsonb_array_elements(r.data->'list') c where r.id = private.ref_id(p_dept, 'coords') and coalesce(c->>'status', '') <> 'سابق' and coalesce(c->>'comm', '') <> ''
    and right(regexp_replace(coalesce(c->>'phone', ''), '\D', '', 'g'), 8) in (select z[1] from regexp_matches(coalesce(p_actions, ''), '(?<![0-9])([4569][0-9]{7})(?![0-9])', 'g') z);
  if k = 0 then select count(distinct z.c), min(z.c) into k, cm from (select a.data->>'comm' c from public.acts a, regexp_split_to_table(a.data->>'lect', '\s*[/،]\s*') y where a.dept = p_dept and coalesce(a.data->>'status', '') <> 'ملغى' and private.pa_cmp(y) in (select private.pa_cmp(u) from regexp_split_to_table(lc, ' / ') u)) z where coalesce(z.c, '') <> ''; end if;
  if k = 0 then select count(distinct a.data->>'comm'), min(a.data->>'comm') into k, cm from public.acts a where a.dept = p_dept and a.data->>'doc' = p_no and coalesce(a.data->>'comm', '') <> ''; end if;
  if k <> 1 then return jsonb_build_object('why', 'جالية المحاضر ' || lc || ' غير محددة'); end if;
  return jsonb_strip_nulls(jsonb_build_object('lect', lc, 'mosRaw', q.name, 'area', q.area, 'gov', q.gov, 'mid', q.id, 'days', to_jsonb(ds), 'time', p_when->>'time', 'type', ty, 'title', '', 'comm', cm, 'rep', nullif(rep, 'weekly'), 'clear', case when p_when ? 'date' or rep <> 'weekly' then true end));
end $f$;

-- خانة المسجد في الصف: بين نوع البرنامج والمحافظة، بلا المنطقة. بها يُعرف المستثنى، لا باسم محاضر ولا منطقة
create or replace function private.pa_cell(p_dept text, p_seg text) returns text language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
declare c text := (regexp_match(p_seg, '^.*(?:ديني|دينيه|اسبوعي|اسبوعيه|دائم|دائمه|شهريه|الكريم|الشريف|علميه|الاورديه|مسجد)(.+?)(?:العاصمه|حولي|الفروانيه|الاحمدي|الجهراء|مباركالكبير)'))[1]; ar text;
begin
  if c is null then return null; end if;
  select a into ar from (select distinct regexp_replace(private.pa_cmp(q.area), 'ق[0-9]+$', '') a from public.mosques_n q where q.dept = p_dept) z where length(a) > 2 and c ~ (a || '(ق[0-9]+|قطعه[0-9]+)?$') order by length(a) desc limit 1;
  return case when ar is not null then coalesce(nullif(regexp_replace(c, ar || '(ق[0-9]+|قطعه[0-9]+)?$', ''), ''), '؟' || c) else '؟' || c end;   -- «؟»: المنطقة غير معروفة، فلا يُحسم به استثناء
end $f$;

/* عبارة استثناء تعدّ أكثر من مسجد وكلمة «مسجد» مرة واحدة («عدا مسجد السداح والمثال»): كل مسجد من صفوفنا ورد فيها يُقرأ ولا يُعدّ موافقًا عليه، واسم لا نعرفه يوقف الكتاب كله حتى يقرأه الموظف */
create or replace function private.wq_ex_more(p_t text, p_rows jsonb, p_hits jsonb) returns jsonb language plpgsql immutable set search_path to 'pg_catalog', 'public' as $f$
declare h jsonb := coalesce(p_hits, '{}'); all_ text := private.pa_cmp(p_t); r text; x text; z text; i int := 0; ns text[];
begin
  if public.wqx_norm(p_t) !~ '(مسجد|جامع)' then return p_hits; end if;
  select h || coalesce(jsonb_object_agg(e->>'n', 1), '{}') into h from jsonb_array_elements(p_rows) e, lateral (select replace(coalesce(e->>'cell', private.pa_cmp(e->>'mosque'), ''), '؟', '') c) q where length(q.c) > 3 and strpos(all_, q.c) > 0 and not h ? (e->>'n')
    and not exists (select 1 from jsonb_array_elements(p_rows) f where h ? (f->>'n') and replace(coalesce(f->>'cell', private.pa_cmp(f->>'mosque'), ''), '؟', '') = q.c or h->>(f->>'n') = '2' and strpos(all_, private.pa_cmp(f->>'mosque')) > 0 and strpos(private.pa_cmp(f->>'mosque'), q.c) > 0);   -- درس آخر في المسجد نفسه حسمه المحاضر أو الموعد
  r := (regexp_match(public.wqx_norm(p_t), '(?:مسجد|جامع)[ (:]+(.*)$'))[1];
  r := regexp_replace(coalesce(r, ''), '[،, ]*(?:وذلك |و)?(?:نظرا|بسبب|لوجود|لمخالف|لتعارض|للتعارض|لعدم|لكون|حيث|لان|لانه|لما |ف?انه |ف?انها |فهو |تجنبا|حرصا|وذلك|(?:لل|ال)شيخ|(?:لل|ال)محاضر|يوم |ايام |بعد |قبل |في |ب?منطقه|ب?محافظه|مع |علي ).*$', '');
  for x in select btrim(regexp_replace(y, '[^ء-ي ]', ' ', 'g')) from regexp_split_to_table(r, '[،,/؛+]|\s-\s| و(?=[ء-ي]{3})') y loop
    i := i + 1; z := private.pa_cmp(x); continue when i = 1 or length(z) < 3 or x ~ '^(?:ال|لل|ب|في )?(?:مسجد|جامع|درس|دروس|محاضر)';
    continue when exists (select 1 from jsonb_array_elements(p_rows) f where h->>(f->>'n') = '2' and strpos(private.pa_cmp(f->>'mosque'), z) > 0 and strpos(all_, private.pa_cmp(f->>'mosque')) > 0);   -- «فهد ولؤلؤة العثمان» اسم واحد
    ns := array(select e->>'n' from jsonb_array_elements(p_rows) e, lateral (select replace(coalesce(e->>'cell', private.pa_cmp(e->>'mosque'), ''), '؟', '') c) q where length(q.c) > 3 and (strpos(q.c, z) > 0 or strpos(z, q.c) > 0));
    if cardinality(ns) = 0 then ns := array(select e->>'n' from jsonb_array_elements(p_rows) e); end if;
    select h || coalesce(jsonb_object_agg(q, 1), '{}') into h from unnest(ns) q where not h ? q; end loop;
  return h;
end $f$;

/* قرار الجهة في درس بعينه من كتاب بعينه، من نص الرد نفسه لا من سجل سابق: سبب الاستثناء أو null. يقرؤه حارس الإصدار فلا يصدر لمستثنى تصريح من أي زر */
create or replace function private.permit_cut_why(p_dept text, p_book text, p jsonb) returns text language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
declare l public.watheqa_docs; w record; rj jsonb; r record; v jsonb; d text; o text; bk text := regexp_replace(translate(coalesce(p_book, ''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '[^0-9-]', '', 'g'); ds int[] := private.pa_int_days(p); tm text := private.pa_cmp(regexp_replace(coalesce(p->>'time', ''), '^.*،', '')); ms text[]; rt text;
begin
  if bk = '' then return null; end if;
  select x.* into l from public.watheqa_docs x where x.dept = p_dept and x.dir = 'out' and (x.no = bk or x.id in (select y.parent from public.watheqa_docs y where y.dept = p_dept and y.no = bk and y.dir = 'in')) limit 1; if not found then return null; end if;
  select jsonb_agg(private.pa_row_info(p_dept, array[l.no], z.n, z.seg) order by z.n) into rj from private.pa_rows(l.body) z; if rj is null then return null; end if;
  ms := array(select private.pa_cmp(z) from regexp_split_to_table(regexp_replace(split_part(p->>'mosque', '،', 1), '(^مسجد|^جامع|[()])', ' ', 'g'), '\s+') z where length(private.pa_cmp(z)) > 3);
  for r in select z.n, z.seg from private.pa_rows(l.body) z loop
    -- الصف نفسه: المسجد كله (أو بعضه مع المحاضر نفسه)، واليوم، والوقت
    continue when cardinality(ds) > 0 and not private.pa_row_days(r.seg) && ds or cardinality(ms) = 0;
    continue when not (select bool_and(strpos(r.seg, z) > 0) from unnest(ms) z) and not (exists (select 1 from unnest(ms) z where strpos(r.seg, z) > 0) and exists (select 1 from regexp_split_to_table(p->>'sheikh', '\s*[/،]\s*|\s+و\s+|\s+-\s+') z where length(private.pa_cmp(z)) > 6 and strpos(r.seg, private.pa_cmp(regexp_replace(z, '^\s*(فضيلة )?(الشيخ|الدكتور|الأستاذ|الحافظ)\s*/?\s*', ''))) > 0));
    if tm ~ '^بعدصلاه' then continue when strpos(r.seg, tm) = 0;
    elsif tm <> '' then rt := private.pa_cmp(private.pa_when(private.pa_row_raw(l.body, r.n, r.seg))->>'time'); continue when r.seg ~ 'بعدصلاه' or rt is not null and rt <> tm; end if;
    -- آخر رد حسم الصف هو الحكم: اعتذار بعد موافقة يمنع، وموافقة صريحة بعد اعتذار تفتح
    o := null;
    for w in select y.* from public.watheqa_docs y where y.parent = l.id and y.dir = 'in' and coalesce(y.body, '') <> '' order by public.permit_wq_date(y.doc_date) nulls first, y.no loop
      v := public.permit_read(w.body, rj, concat_ws(E'\n', w.actions, w.att_text))->'rows'->(r.n::text); d := v->>'d';
      if d in ('no', 'time') then o := 'الرد ' || w.no || ': ' || coalesce(v->>'why', 'استثنى هذا الدرس'); elsif d = 'ok' and w.kind = 'موافقة' then o := null; end if; end loop;
    if o is not null then return o; end if; end loop;
  return null;
end $f$;

/* زر «مزامنة» في صفحة التصاريح: يراجع الموافقات الواصلة والمعلّقة الآن دون انتظار الدقائق العشر، ويعيد ما صدر وما بقي */
create or replace function public.permit_sync_now() returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare t0 timestamptz := clock_timestamp(); dp text := public.cur_dept_strict(); r jsonb;
begin
  if not coalesce(public.my_can_permit(), false) then raise exception 'مزامنة التصاريح للمخوّل بالتصاريح' using errcode = '42501'; end if;
  -- أقدم أربعة كتب معلّقة في كل ضغطة حتى لا يطول الطلب، والباقي تراجعه الدورة كل عشر دقائق
  update public.permit_auto set updated_at = now() - interval '11 minutes' where dept = dp and state in ('waiting', 'review') and updated_at > now() - interval '11 minutes'
    and letter_id in (select z.letter_id from public.permit_auto z where z.dept = dp and z.state in ('waiting', 'review') group by z.letter_id order by min(z.updated_at) limit 4);
  perform set_config('app.pauto_dept', dp, true); r := public.permit_auto_run(); perform set_config('app.pauto_dept', '', true);
  return jsonb_build_object('off', coalesce((r->>'off')::boolean, false), 'busy', coalesce((r->>'busy')::boolean, false), 'issued', (select count(*) from public.permit_auto where dept = dp and state = 'issued' and updated_at >= t0 - interval '1 second'),
    'left', (select count(*) from public.permit_auto where dept = dp and state in ('review', 'waiting')), 'synced', (select max(synced_at) from public.watheqa_docs where dept = dp));
end $f$;
revoke all on function public.permit_sync_now() from public, anon; grant execute on function public.permit_sync_now() to authenticated;
revoke all on function private.wq_ex_more(text, jsonb, jsonb), private.pa_cell(text, text), private.permit_cut_why(text, text, jsonb), private.pa_row_raw(text, integer, text), private.pa_when(text), private.pa_row_days(text), private.pa_dates_past(text), private.pa_covered(text, text[], text, jsonb, date), private.pa_row_read(text, text, text, text, jsonb) from public, anon, authenticated;

-- الربط في مسار الإصدار
do $do$ declare r record; d text; begin
  for r in select * from (values
    (0, $x$public.permit_read(text,jsonb,text)$x$, $x$ex boolean := false; pin boolean$x$, $x$ex boolean := false; exo boolean := false; pin boolean$x$),
    (1, $x$private.wq_cond_odd(text)$x$, $x$select nullif(btrim(regexp_replace(regexp_replace(' ' || regexp_replace(regexp_replace(x, '(^| )[0-9]{1,2} ?[-–.)]', ' ', 'g'),$x$, $x$select nullif(btrim(regexp_replace(regexp_replace(' ' || regexp_replace(regexp_replace(regexp_replace(x, '(الاتي|التالي|الاتيه|التاليه)[ :]*[0-9]{1,2} *$', '\1'), '(^|[ :])[0-9]{1,2} ?[-–.)]', ' ', 'g'),$x$),
    (2, $x$private.wq_cond_odd(text)$x$, $x$|اعتبارا من التاريخ المذكور( اعلاه)?|$x$, $x$|اعتبارا من التاريخ المذكور( اعلاه)?|(و)?(اعتبارا )?من تاريخ (ال)?موافقه|$x$),
    (3, $x$private.wq_cond_odd(text)$x$, $x$'\s(بشرط|شريطه|علي|ان|مع|$x$, $x$'\s(بشرط|شريطه|علي|ان|مع|ومع|$x$),
    (4, $x$private.permit_auto_issue(public.acts,public.watheqa_docs,public.watheqa_docs,date,date,text,uuid)$x$, $x$x := jsonb_build_object('rep', 'weekly') || jsonb_strip_nulls(jsonb_build_object('rep', prev->'rep', 'nth', prev->'nth'))$x$, $x$if prev is null and a->>'rep' in ('n1', 'n2', 'n3', 'n4', 'last') and jsonb_array_length(ds) = 1 then
    prev := jsonb_build_object('rep', a->>'rep', 'nth', case a->>'rep' when 'last' then -1 else right(a->>'rep', 1)::int end, 'time', (array['أول', 'ثاني', 'ثالث', 'رابع', 'آخر'])[case a->>'rep' when 'last' then 5 else right(a->>'rep', 1)::int end] || ' ' || (array['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'])[(ds->>0)::int + 1] || ' من كل شهر');
    d := greatest(p_start, t); while extract(dow from d)::int <> (ds->>0)::int or case a->>'rep' when 'last' then extract(month from d + 7) = extract(month from d) else ceil(extract(day from d) / 7.0) <> right(a->>'rep', 1)::int end loop d := d + 1; end loop; end if;
  x := jsonb_build_object('rep', 'weekly') || jsonb_strip_nulls(jsonb_build_object('rep', prev->'rep', 'nth', prev->'nth'))$x$),
    (5, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$msg text; n_cut int := 0;
begin$x$, $x$msg text; n_cut int := 0; raw text; wn jsonb; cov boolean; covno text; covrv boolean; covok boolean;
begin$x$),
    (6, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$    lbl_ := private.pa_row_label(dp, l.body, r.n);
$x$, $x$    continue when p_by is null and p_key is null and exists (select 1 from public.permit_auto x where x.letter_id = l.id and x.detail->>'row' = r.n::text and x.state in ('issued', 'skipped', 'dismissed'));   -- حُسم سابقًا
    lbl_ := private.pa_row_label(dp, l.body, r.n); raw := private.pa_row_raw(l.body, r.n, r.seg); wn := private.pa_when(raw); cov := false;
    -- صف بتاريخ محدد: التصريح لذلك اليوم وحده. وما مضى تاريخه لا تصريح له
    if m3 is null and coalesce(wn->>'only', wn->>'date')::date < coalesce(public.permit_wq_date(l.doc_date), rd) then why := coalesce(why, 'تاريخ الدرس في الجدول أقدم من الكتاب نفسه، راجعه'); wn := null; end if;
    if wn ? 'only' then if m3 is null and (wn->>'only')::date < t then why := 'انتهى موعده في ' || to_char((wn->>'only')::date, 'DD/MM/YYYY'); end if; wn := null; end if;
    if m3 is null and wn ? 'date' then s := (wn->>'date')::date; e := s; m3 := array['1']; if s < t then why := 'انتهى موعده في ' || to_char(s, 'DD/MM/YYYY'); end if;
    elsif r.n = 0 and private.pa_dates_past(l.body) < t then why := 'انتهى موعده في ' || to_char(private.pa_dates_past(l.body), 'DD/MM/YYYY'); end if;
$x$),
    (7, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$      if cnt = 1 then select * into a from public.acts where id = k; k := 'act:' || a.id;
$x$, $x$      -- نشاط ليوم واحد بتاريخ آخر ليس هذا الصف
      if cnt = 1 and wn is not null and exists (select 1 from public.acts x where x.id = k and x.data->>'start' = x.data->>'end' and x.data->>'end' is distinct from wn->>'date') then cnt := 0; end if;
      if cnt = 0 then select z.no, z.act, z.revoked, z.sure into covno, other, covrv, covok from private.pa_covered(dp, array_remove(array[l.no, w.no, ren] || array(select z2[1] from regexp_matches(coalesce(l.subj, ''), '(\d{4}-\d{4})', 'g') z2), null), r.seg, wn, e) z; cov := covno is not null; end if;
      if cnt = 0 and not cov then ra := private.pa_row_read(dp, l.no, l.actions, raw, wn); if ra ? 'act' then cnt := 1; k := ra->>'act'; ra := null; end if; end if;
      if cov and not covok then cov := false; k := 'row:' || r.n; why := coalesce(why, 'له تصريح قريب منه ' || covno || '، راجع المسجد واليوم قبل الإصدار');
      elsif cov then select * into a from public.acts where id = other; k := 'row:' || r.n; why := case when covrv then 'ألغى موظف تصريحه ' else 'له تصريح ساري: ' end || covno; st := 'skipped';
      elsif cnt = 1 then select * into a from public.acts where id = k; k := 'act:' || a.id;
$x$),
    (8, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$        else ra := private.pa_row_new(dp, l.actions, lbl_, r.seg);   -- درس جديد كامل البيانات في كتابنا الرسمي: يُسجَّل نشاطه منه
          if ra is null then why := coalesce(why, 'لا نشاط ولا طلب بوابة يطابق الصف ' || r.n || ' في كتابنا'); end if; end if;$x$, $x$        elsif ra ? 'why' then why := coalesce(why, ra->>'why'); ra := null; end if;   -- درس جديد كامل البيانات في كتابنا الرسمي: يُسجَّل نشاطه منه$x$),
    (9, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$        -- طلب بوابة مفتوح يطابق الصف
        select count(*) into cnt$x$, $x$        -- طلب بوابة مفتوح يطابق الصف، وإلا فالصف نفسه إن كملت خاناته (ra)
        select count(*) into cnt$x$),
    (10, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$        'start', greatest(s, t)::text, 'end', e::text, 'status', 'مجدول',$x$, $x$        'start', greatest(s, t)::text, 'end', e::text, 'status', 'مجدول', 'rep', ra->>'rep',$x$),
    (11, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$' على الطلب ط-' || rq.no, ''));
    end if;$x$, $x$' على الطلب ط-' || rq.no, '')); a.data := jsonb_strip_nulls(a.data);
    end if;$x$),
    (12, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$!~ 'درس' and m is null and m3 is null then why$x$, $x$!~ 'درس' and m is null and m3 is null and not coalesce((ra->>'clear')::boolean, false) then why$x$),
    (13, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$not in ('', 'weekly') and not exists (select 1 from public.permits q where q.act_id = a.id) then why$x$, $x$not in ('', 'weekly', 'n1', 'n2', 'n3', 'n4', 'last') and not exists (select 1 from public.permits q where q.act_id = a.id) then why$x$),
    (14, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$    det := det || jsonb_strip_nulls(jsonb_build_object('lbl',$x$, $x$    -- ما مضى موعده لا يحتاج تصريحًا ولا قرارًا
    if st is null and why ~ '^(مدة الموافقة انتهت|موعد المحاضرة مضى|انتهى موعده)' then st := 'skipped'; can := false; end if;
    det := det || jsonb_strip_nulls(jsonb_build_object('lbl',$x$),
    (15, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$        if hit = 0 then why := 'لم يَرِد هذا الموعد$x$, $x$        if hit = 0 and not coalesce(r.seg = any (rrows), false) then why := 'لم يَرِد هذا الموعد$x$),
    (16, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$      if mid is null then why := 'المسجد «'$x$, $x$      mid := coalesce(ra->>'mid', mid); if mid is null then why := 'المسجد «'$x$),
    (17, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$'gov', coalesce((select q.gov from public.mosques_n q where q.dept = dp and q.id = mid)$x$, $x$'gov', coalesce((select nullif(q.gov, '') from public.mosques_n q where q.dept = dp and q.id = mid)$x$),
    (18, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$    -- المحاضر لا يكون في مسجدين في وقت واحد:$x$, $x$    -- ألغى موظف تصريح هذا الكتاب: لا يعيده النظام، ويصدره المخوّل إن أراد
    if a.id is not null and st is null and p_by is null then
      select p2.no into other from public.permits p2 where p2.act_id = a.id and coalesce(p2.revoked, false) and (p2.data->'book'->>'no' in (l.no, w.no) or coalesce(p2.data->'book'->>'no', '') = '' and a.data->>'doc' in (l.no, w.no)) limit 1;
      if found then if why is null then can := true; end if; why := concat_ws('. ', why, 'ألغى موظف تصريحه ' || other); end if; end if;
    -- تكرار الصف (أسبوعي أو آخر جمعة من الشهر) غير تكرار النشاط
    if a.id is not null and not newact and why is null and wn is not null and not wn ? 'date' and coalesce(nullif(a.data->>'rep', ''), 'weekly') <> wn->>'rep' then why := 'تكرار الدرس في الكتاب غير تكراره في النشاط'; end if;
    -- اسم المسجد يتكرر في مناطق: نشاط في منطقة ليست في الصف، أو اسمه جزء من اسم مسجد آخر في الصف، ليس هو
    if a.id is not null and not newact and why is null and exists (select 1 from public.mosques_n q, public.mosques_n b where q.dept = dp and q.id = a.data->>'mosque' and b.dept = dp and b.id <> q.id and coalesce(b.area, '') <> ''
        and strpos(r.seg, private.pa_cmp(regexp_replace(b.name, '^(مسجد|جامع)\s+', '')) || private.pa_cmp(b.area)) > 0 and strpos(r.seg, private.pa_cmp(regexp_replace(q.name, '^(مسجد|جامع)\s+', '')) || private.pa_cmp(q.area)) = 0
        and strpos(private.pa_cmp(b.name), private.pa_cmp(regexp_replace(q.name, '^(مسجد|جامع)\s+', ''))) > 0 and not private.mosque_same(dp, q.id, b.id)) then why := 'المسجد في الكتاب غير مسجد النشاط المسجل، راجعه'; end if;
    -- المحاضر لا يكون في مسجدين في وقت واحد:$x$),
    (19, $x$public.permit_auto_run()$x$, $x$where w.dir = 'in' and w.parent is not null and (w.kind$x$, $x$where w.dir = 'in' and w.parent is not null and (coalesce(current_setting('app.pauto_dept', true), '') in ('', w.dept)) and (w.kind$x$),
    (20, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$where x.dept = dp and x.data->>'doc' in (l.no, ren) and coalesce(x.data->>'status', '') not in ('ملغى', 'مكتمل') and$x$, $x$where x.dept = dp and x.data->>'doc' in (l.no, ren) and coalesce(x.data->>'status', '') not in ('ملغى', 'مكتمل') and not (wn is not null and x.data->>'start' = x.data->>'end' and x.data->>'end' is distinct from wn->>'date') and$x$),
    (21, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$if a.id is not null and why is null and coalesce(a.data->>'rep', 'weekly') in ('', 'weekly') then$x$, $x$if a.id is not null and why is null then   -- والشهري أيضًا$x$),
    (22, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$a.data->>'mosque') and p2.until >= e - 30 into other, same_$x$, $x$a.data->>'mosque') and p2.until >= e - 30 and coalesce(nullif(x.data->>'rep', ''), 'weekly') = coalesce(nullif(a.data->>'rep', ''), 'weekly') into other, same_$x$),
    (23, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$private.pa_cmp(x.data->>'time') = private.pa_cmp(a.data->>'time') and coalesce(x.data->>'rep', 'weekly') in ('', 'weekly') order by 2 desc nulls last limit 1;$x$, $x$private.pa_cmp(x.data->>'time') = private.pa_cmp(a.data->>'time') and (coalesce(nullif(x.data->>'rep', ''), 'weekly') = coalesce(nullif(a.data->>'rep', ''), 'weekly') or 'weekly' in (coalesce(nullif(x.data->>'rep', ''), 'weekly'), coalesce(nullif(a.data->>'rep', ''), 'weekly'))) order by 2 desc nulls last limit 1;$x$),
    (24, $x$public.permit_read(text,jsonb,text)$x$, $x$    if dk <> 'retime' or c.k <> 'ok' then tg := private.wq_target(c.t, p_rows); end if;
$x$, $x$    if dk <> 'retime' or c.k <> 'ok' then tg := private.wq_target(c.t, p_rows); end if;
    /* «ما عدا مسجد محمد جاسم السداح» وصفنا «العباس (السداح)»: لقب المسجد المستثنى ورد في خانة المسجد لصف واحد، فهو المستثنى وحده والباقي موافق عليه (v750).
       ولا يُحسم إن ذُكر مسجدان، أو يوم أو صلاة ليسا في الصف */
    if c.k in ('no', 'ex') and not exists (select 1 from jsonb_each_text(coalesce(tg->'hits', '{}')) z where z.value = '2') and (select count(*) from regexp_matches(c.t, '(^|[^ء-ي])(ال|لل|ب|و)?مسجد', 'g')) = 1 then
      nmw := regexp_split_to_array(btrim(coalesce((regexp_match(private.wq_sp(c.t), ' (?:ال|لل|ب)?مسجد ((?:(?!للشيخ|الشيخ|بعد |يوم |في |فانه|بمنطقه|الذي|نظرا|بسبب|لوجود|وذلك|لتعارض|حيث)[ء-ي]+ ){1,5})'))[1], '')), ' '); n := nmw[cardinality(nmw)];
      if length(n) > 3 and not exists (select 1 from unnest(nmw[2:]) z where z ~ '^و[ء-ي]{3}') and n !~ '^(محمد|احمد|محمود|خالد|عبدالله|عبدالرحمن|عبدالعزيز|الرحمن|العزيز|ابراهيم|سالم|سليمان|يوسف|جاسم|ناصر|الكبير|الجديد|الله)$' then
        -- صف واحد فيه اللقب ومنطقته معروفة، ولا كلمة من الاسم في خانة مسجد لصف آخر
        select array_agg(e->>'n') into nmw from jsonb_array_elements(p_rows) e where exists (select 1 from unnest(nmw) z where length(z) > 2 and strpos(coalesce(e->>'cell', e->>'seg', ''), z) > 0);
        if cardinality(nmw) = 1 and not exists (select 1 from jsonb_array_elements(p_rows) e where e->>'n' = nmw[1] and strpos(e->>'cell', n) > 0 and e->>'cell' !~ '؟') then nmw := null; end if;
        if cardinality(nmw) = 1 and not exists (select 1 from jsonb_array_elements(p_rows) e where e->>'n' = nmw[1] and (not private.pa_days(e->>'seg') @> private.pa_days(private.pa_cmp(replace(c.t, 'صلاه الجمعه', ''))) or exists (select 1 from regexp_matches(c.t, 'صلاه (الفجر|الظهر|العصر|المغرب|العشاء|الجمعه)', 'g') g where strpos(e->>'seg', 'صلاه' || g[1]) = 0))) then
          tg := jsonb_build_object('hits', jsonb_build_object(nmw[1], 2)); end if; end if; end if;
    if c.k in ('no', 'ex') and tg->'hits' is not null and tg->'hits' <> '{}' then tg := jsonb_set(tg, '{hits}', private.wq_ex_more(c.t, p_rows, tg->'hits')); end if;
$x$),
    (25, $x$private.pa_row_info(text,text[],integer,text)$x$, $x$jsonb_build_object('n', p_n, 'seg', p_seg,$x$, $x$jsonb_build_object('n', p_n, 'seg', p_seg, 'cell', private.pa_cell(p_dept, p_seg),$x$),
    (26, $x$public.permit_excluded_guard()$x$, $x$declare a public.permit_auto; dup text;
begin
$x$, $x$declare a public.permit_auto; dup text;
begin
  -- المستثنى في رد الجهة لا يصدر له تصريح من أي زر، ولو لم يكن له نشاط أو كُتب رقم الرد بدل كتابنا (طلب يوسف 27/12/2026)
  if tg_op = 'INSERT' and not coalesce(new.revoked, false) then dup := private.permit_cut_why(new.dept, coalesce(nullif(btrim(new.data->'book'->>'no'), ''), (select x.data->>'doc' from public.acts x where x.id = new.act_id)), new.data); if dup is not null then raise exception 'لا يصدر تصريح لدرس استثنته الجهة. %', dup using errcode = '22023'; end if; end if;
$x$),
    (27, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$and public.permit_read(w2.body, rj, null)->'rows'->(r.n::text)->>'d' in ('no', 'time', 'retime') limit 1;$x$, $x$and exists (select 1 from (select public.permit_read(w2.body, rj, null) v) z where z.v->'rows'->(r.n::text)->>'d' in ('no', 'time', 'retime') or (z.v->>'partial')::boolean and z.v->'rows'->(r.n::text)->>'d' = 'unclear') limit 1;$x$),
    (28, $x$public.permit_read(text,jsonb,text)$x$, $x$    if c.k = 'text' then continue; end if;
$x$, $x$    -- قائمة الاستثناء قد تنقسم بنقطة أو سطر أو ترقيم: ما يليها ويبدأ برقم أو بمسجد أو درس، أو يذكر مسجد صف عندنا، بقية الاستثناء
    if c.k = 'text' and exo and (c.t ~ '^(?:و)?(?:(?:ال|لل|ب|في )?(?:مسجد|جامع|درس|دروس)|[0-9]{1,2} ?[-–.)])' or exists (select 1 from jsonb_array_elements(p_rows) e, lateral (select replace(coalesce(e->>'cell', private.pa_cmp(e->>'mosque'), ''), '؟', '') z) q where length(q.z) > 3 and strpos(private.pa_cmp(c.t), q.z) > 0)) then c.k := 'ex'; end if;
    exo := c.k in ('no', 'ex') or exo and c.k = 'text';
    if c.k = 'text' then continue; end if;
$x$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v750a: % ليست كما هو متوقع (%)', r.f, r.i; end if;
    execute replace(d, r.a, r.b);
  end loop; end $do$;
