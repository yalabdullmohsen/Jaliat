-- v750a: التصاريح التلقائية تتعرف على التصريح القائم، وتقرأ صف الكتاب كاملًا، وتقول سببًا واحدًا واضحًا، ومعها زر المزامنة
create or replace function private.pa_row_raw(p_body text, p_n integer) returns text language plpgsql immutable set search_path to 'pg_catalog', 'public' as $f$
declare t text := regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'); r text;
begin
  t := regexp_replace(t, '^.*?اليوم(?:والتاريخ| والتاريخ)? ?(?:الوقت|التوقيت)', ''); t := regexp_replace(t, '(وتفضلوا|علم[اً]+ ب|المرفقات).*$', '');
  t := regexp_replace(t, '([0-9]) ?(صباح[اًا]|مساء|ظهر[اًا])', '\1:\2', 'g');   -- «من 8 إلى 11 صباحاً»: ساعة لا رقم صف
  r := (regexp_match(t, '(?:^|[^0-9/:ق])' || p_n || ' ?(?=[ء-ي])(.*)$'))[1];
  r := regexp_replace(r, '(^|[^0-9/:ق])' || (p_n + 1) || ' ?[ء-ي].*$', '\1'); r := regexp_replace(r, '([0-9]):(صباح|مساء|ظهر)', '\1 \2', 'g');
  return btrim(r);
end $f$;

-- أيام الصف، ومنها «آخر جمعة من كل شهر» بلا أل التعريف
create or replace function private.pa_row_days(p_seg text) returns int[] language sql immutable set search_path to 'pg_catalog', 'public' as $f$
  select case when private.pa_days(p_seg) <> '{}' then private.pa_days(p_seg) else array(select g from generate_series(0, 6) g where strpos(replace(p_seg, 'صلاهالجمعه', ''), (array['احد','اثنين','ثلاثاء','اربعاء','خميس','جمعه','سبت'])[g + 1]) > 0) end $f$;

-- تواريخ صريحة في نص: يوم/شهر/سنة أو سنة/شهر/يوم
create or replace function private.pa_dates(p_t text) returns date[] language plpgsql immutable set search_path to 'pg_catalog' as $f$
declare t text := translate(coalesce(p_t, ''), '٠١٢٣٤٥٦٧٨٩', '0123456789'); m text[]; o date[] := '{}'; i int; mn constant text[] := array['يناير','فبراير','مارس','[أا]بريل','مايو','يونيو','يوليو','[أا]غسطس','سبتمبر','[أا]كتوبر','نوفمبر','ديسمبر'];
begin
  for i in 1..12 loop t := regexp_replace(t, '([0-3]?[0-9]) ?' || mn[i] || ' ?(20[0-9]{2})', '\1/' || i || '/\2', 'g'); end loop;
  for m in select z from regexp_matches(t, '(?<![0-9/])([0-3]?[0-9])/([01]?[0-9])/(20[0-9]{2})', 'g') z loop begin o := o || make_date(m[3]::int, m[2]::int, m[1]::int); exception when others then null; end; end loop;
  for m in select z from regexp_matches(t, '(?<![0-9/])(20[0-9]{2})/([01]?[0-9])/([0-3]?[0-9])', 'g') z loop begin o := o || make_date(m[1]::int, m[2]::int, m[3]::int); exception when others then null; end; end loop;
  return array(select distinct x from unnest(o) x order by x);
end $f$;

/* صف له تصريح صدر يدويًا أو باسم مكتوب بطريقة أخرى: المحاضر نفسه، واليوم والوقت نفسهما، وأكثر اسم المسجد، من الكتاب نفسه أو بعد رده.
   p_nos أولها رقم كتابنا ثم رقم رده. تصريح الموافقة السابقة لا يغطي تجديدها ما لم يبلغ نهايتها. والملغى من الكتاب نفسه ألغاه موظف فلا يصدر ثانية آليًا */
create or replace function private.pa_covered(p_dept text, p_nos text[], p_seg text, p_days int[], p_end date) returns table(no text, act text, revoked boolean) language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  with c as (select p.no, p.act_id, p.until, p.data, coalesce(p.revoked, false) rv, private.pa_cmp(p.data->>'time') tm, coalesce(x.data->>'doc', '') = any (p_nos[1:2]) or coalesce(p.data->'book'->>'no', '') = any (p_nos[1:2]) mine from public.permits p join public.acts x on x.id = p.act_id
      where p.dept = p_dept and p.until >= (now() at time zone 'Asia/Kuwait')::date)
  select c.no, c.act_id, c.rv from c
   where (c.mine or not c.rv and c.until >= p_end - 30)
     and private.pa_int_days(c.data) && p_days
     and exists (select 1 from regexp_split_to_table(c.data->>'sheikh', '\s*[/،]\s*|\s+و\s+|\s+-\s+') z where length(private.pa_cmp(z)) > 6 and strpos(p_seg, private.pa_cmp(z)) > 0)
     and (select count(*) filter (where strpos(p_seg, w) > 0) * 2 >= count(*) and bool_or(strpos(p_seg, w) > 0) from (select private.pa_cmp(z) w from regexp_split_to_table(regexp_replace(split_part(c.data->>'mosque', '،', 1), '^(مسجد|جامع)\s+|\(.*$', '', 'g'), '\s+') z) y where length(w) > 2)
     and (p_seg ~ 'بعدصلاه') = (c.tm ~ 'بعدصلاه') and (c.tm !~ 'بعدصلاه' or strpos(p_seg, substring(c.tm from 'بعدصلاه.*$')) > 0)
   order by c.rv, c.mine desc, c.until desc limit 1 $f$;

/* قراءة صف كامل من جدول كتابنا لتسجيل نشاطه: كل خانة من مصدر مؤكد (المسجد من السجل، والجالية من منسقها أو من سجل المحاضر)،
   وما لم يُقرأ بثقة يعود why بسبب واحد واضح. لا يُخمَّن شيء */
create or replace function private.pa_row_read(p_dept text, p_no text, p_actions text, p_raw text, p_seg text) returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
declare raw text := btrim(coalesce(p_raw, '')); at_ int; lc text; rest text; rs text; m text[]; rep text := 'weekly'; ds int[]; tm text; ty text; ids text[]; q public.mosques_n; cm text; k int; x record; tc text; dn constant text[] := array['احد','اثنين','ثلاثاء','اربعاء','خميس','جمعه','سبت'];
begin
  if raw = '' then return '{"why":"صف الكتاب غير مقروء"}'; end if;
  at_ := regexp_instr(raw, '(درس|دروس|محاضر|دورة|حلقة|مسجد|جامع)'); if at_ < 6 then return '{"why":"اسم المحاضر غير واضح في الجدول"}'; end if;
  lc := btrim(regexp_replace(regexp_replace(left(raw, at_ - 1), ' و(الشيخ|الدكتور) ', ' / ', 'g'), '(^|/ ?|، ?)(بمشاركة )?(فضيلة )?(الشيخ|الدكتور|الأستاذ|الأخت الفاضلة|الأخ)( /)? ?', '\1', 'g'), ' /،'); rest := substr(raw, at_); rs := private.pa_cmp(rest);
  if length(lc) > 90 or exists (select 1 from regexp_split_to_table(lc, ' ?[/،] ?') z where z !~ '^[ء-يً-ْ]+( [ء-يً-ْ]+)+$') then return '{"why":"اسم المحاضر غير واضح في الجدول"}'; end if;
  lc := regexp_replace(lc, ' ?[/،] ?', ' / ', 'g');
  -- المسجد من السجل: أطول اسم يرد في الصف، ومنطقته أو محافظته فيه
  select array_agg(c.id) into ids from (select a.id, private.pa_cmp(regexp_replace(a.name, '^(مسجد|جامع)\s+', '')) n, a.area, a.gov from public.mosques_n a where a.dept = p_dept and a.in_ref) c
    where length(c.n) > 3 and strpos(rs, c.n) > 0 and (strpos(rs, private.pa_cmp(c.area)) > 0 and coalesce(c.area, '') <> '' or strpos(rs, private.pa_cmp(c.gov)) > 0 and coalesce(c.gov, '') <> '')
      and not exists (select 1 from public.mosques_n b where b.dept = p_dept and b.in_ref and b.id <> c.id and strpos(rs, private.pa_cmp(regexp_replace(b.name, '^(مسجد|جامع)\s+', ''))) > 0 and strpos(private.pa_cmp(b.name), c.n) > 0 and length(private.pa_cmp(b.name)) > length(c.n));
  if cardinality(ids) > 1 then select array_agg(a.id) into ids from public.mosques_n a where a.dept = p_dept and a.id = any (ids) and coalesce(a.area, '') <> '' and strpos(rs, private.pa_cmp(a.area)) > 0; end if;
  if coalesce(cardinality(ids), 0) <> 1 then return jsonb_build_object('why', 'المسجد في الكتاب لا يطابق اسمًا واحدًا في سجل المساجد'); end if;
  select * into q from public.mosques_n a where a.dept = p_dept and a.id = ids[1]; q.gov := coalesce(nullif(q.gov, ''), (regexp_match(rest, '(العاصمة|حولي|الفروانية|الأحمدي|الجهراء|مبارك الكبير)'))[1]);
  if q.gov is null then return jsonb_build_object('why', 'محافظة مسجد ' || q.name || ' غير مسجلة'); end if;
  rs := replace(rs, private.pa_cmp(regexp_replace(q.name, '^(مسجد|جامع)\s+', '')), '|');
  -- الموعد: أسبوعي، أو «آخر جمعة من كل شهر»
  m := regexp_match(public.wqx_norm(rest), '(اول|ثاني|ثالث|رابع|اخر) (?:يوم )?(?:ال)?(احد|اثنين|ثلاثاء|اربعاء|خميس|جمعه|سبت) من كل شهر');
  if m is not null then rep := case m[1] when 'اول' then 'n1' when 'ثاني' then 'n2' when 'ثالث' then 'n3' when 'رابع' then 'n4' else 'last' end; ds := array[array_position(dn, m[2]) - 1];
  elsif public.wqx_norm(rest) ~ 'شهري|كل شهر|اسبوعين' then return '{"why":"تكرار الموعد غير محدد في الجدول"}'; else ds := private.pa_days(rs); end if;
  if coalesce(cardinality(ds), 0) = 0 then return '{"why":"يوم الدرس غير مذكور في الجدول"}'; end if;
  if (select count(*) from regexp_matches(rest, 'صلاة', 'g')) = 1 then tm := (regexp_match(rest, 'بعد صلاة (?:الفجر|الظهر|العصر|المغرب|العشاء|الجمعة)'))[1]; end if;
  if tm is null and rest !~ 'صلاة' then
    m := regexp_match(rest, 'من (?:الساعة )?(\d{1,2})(?::(\d{2}))? ?(ص|م|صباح|مساء|ظهر)?[ء-يً-ْ]* ?(?:إلى|الى|حتى) ?(?:الساعة )?(\d{1,2})(?::(\d{2}))? ?(ص|م|صباح|مساء|ظهر)');
    if m is not null and m[1]::int between 1 and 12 and m[4]::int between 1 and 12 then tm := 'من ' || m[1]::int || ':' || coalesce(m[2], '00') || ' ' || case when coalesce(m[3], m[6]) ~ '^ص' then 'ص' else 'م' end || ' إلى ' || m[4]::int || ':' || coalesce(m[5], '00') || ' ' || case when m[6] ~ '^ص' then 'ص' else 'م' end; end if; end if;
  if tm is null then return '{"why":"وقت الدرس غير واضح في الجدول"}'; end if;
  ty := case when rest ~ '^محاضر' then 'محاضرة' when rest ~ '^دورة' then 'دورة علمية' else 'درس ديني' end; tc := private.pa_cmp(tm);
  -- النشاط القائم في المسجد واليوم والوقت: للمحاضر نفسه يُستعمل، ولغيره تعارض
  for x in select a.id, a.data->>'n' n, a.data->>'lect' l, exists (select 1 from regexp_split_to_table(lc, ' / ') z, regexp_split_to_table(a.data->>'lect', '\s*[/،]\s*') y where private.pa_cmp(z) = private.pa_cmp(y) or least(length(private.pa_cmp(z)), length(private.pa_cmp(y))) > 9 and (strpos(private.pa_cmp(z), private.pa_cmp(y)) = 1 or strpos(private.pa_cmp(y), private.pa_cmp(z)) = 1)) me
      from public.acts a where a.dept = p_dept and a.data->>'mosque' = q.id and a.data->>'status' = 'مجدول' and private.pa_int_days(a.data) && ds and coalesce(nullif(a.data->>'rep', ''), 'weekly') = rep and private.pa_cmp(regexp_replace(a.data->>'time', '^(كل|يومي)[^،]*،\s*', '')) = tc order by 4 desc loop
    if x.me then return jsonb_build_object('act', x.id); end if;
    return jsonb_build_object('why', 'تعارض: النشاط ' || x.n || ' (' || x.l || ') في المسجد واليوم والوقت نفسها'); end loop;
  -- الجالية: هاتف منسقها في تأشيرة الكتاب، ثم سجل المحاضر، ثم بقية دروس الكتاب
  select count(distinct c->>'comm'), min(c->>'comm') into k, cm from public.refs r, jsonb_array_elements(r.data->'list') c where r.id = private.ref_id(p_dept, 'coords') and coalesce(c->>'status', '') <> 'سابق' and coalesce(c->>'comm', '') <> ''
    and right(regexp_replace(coalesce(c->>'phone', ''), '\D', '', 'g'), 8) in (select z[1] from regexp_matches(coalesce(p_actions, ''), '(?<![0-9])([4569][0-9]{7})(?![0-9])', 'g') z);
  if k <> 1 then select count(distinct z.c), min(z.c) into k, cm from (select a.data->>'comm' c from public.acts a, regexp_split_to_table(a.data->>'lect', '\s*[/،]\s*') y where a.dept = p_dept and coalesce(a.data->>'status', '') <> 'ملغى' and private.pa_cmp(y) in (select private.pa_cmp(u) from regexp_split_to_table(lc, ' / ') u)) z where coalesce(z.c, '') <> ''; end if;
  if k <> 1 then select count(distinct a.data->>'comm'), min(a.data->>'comm') into k, cm from public.acts a where a.dept = p_dept and a.data->>'doc' = p_no and coalesce(a.data->>'comm', '') <> ''; end if;
  if k <> 1 then return jsonb_build_object('why', 'جالية المحاضر ' || lc || ' غير محددة'); end if;
  return jsonb_strip_nulls(jsonb_build_object('lect', lc, 'mosRaw', q.name, 'area', q.area, 'gov', q.gov, 'mid', q.id, 'days', to_jsonb(ds), 'time', tm, 'type', ty, 'title', '', 'comm', cm, 'rep', nullif(rep, 'weekly'), 'clear', true));
end $f$;

/* زر «مزامنة» في صفحة التصاريح: يراجع الموافقات الواصلة والمعلّقة الآن دون انتظار الدقائق العشر، ويعيد ما صدر وما بقي */
create or replace function public.permit_sync_now() returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare t0 timestamptz := clock_timestamp(); dp text := public.cur_dept_strict(); r jsonb;
begin
  if not coalesce(public.my_can_permit(), false) then raise exception 'مزامنة التصاريح للمخوّل بالتصاريح' using errcode = '42501'; end if;
  -- أقدم أربعة كتب معلّقة في كل ضغطة حتى لا يطول الطلب، والباقي تراجعه الدورة كل عشر دقائق
  update public.permit_auto set updated_at = now() - interval '11 minutes' where dept = dp and state in ('waiting', 'review') and updated_at > now() - interval '11 minutes'
    and letter_id in (select z.letter_id from public.permit_auto z where z.dept = dp and z.state in ('waiting', 'review') group by z.letter_id order by min(z.updated_at) limit 4);
  r := public.permit_auto_run();
  return jsonb_build_object('off', coalesce((r->>'off')::boolean, false), 'busy', coalesce((r->>'busy')::boolean, false), 'issued', (select count(*) from public.permit_auto where dept = dp and state = 'issued' and updated_at >= t0 - interval '1 second'),
    'left', (select count(*) from public.permit_auto where dept = dp and state in ('review', 'waiting')), 'synced', (select max(synced_at) from public.watheqa_docs where dept = dp));
end $f$;
revoke all on function public.permit_sync_now() from public, anon; grant execute on function public.permit_sync_now() to authenticated;
revoke all on function private.pa_row_raw(text, integer), private.pa_dates(text), private.pa_row_days(text), private.pa_covered(text, text[], text, int[], date), private.pa_row_read(text, text, text, text, text) from public, anon, authenticated;

-- الربط في مسار الإصدار
do $do$ declare r record; d text; begin
  for r in select * from (values
    (0, $x$private.wq_cond_odd(text)$x$, $x$select nullif(btrim(regexp_replace(regexp_replace(' ' || regexp_replace(regexp_replace(x, '(^| )[0-9]{1,2} ?[-–.)]', ' ', 'g'),$x$, $x$select nullif(btrim(regexp_replace(regexp_replace(' ' || regexp_replace(regexp_replace(regexp_replace(x, '(الاتي|التالي|الاتيه|التاليه)[ :]*[0-9]{1,2} *$', '\1'), '(^|[ :])[0-9]{1,2} ?[-–.)]', ' ', 'g'),$x$),
    (1, $x$private.wq_cond_odd(text)$x$, $x$|اعتبارا من التاريخ المذكور( اعلاه)?|$x$, $x$|اعتبارا من التاريخ المذكور( اعلاه)?|(و)?(اعتبارا )?من تاريخ (ال)?موافقه|$x$),
    (2, $x$private.wq_cond_odd(text)$x$, $x$'\s(بشرط|شريطه|علي|ان|مع|$x$, $x$'\s(بشرط|شريطه|علي|ان|مع|ومع|$x$),
    (3, $x$public.permit_read(text,jsonb,text)$x$, $x$    if dk <> 'retime' or c.k <> 'ok' then tg := private.wq_target(c.t, p_rows); end if;
$x$, $x$    if dk <> 'retime' or c.k <> 'ok' then tg := private.wq_target(c.t, p_rows); end if;
    -- «ما عدا مسجد محمد جاسم السداح» وصفنا «العباس (السداح)»: كلمة من اسم المستثنى لا ترد إلا في صف واحد تحدده. ومتى ذُكر يوم أو وقت بقي للقراءة
    if c.k in ('no', 'ex') and c.t !~ '(يوم |ايام |بعد صلاه|صلاه (الفجر|الظهر|العصر|المغرب|العشاء))' and not exists (select 1 from jsonb_each_text(coalesce(tg->'hits', '{}')) z where z.value = '2') then
      select array_agg(distinct y.rn) into nmw from (select w, min(e->>'n') rn from regexp_split_to_table(btrim(coalesce((regexp_match(private.wq_sp(c.t), ' (?:ال|لل)?مسجد ((?:(?!للشيخ|الشيخ|بعد |يوم |في |فانه|بمنطقه|الذي|نظرا|بسبب|لوجود)[ء-ي]+ ){1,5})'))[1], '')), ' ') w, jsonb_array_elements(p_rows) e where length(w) > 3 and w !~ '^(محمد|احمد|محمود|خالد|عبدالله|عبدالرحمن|عبدالعزيز|الرحمن|العزيز|ابراهيم|سالم|سليمان|يوسف|جاسم|ناصر|الشيخ|الكبير|الجديد)$' and strpos(e->>'seg', w) > 0 group by w having count(*) = 1) y;
      if cardinality(nmw) = 1 then tg := jsonb_build_object('hits', jsonb_build_object(nmw[1], 2)); end if; end if;
$x$),
    (4, $x$private.permit_auto_issue(public.acts,public.watheqa_docs,public.watheqa_docs,date,date,text,uuid)$x$, $x$x := jsonb_build_object('rep', 'weekly') || jsonb_strip_nulls(jsonb_build_object('rep', prev->'rep', 'nth', prev->'nth'))$x$, $x$if prev is null and a->>'rep' in ('n1', 'n2', 'n3', 'n4', 'last') and jsonb_array_length(ds) = 1 then
    prev := jsonb_build_object('rep', a->>'rep', 'nth', case a->>'rep' when 'last' then -1 else right(a->>'rep', 1)::int end, 'time', (array['أول', 'ثاني', 'ثالث', 'رابع', 'آخر'])[case a->>'rep' when 'last' then 5 else right(a->>'rep', 1)::int end] || ' ' || (array['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'])[(ds->>0)::int + 1] || ' من كل شهر');
    d := greatest(p_start, t); while extract(dow from d)::int <> (ds->>0)::int or case a->>'rep' when 'last' then extract(month from d + 7) = extract(month from d) else ceil(extract(day from d) / 7.0) <> right(a->>'rep', 1)::int end loop d := d + 1; end loop; end if;
  x := jsonb_build_object('rep', 'weekly') || jsonb_strip_nulls(jsonb_build_object('rep', prev->'rep', 'nth', prev->'nth'))$x$),
    (5, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$msg text; n_cut int := 0;
begin$x$, $x$msg text; n_cut int := 0; raw text; dts date[]; cov boolean; covno text; covrv boolean;
begin$x$),
    (6, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$    lbl_ := private.pa_row_label(dp, l.body, r.n);
$x$, $x$    lbl_ := private.pa_row_label(dp, l.body, r.n); raw := private.pa_row_raw(l.body, r.n); cov := false;
    -- صف بتاريخ محدد: التصريح لذلك اليوم وحده. وجدول بتواريخ كلها مضت لا تصريح له
    dts := private.pa_dates(case when r.n > 0 then raw else l.body || ' ' || w.body end);
    if m3 is null and coalesce(m, m2) is null and cardinality(dts) > 0 and (r.n > 0 or l.body !~ 'شهر') then
      if dts[cardinality(dts)] < t then why := coalesce(why, 'انتهى موعده في ' || to_char(dts[cardinality(dts)], 'DD/MM/YYYY'));
      elsif cardinality(dts) = 1 and r.n > 0 then s := dts[1]; e := dts[1]; m3 := array['1'];
      else why := coalesce(why, 'مواعيده تواريخ محددة، يصدر لكل تاريخ تصريحه'); end if; end if;
$x$),
    (7, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$      if cnt = 1 then select * into a from public.acts where id = k; k := 'act:' || a.id;
$x$, $x$      if cnt = 0 then select z.no, z.act, z.revoked into covno, other, covrv from private.pa_covered(dp, array_remove(array[l.no, w.no, ren] || array(select z2[1] from regexp_matches(coalesce(l.subj, ''), '(\d{4}-\d{4})', 'g') z2), null), r.seg, private.pa_row_days(r.seg), e) z; cov := covno is not null; end if;
      if cnt = 0 and not cov then ra := private.pa_row_read(dp, l.no, l.actions, raw, r.seg); if ra ? 'act' then cnt := 1; k := ra->>'act'; ra := null; end if; end if;
      if cov then select * into a from public.acts where id = other; k := 'row:' || r.n; why := case when covrv then 'ألغى موظف تصريحه ' else 'له تصريح ساري: ' end || covno; st := 'skipped';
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
    (17, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$'gov', coalesce((select q.gov from public.mosques_n q where q.dept = dp and q.id = mid)$x$, $x$'gov', coalesce((select nullif(q.gov, '') from public.mosques_n q where q.dept = dp and q.id = mid)$x$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v750a: % ليست كما هو متوقع (%)', r.f, r.i; end if;
    execute replace(d, r.a, r.b);
  end loop; end $do$;
