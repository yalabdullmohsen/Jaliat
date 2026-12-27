-- تراجع v750a: يعيد الدوال إلى نصها السابق حرفيًا. لا يمس تصريحًا ولا نشاطًا.
do $do$ declare r record; d text; begin
  for r in select * from (values
    (0, $x$public.permit_read(text,jsonb,text)$x$, $x$    -- قائمة الاستثناء قد تنقسم بنقطة أو سطر أو ترقيم: ما يليها ويبدأ برقم أو بمسجد أو درس، أو يذكر مسجد صف عندنا، بقية الاستثناء
    if c.k = 'text' and exo and (c.t ~ '^(?:و)?(?:(?:ال|لل|ب|في )?(?:مسجد|جامع|درس|دروس)|[0-9]{1,2} ?[-–.)])' or exists (select 1 from jsonb_array_elements(p_rows) e, lateral (select replace(coalesce(e->>'cell', private.pa_cmp(e->>'mosque'), ''), '؟', '') z) q where length(q.z) > 3 and strpos(private.pa_cmp(c.t), q.z) > 0)) then c.k := 'ex'; end if;
    exo := c.k in ('no', 'ex') or exo and c.k = 'text';
    if c.k = 'text' then continue; end if;
$x$, $x$    if c.k = 'text' then continue; end if;
$x$),
    (1, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$and exists (select 1 from (select public.permit_read(w2.body, rj, null) v) z where z.v->'rows'->(r.n::text)->>'d' in ('no', 'time', 'retime') or (z.v->>'partial')::boolean and z.v->'rows'->(r.n::text)->>'d' = 'unclear') limit 1;$x$, $x$and public.permit_read(w2.body, rj, null)->'rows'->(r.n::text)->>'d' in ('no', 'time', 'retime') limit 1;$x$),
    (2, $x$public.permit_excluded_guard()$x$, $x$declare a public.permit_auto; dup text;
begin
  -- المستثنى في رد الجهة لا يصدر له تصريح من أي زر، ولو لم يكن له نشاط أو كُتب رقم الرد بدل كتابنا (طلب يوسف 27/12/2026)
  if tg_op = 'INSERT' and not coalesce(new.revoked, false) then dup := private.permit_cut_why(new.dept, coalesce(nullif(btrim(new.data->'book'->>'no'), ''), (select x.data->>'doc' from public.acts x where x.id = new.act_id)), new.data); if dup is not null then raise exception 'لا يصدر تصريح لدرس استثنته الجهة. %', dup using errcode = '22023'; end if; end if;
$x$, $x$declare a public.permit_auto; dup text;
begin
$x$),
    (3, $x$private.pa_row_info(text,text[],integer,text)$x$, $x$jsonb_build_object('n', p_n, 'seg', p_seg, 'cell', private.pa_cell(p_dept, p_seg),$x$, $x$jsonb_build_object('n', p_n, 'seg', p_seg,$x$),
    (4, $x$public.permit_read(text,jsonb,text)$x$, $x$    if dk <> 'retime' or c.k <> 'ok' then tg := private.wq_target(c.t, p_rows); end if;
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
$x$, $x$    if dk <> 'retime' or c.k <> 'ok' then tg := private.wq_target(c.t, p_rows); end if;
$x$),
    (5, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$private.pa_cmp(x.data->>'time') = private.pa_cmp(a.data->>'time') and (coalesce(nullif(x.data->>'rep', ''), 'weekly') = coalesce(nullif(a.data->>'rep', ''), 'weekly') or 'weekly' in (coalesce(nullif(x.data->>'rep', ''), 'weekly'), coalesce(nullif(a.data->>'rep', ''), 'weekly'))) order by 2 desc nulls last limit 1;$x$, $x$private.pa_cmp(x.data->>'time') = private.pa_cmp(a.data->>'time') and coalesce(x.data->>'rep', 'weekly') in ('', 'weekly') order by 2 desc nulls last limit 1;$x$),
    (6, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$a.data->>'mosque') and p2.until >= e - 30 and coalesce(nullif(x.data->>'rep', ''), 'weekly') = coalesce(nullif(a.data->>'rep', ''), 'weekly') into other, same_$x$, $x$a.data->>'mosque') and p2.until >= e - 30 into other, same_$x$),
    (7, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$if a.id is not null and why is null then   -- والشهري أيضًا$x$, $x$if a.id is not null and why is null and coalesce(a.data->>'rep', 'weekly') in ('', 'weekly') then$x$),
    (8, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$where x.dept = dp and x.data->>'doc' in (l.no, ren) and coalesce(x.data->>'status', '') not in ('ملغى', 'مكتمل') and not (wn is not null and x.data->>'start' = x.data->>'end' and x.data->>'end' is distinct from wn->>'date') and$x$, $x$where x.dept = dp and x.data->>'doc' in (l.no, ren) and coalesce(x.data->>'status', '') not in ('ملغى', 'مكتمل') and$x$),
    (9, $x$public.permit_auto_run()$x$, $x$where w.dir = 'in' and w.parent is not null and (coalesce(current_setting('app.pauto_dept', true), '') in ('', w.dept)) and (w.kind$x$, $x$where w.dir = 'in' and w.parent is not null and (w.kind$x$),
    (10, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$    -- ألغى موظف تصريح هذا الكتاب: لا يعيده النظام، ويصدره المخوّل إن أراد
    if a.id is not null and st is null and p_by is null then
      select p2.no into other from public.permits p2 where p2.act_id = a.id and coalesce(p2.revoked, false) and (p2.data->'book'->>'no' in (l.no, w.no) or coalesce(p2.data->'book'->>'no', '') = '' and a.data->>'doc' in (l.no, w.no)) limit 1;
      if found then if why is null then can := true; end if; why := concat_ws('. ', why, 'ألغى موظف تصريحه ' || other); end if; end if;
    -- تكرار الصف (أسبوعي أو آخر جمعة من الشهر) غير تكرار النشاط
    if a.id is not null and not newact and why is null and wn is not null and not wn ? 'date' and coalesce(nullif(a.data->>'rep', ''), 'weekly') <> wn->>'rep' then why := 'تكرار الدرس في الكتاب غير تكراره في النشاط'; end if;
    -- اسم المسجد يتكرر في مناطق: نشاط في منطقة ليست في الصف، أو اسمه جزء من اسم مسجد آخر في الصف، ليس هو
    if a.id is not null and not newact and why is null and exists (select 1 from public.mosques_n q, public.mosques_n b where q.dept = dp and q.id = a.data->>'mosque' and b.dept = dp and b.id <> q.id and coalesce(b.area, '') <> ''
        and strpos(r.seg, private.pa_cmp(regexp_replace(b.name, '^(مسجد|جامع)\s+', '')) || private.pa_cmp(b.area)) > 0 and strpos(r.seg, private.pa_cmp(regexp_replace(q.name, '^(مسجد|جامع)\s+', '')) || private.pa_cmp(q.area)) = 0
        and strpos(private.pa_cmp(b.name), private.pa_cmp(regexp_replace(q.name, '^(مسجد|جامع)\s+', ''))) > 0 and not private.mosque_same(dp, q.id, b.id)) then why := 'المسجد في الكتاب غير مسجد النشاط المسجل، راجعه'; end if;
    -- المحاضر لا يكون في مسجدين في وقت واحد:$x$, $x$    -- المحاضر لا يكون في مسجدين في وقت واحد:$x$),
    (11, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$'gov', coalesce((select nullif(q.gov, '') from public.mosques_n q where q.dept = dp and q.id = mid)$x$, $x$'gov', coalesce((select q.gov from public.mosques_n q where q.dept = dp and q.id = mid)$x$),
    (12, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$      mid := coalesce(ra->>'mid', mid); if mid is null then why := 'المسجد «'$x$, $x$      if mid is null then why := 'المسجد «'$x$),
    (13, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$        if hit = 0 and not coalesce(r.seg = any (rrows), false) then why := 'لم يَرِد هذا الموعد$x$, $x$        if hit = 0 then why := 'لم يَرِد هذا الموعد$x$),
    (14, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$    -- ما مضى موعده لا يحتاج تصريحًا ولا قرارًا
    if st is null and why ~ '^(مدة الموافقة انتهت|موعد المحاضرة مضى|انتهى موعده)' then st := 'skipped'; can := false; end if;
    det := det || jsonb_strip_nulls(jsonb_build_object('lbl',$x$, $x$    det := det || jsonb_strip_nulls(jsonb_build_object('lbl',$x$),
    (15, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$not in ('', 'weekly', 'n1', 'n2', 'n3', 'n4', 'last') and not exists (select 1 from public.permits q where q.act_id = a.id) then why$x$, $x$not in ('', 'weekly') and not exists (select 1 from public.permits q where q.act_id = a.id) then why$x$),
    (16, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$!~ 'درس' and m is null and m3 is null and not coalesce((ra->>'clear')::boolean, false) then why$x$, $x$!~ 'درس' and m is null and m3 is null then why$x$),
    (17, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$' على الطلب ط-' || rq.no, '')); a.data := jsonb_strip_nulls(a.data);
    end if;$x$, $x$' على الطلب ط-' || rq.no, ''));
    end if;$x$),
    (18, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$        'start', greatest(s, t)::text, 'end', e::text, 'status', 'مجدول', 'rep', ra->>'rep',$x$, $x$        'start', greatest(s, t)::text, 'end', e::text, 'status', 'مجدول',$x$),
    (19, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$        -- طلب بوابة مفتوح يطابق الصف، وإلا فالصف نفسه إن كملت خاناته (ra)
        select count(*) into cnt$x$, $x$        -- طلب بوابة مفتوح يطابق الصف
        select count(*) into cnt$x$),
    (20, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$        elsif ra ? 'why' then why := coalesce(why, ra->>'why'); ra := null; end if;   -- درس جديد كامل البيانات في كتابنا الرسمي: يُسجَّل نشاطه منه$x$, $x$        else ra := private.pa_row_new(dp, l.actions, lbl_, r.seg);   -- درس جديد كامل البيانات في كتابنا الرسمي: يُسجَّل نشاطه منه
          if ra is null then why := coalesce(why, 'لا نشاط ولا طلب بوابة يطابق الصف ' || r.n || ' في كتابنا'); end if; end if;$x$),
    (21, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$      -- نشاط ليوم واحد بتاريخ آخر ليس هذا الصف
      if cnt = 1 and wn is not null and exists (select 1 from public.acts x where x.id = k and x.data->>'start' = x.data->>'end' and x.data->>'end' is distinct from wn->>'date') then cnt := 0; end if;
      if cnt = 0 then select z.no, z.act, z.revoked, z.sure into covno, other, covrv, covok from private.pa_covered(dp, array_remove(array[l.no, w.no, ren] || array(select z2[1] from regexp_matches(coalesce(l.subj, ''), '(\d{4}-\d{4})', 'g') z2), null), r.seg, wn, e) z; cov := covno is not null; end if;
      if cnt = 0 and not cov then ra := private.pa_row_read(dp, l.no, l.actions, raw, wn); if ra ? 'act' then cnt := 1; k := ra->>'act'; ra := null; end if; end if;
      if cov and not covok then cov := false; k := 'row:' || r.n; why := coalesce(why, 'له تصريح قريب منه ' || covno || '، راجع المسجد واليوم قبل الإصدار');
      elsif cov then select * into a from public.acts where id = other; k := 'row:' || r.n; why := case when covrv then 'ألغى موظف تصريحه ' else 'له تصريح ساري: ' end || covno; st := 'skipped';
      elsif cnt = 1 then select * into a from public.acts where id = k; k := 'act:' || a.id;
$x$, $x$      if cnt = 1 then select * into a from public.acts where id = k; k := 'act:' || a.id;
$x$),
    (22, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$    continue when p_by is null and p_key is null and exists (select 1 from public.permit_auto x where x.letter_id = l.id and x.detail->>'row' = r.n::text and x.state in ('issued', 'skipped', 'dismissed'));   -- حُسم سابقًا
    lbl_ := private.pa_row_label(dp, l.body, r.n); raw := private.pa_row_raw(l.body, r.n, r.seg); wn := private.pa_when(raw); cov := false;
    -- صف بتاريخ محدد: التصريح لذلك اليوم وحده. وما مضى تاريخه لا تصريح له
    if m3 is null and coalesce(wn->>'only', wn->>'date')::date < coalesce(public.permit_wq_date(l.doc_date), rd) then why := coalesce(why, 'تاريخ الدرس في الجدول أقدم من الكتاب نفسه، راجعه'); wn := null; end if;
    if wn ? 'only' then if m3 is null and (wn->>'only')::date < t then why := 'انتهى موعده في ' || to_char((wn->>'only')::date, 'DD/MM/YYYY'); end if; wn := null; end if;
    if m3 is null and wn ? 'date' then s := (wn->>'date')::date; e := s; m3 := array['1']; if s < t then why := 'انتهى موعده في ' || to_char(s, 'DD/MM/YYYY'); end if;
    elsif r.n = 0 and private.pa_dates_past(l.body) < t then why := 'انتهى موعده في ' || to_char(private.pa_dates_past(l.body), 'DD/MM/YYYY'); end if;
$x$, $x$    lbl_ := private.pa_row_label(dp, l.body, r.n);
$x$),
    (23, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$msg text; n_cut int := 0; raw text; wn jsonb; cov boolean; covno text; covrv boolean; covok boolean;
begin$x$, $x$msg text; n_cut int := 0;
begin$x$),
    (24, $x$private.permit_auto_issue(public.acts,public.watheqa_docs,public.watheqa_docs,date,date,text,uuid)$x$, $x$if prev is null and a->>'rep' in ('n1', 'n2', 'n3', 'n4', 'last') and jsonb_array_length(ds) = 1 then
    prev := jsonb_build_object('rep', a->>'rep', 'nth', case a->>'rep' when 'last' then -1 else right(a->>'rep', 1)::int end, 'time', (array['أول', 'ثاني', 'ثالث', 'رابع', 'آخر'])[case a->>'rep' when 'last' then 5 else right(a->>'rep', 1)::int end] || ' ' || (array['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'])[(ds->>0)::int + 1] || ' من كل شهر');
    d := greatest(p_start, t); while extract(dow from d)::int <> (ds->>0)::int or case a->>'rep' when 'last' then extract(month from d + 7) = extract(month from d) else ceil(extract(day from d) / 7.0) <> right(a->>'rep', 1)::int end loop d := d + 1; end loop; end if;
  x := jsonb_build_object('rep', 'weekly') || jsonb_strip_nulls(jsonb_build_object('rep', prev->'rep', 'nth', prev->'nth'))$x$, $x$x := jsonb_build_object('rep', 'weekly') || jsonb_strip_nulls(jsonb_build_object('rep', prev->'rep', 'nth', prev->'nth'))$x$),
    (25, $x$private.wq_cond_odd(text)$x$, $x$'\s(بشرط|شريطه|علي|ان|مع|ومع|$x$, $x$'\s(بشرط|شريطه|علي|ان|مع|$x$),
    (26, $x$private.wq_cond_odd(text)$x$, $x$|اعتبارا من التاريخ المذكور( اعلاه)?|(و)?(اعتبارا )?من تاريخ (ال)?موافقه|$x$, $x$|اعتبارا من التاريخ المذكور( اعلاه)?|$x$),
    (27, $x$private.wq_cond_odd(text)$x$, $x$select nullif(btrim(regexp_replace(regexp_replace(' ' || regexp_replace(regexp_replace(regexp_replace(x, '(الاتي|التالي|الاتيه|التاليه)[ :]*[0-9]{1,2} *$', '\1'), '(^|[ :])[0-9]{1,2} ?[-–.)]', ' ', 'g'),$x$, $x$select nullif(btrim(regexp_replace(regexp_replace(' ' || regexp_replace(regexp_replace(x, '(^| )[0-9]{1,2} ?[-–.)]', ' ', 'g'),$x$),
    (28, $x$public.permit_read(text,jsonb,text)$x$, $x$ex boolean := false; exo boolean := false; pin boolean$x$, $x$ex boolean := false; pin boolean$x$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'تراجع v750a: % ليست كما هو متوقع (%)', r.f, r.i; end if;
    execute replace(d, r.a, r.b);
  end loop; end $do$;
drop function if exists public.permit_sync_now(), private.permit_cut_why(text, text, jsonb), private.pa_cell(text, text), private.wq_ex_more(text, jsonb, jsonb), private.pa_row_read(text, text, text, text, jsonb), private.pa_covered(text, text[], text, jsonb, date), private.pa_dates_past(text), private.pa_when(text), private.pa_row_days(text), private.pa_row_raw(text, integer, text);
