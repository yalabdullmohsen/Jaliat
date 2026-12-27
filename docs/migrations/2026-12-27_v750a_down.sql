-- تراجع v750a: يعيد الدوال إلى نصها السابق حرفيًا. لا يمس تصريحًا ولا نشاطًا.
do $do$ declare r record; d text; begin
  for r in select * from (values
    (0, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$'gov', coalesce((select nullif(q.gov, '') from public.mosques_n q where q.dept = dp and q.id = mid)$x$, $x$'gov', coalesce((select q.gov from public.mosques_n q where q.dept = dp and q.id = mid)$x$),
    (1, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$      mid := coalesce(ra->>'mid', mid); if mid is null then why := 'المسجد «'$x$, $x$      if mid is null then why := 'المسجد «'$x$),
    (2, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$        if hit = 0 and not coalesce(r.seg = any (rrows), false) then why := 'لم يَرِد هذا الموعد$x$, $x$        if hit = 0 then why := 'لم يَرِد هذا الموعد$x$),
    (3, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$    -- ما مضى موعده لا يحتاج تصريحًا ولا قرارًا
    if st is null and why ~ '^(مدة الموافقة انتهت|موعد المحاضرة مضى|انتهى موعده)' then st := 'skipped'; can := false; end if;
    det := det || jsonb_strip_nulls(jsonb_build_object('lbl',$x$, $x$    det := det || jsonb_strip_nulls(jsonb_build_object('lbl',$x$),
    (4, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$not in ('', 'weekly', 'n1', 'n2', 'n3', 'n4', 'last') and not exists (select 1 from public.permits q where q.act_id = a.id) then why$x$, $x$not in ('', 'weekly') and not exists (select 1 from public.permits q where q.act_id = a.id) then why$x$),
    (5, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$!~ 'درس' and m is null and m3 is null and not coalesce((ra->>'clear')::boolean, false) then why$x$, $x$!~ 'درس' and m is null and m3 is null then why$x$),
    (6, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$' على الطلب ط-' || rq.no, '')); a.data := jsonb_strip_nulls(a.data);
    end if;$x$, $x$' على الطلب ط-' || rq.no, ''));
    end if;$x$),
    (7, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$        'start', greatest(s, t)::text, 'end', e::text, 'status', 'مجدول', 'rep', ra->>'rep',$x$, $x$        'start', greatest(s, t)::text, 'end', e::text, 'status', 'مجدول',$x$),
    (8, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$        -- طلب بوابة مفتوح يطابق الصف، وإلا فالصف نفسه إن كملت خاناته (ra)
        select count(*) into cnt$x$, $x$        -- طلب بوابة مفتوح يطابق الصف
        select count(*) into cnt$x$),
    (9, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$        elsif ra ? 'why' then why := coalesce(why, ra->>'why'); ra := null; end if;   -- درس جديد كامل البيانات في كتابنا الرسمي: يُسجَّل نشاطه منه$x$, $x$        else ra := private.pa_row_new(dp, l.actions, lbl_, r.seg);   -- درس جديد كامل البيانات في كتابنا الرسمي: يُسجَّل نشاطه منه
          if ra is null then why := coalesce(why, 'لا نشاط ولا طلب بوابة يطابق الصف ' || r.n || ' في كتابنا'); end if; end if;$x$),
    (10, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$      if cnt = 0 then select z.no, z.act, z.revoked into covno, other, covrv from private.pa_covered(dp, array_remove(array[l.no, w.no, ren] || array(select z2[1] from regexp_matches(coalesce(l.subj, ''), '(\d{4}-\d{4})', 'g') z2), null), r.seg, private.pa_row_days(r.seg), e) z; cov := covno is not null; end if;
      if cnt = 0 and not cov then ra := private.pa_row_read(dp, l.no, l.actions, raw, r.seg); if ra ? 'act' then cnt := 1; k := ra->>'act'; ra := null; end if; end if;
      if cov then select * into a from public.acts where id = other; k := 'row:' || r.n; why := case when covrv then 'ألغى موظف تصريحه ' else 'له تصريح ساري: ' end || covno; st := 'skipped';
      elsif cnt = 1 then select * into a from public.acts where id = k; k := 'act:' || a.id;
$x$, $x$      if cnt = 1 then select * into a from public.acts where id = k; k := 'act:' || a.id;
$x$),
    (11, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$    lbl_ := private.pa_row_label(dp, l.body, r.n); raw := private.pa_row_raw(l.body, r.n); cov := false;
    -- صف بتاريخ محدد: التصريح لذلك اليوم وحده. وجدول بتواريخ كلها مضت لا تصريح له
    dts := private.pa_dates(case when r.n > 0 then raw else l.body || ' ' || w.body end);
    if m3 is null and coalesce(m, m2) is null and cardinality(dts) > 0 and (r.n > 0 or l.body !~ 'شهر') then
      if dts[cardinality(dts)] < t then why := coalesce(why, 'انتهى موعده في ' || to_char(dts[cardinality(dts)], 'DD/MM/YYYY'));
      elsif cardinality(dts) = 1 and r.n > 0 then s := dts[1]; e := dts[1]; m3 := array['1'];
      else why := coalesce(why, 'مواعيده تواريخ محددة، يصدر لكل تاريخ تصريحه'); end if; end if;
$x$, $x$    lbl_ := private.pa_row_label(dp, l.body, r.n);
$x$),
    (12, $x$private.permit_auto_reply(text,text,uuid)$x$, $x$msg text; n_cut int := 0; raw text; dts date[]; cov boolean; covno text; covrv boolean;
begin$x$, $x$msg text; n_cut int := 0;
begin$x$),
    (13, $x$private.permit_auto_issue(public.acts,public.watheqa_docs,public.watheqa_docs,date,date,text,uuid)$x$, $x$if prev is null and a->>'rep' in ('n1', 'n2', 'n3', 'n4', 'last') and jsonb_array_length(ds) = 1 then
    prev := jsonb_build_object('rep', a->>'rep', 'nth', case a->>'rep' when 'last' then -1 else right(a->>'rep', 1)::int end, 'time', (array['أول', 'ثاني', 'ثالث', 'رابع', 'آخر'])[case a->>'rep' when 'last' then 5 else right(a->>'rep', 1)::int end] || ' ' || (array['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'])[(ds->>0)::int + 1] || ' من كل شهر');
    d := greatest(p_start, t); while extract(dow from d)::int <> (ds->>0)::int or case a->>'rep' when 'last' then extract(month from d + 7) = extract(month from d) else ceil(extract(day from d) / 7.0) <> right(a->>'rep', 1)::int end loop d := d + 1; end loop; end if;
  x := jsonb_build_object('rep', 'weekly') || jsonb_strip_nulls(jsonb_build_object('rep', prev->'rep', 'nth', prev->'nth'))$x$, $x$x := jsonb_build_object('rep', 'weekly') || jsonb_strip_nulls(jsonb_build_object('rep', prev->'rep', 'nth', prev->'nth'))$x$),
    (14, $x$public.permit_read(text,jsonb,text)$x$, $x$    if dk <> 'retime' or c.k <> 'ok' then tg := private.wq_target(c.t, p_rows); end if;
    -- «ما عدا مسجد محمد جاسم السداح» وصفنا «العباس (السداح)»: كلمة من اسم المستثنى لا ترد إلا في صف واحد تحدده. ومتى ذُكر يوم أو وقت بقي للقراءة
    if c.k in ('no', 'ex') and c.t !~ '(يوم |ايام |بعد صلاه|صلاه (الفجر|الظهر|العصر|المغرب|العشاء))' and not exists (select 1 from jsonb_each_text(coalesce(tg->'hits', '{}')) z where z.value = '2') then
      select array_agg(distinct y.rn) into nmw from (select w, min(e->>'n') rn from regexp_split_to_table(btrim(coalesce((regexp_match(private.wq_sp(c.t), ' (?:ال|لل)?مسجد ((?:(?!للشيخ|الشيخ|بعد |يوم |في |فانه|بمنطقه|الذي|نظرا|بسبب|لوجود)[ء-ي]+ ){1,5})'))[1], '')), ' ') w, jsonb_array_elements(p_rows) e where length(w) > 3 and w !~ '^(محمد|احمد|محمود|خالد|عبدالله|عبدالرحمن|عبدالعزيز|الرحمن|العزيز|ابراهيم|سالم|سليمان|يوسف|جاسم|ناصر|الشيخ|الكبير|الجديد)$' and strpos(e->>'seg', w) > 0 group by w having count(*) = 1) y;
      if cardinality(nmw) = 1 then tg := jsonb_build_object('hits', jsonb_build_object(nmw[1], 2)); end if; end if;
$x$, $x$    if dk <> 'retime' or c.k <> 'ok' then tg := private.wq_target(c.t, p_rows); end if;
$x$),
    (15, $x$private.wq_cond_odd(text)$x$, $x$'\s(بشرط|شريطه|علي|ان|مع|ومع|$x$, $x$'\s(بشرط|شريطه|علي|ان|مع|$x$),
    (16, $x$private.wq_cond_odd(text)$x$, $x$|اعتبارا من التاريخ المذكور( اعلاه)?|(و)?(اعتبارا )?من تاريخ (ال)?موافقه|$x$, $x$|اعتبارا من التاريخ المذكور( اعلاه)?|$x$),
    (17, $x$private.wq_cond_odd(text)$x$, $x$select nullif(btrim(regexp_replace(regexp_replace(' ' || regexp_replace(regexp_replace(regexp_replace(x, '(الاتي|التالي|الاتيه|التاليه)[ :]*[0-9]{1,2} *$', '\1'), '(^|[ :])[0-9]{1,2} ?[-–.)]', ' ', 'g'),$x$, $x$select nullif(btrim(regexp_replace(regexp_replace(' ' || regexp_replace(regexp_replace(x, '(^| )[0-9]{1,2} ?[-–.)]', ' ', 'g'),$x$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'تراجع v750a: % ليست كما هو متوقع (%)', r.f, r.i; end if;
    execute replace(d, r.a, r.b);
  end loop; end $do$;
drop function if exists public.permit_sync_now(), private.pa_row_read(text, text, text, text, text), private.pa_covered(text, text[], text, int[], date), private.pa_dates(text), private.pa_row_days(text), private.pa_row_raw(text, integer);
