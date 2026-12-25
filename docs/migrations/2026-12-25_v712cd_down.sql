-- تراجع v712c وv712d: الدوال كما كانت
CREATE OR REPLACE FUNCTION public.wq_kind_of(p_dir text, p_no text, p_subj text, p_body text, p_to_whom text, p_approval boolean, p_parent_dir text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
  select case
    when p_dir = 'internal' then 'داخلي'
    when p_dir = 'out' then case
        -- عنوان الكتاب في وثيقة «طلب …» = طلب صادر منّا (يشمل الطلبات الإدارية لا الجاليات وحدها)
        when coalesce(p_subj, '') ~ '^\s*طلب' then 'طلب'
        -- طلب في موضوع الجاليات/التصاريح، ما لم يكن إشعارًا أو ردًّا منّا بلا فعل طلب
        when (coalesce(p_to_whom, '') ~ 'مساجد|المسجد الكبير|الإسناد'
              or coalesce(p_subj, '') ~ 'تصريح|درس|دروس|خطب|حلق|دورة|حجز|محاضر|جالي')
             and (coalesce(p_body, '') !~ 'ورداً على|وردا على|نحيطكم علم|نفيدكم علم|نحيطكم بأن|نفيدكم بأن|بناءً على موافقت|بناء على موافقت|تم اعتماد|نرفق لكم نسخة|مرفق طيه نسخة'
                  or coalesce(p_body, '') ~ 'يرجى التكرم|نأمل التكرم|نرجو التكرم|يرجى الموافقة|نأمل الموافقة|نرجو الموافقة|نرجو إصدار|نأمل إصدار|نطلب|نأمل اعتماد|نرجو اعتماد|يرجى اعتماد|نأمل التفضل|نرجو التفضل|يرجى موافاتنا|نأمل موافاتنا|نرجو موافاتنا|التكرم بالموافقة|التكرم بإصدار|التكرم بحجز')
             then 'طلب'
        else 'صادر' end
    when p_dir = 'in' then case
        when coalesce(p_approval, false) then 'موافقة'
        when coalesce(p_body, '') ~ 'عدم الموافق|عدم موافق|لم يتم الموافق|نعتذر|يتعذر|تعذّر|تعذر|نأسف|لا نوافق|غير موافق|عدم إمكان|عدم امكان|لا يمكن|رفض' then 'رفض'
        -- ردّ على كتابنا: ربط موثوق (الكتاب الأب صادر منّا) أو رقم فرعي -0X أو تصريح نصّي بالإحالة إلى «كتابكم». مجرّد وجود مراجع (سنوات/كتب غيرنا) ليس دليل ردّ.
        when p_parent_dir = 'out'
             or coalesce(p_no, '') ~ '-0[1-9]$'
             or coalesce(p_subj, '') ~ '^\s*:?-?\s*(الرد|رد)'
             or coalesce(p_body, '') ~ 'كتابكم|الوارد إلينا|الوارد الينا'
             then 'رد'
        else 'وارد' end
    else null end
$function$;

CREATE OR REPLACE FUNCTION public.permit_auto_run()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare cfg jsonb := private.permit_auto_cfg(); r record; o jsonb := '[]'; x jsonb;
begin
  if coalesce((cfg->>'on')::boolean, false) is not true or cfg->>'since' is null then return '{"off":true}'; end if;
  if not pg_try_advisory_xact_lock(hashtext('permit_auto_run')) then return '{"busy":true}'; end if;
  for r in select w.id, w.no from public.watheqa_docs w where w.dir = 'in' and w.kind = 'موافقة' and w.parent is not null and w.synced_at >= (cfg->>'since')::timestamptz and (public.permit_wq_date(w.doc_date) >= (cfg->>'since')::timestamptz::date - 3 or public.permit_wq_date(w.doc_date) >= (cfg->>'since')::timestamptz::date - 30 and (select min(z.received_at) from public.wqx_raw z where z.doc_id = w.id) >= (cfg->>'since')::timestamptz) and public.wq_is_jaliyat(w.subj, w.body)
             and exists (select 1 from public.watheqa_docs p where p.id = w.parent and p.dir = 'out' and p.subj ~ 'درس|دروس|محاضر|دور|حلق')
             and (not exists (select 1 from public.permit_auto a where a.letter_id = w.parent) or exists (select 1 from public.permit_auto a where a.letter_id = w.parent and a.state in ('waiting', 'review') and a.updated_at < now() - interval '10 minutes')
                  or exists (select 1 from public.permit_auto a where a.letter_id = w.parent and a.state = 'excluded' and a.reply_id <> w.id and w.synced_at > a.updated_at))
           order by w.synced_at limit 20 loop
    begin x := private.permit_auto_reply(r.id); exception when others then x := jsonb_build_object('error', left(sqlerrm, 200)); insert into public.health_events(key, source, severity, message, action) values ('permit_auto', 'التصاريح التلقائية', 'حرج', 'تعذّرت معالجة الرد ' || r.no || ': ' || left(sqlerrm, 160), 'راجع permit_auto_run') on conflict (key) do update set last_seen = now(), hits = health_events.hits + 1, message = excluded.message, status = 'مفتوح', closed_at = null; end;
    o := o || jsonb_build_array(jsonb_build_object('reply', r.no) || x);
  end loop;
  return jsonb_build_object('done', o);
end $function$;

CREATE OR REPLACE FUNCTION private.permit_auto_reply(p_reply_id text, p_key text DEFAULT NULL::text, p_by uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare ad text; lbl_ text; same_ boolean; w public.watheqa_docs; l public.watheqa_docs; cfg jsonb := private.permit_auto_cfg(); v jsonb; dp text; t date := (now() at time zone 'Asia/Kuwait')::date; rd date; ren text; s date; e date; m text[]; doc jsonb;
  att text; why0 text; ov0 text; wait0 text; can boolean; nrows int; r record; a public.acts; rq public.requests; ra jsonb; k text; why text; st text; det jsonb; p public.permits; tab boolean; rb text; rrows text[]; cnt int; mid text; hit int; other text; prevst text; u uuid; n_iss int := 0; n_rev int := 0; i int; gv text; newact boolean; miss text[]; rj jsonb := '[]'; rd_ jsonb; q jsonb; m3 text[]; s0 date; e0 date; m2 text[]; re_ date; msg text; n_cut int := 0;
begin
  select * into w from public.watheqa_docs where id = p_reply_id; if not found or w.dir is distinct from 'in' or w.parent is null then return '{"skip":"no_parent"}'; end if;
  select * into l from public.watheqa_docs where id = w.parent; if not found or l.dir is distinct from 'out' or l.dept is distinct from w.dept then return '{"skip":"not_ours"}'; end if;
  dp := l.dept; perform pg_advisory_xact_lock(hashtext('permit_auto:' || l.id)); perform set_config('app.dept', dp, true); perform set_config('permit.batch', 'on', true);
  rd := public.permit_wq_date(w.doc_date);

  -- أ) ما يخص الكتاب كله
  if w.parent_by not in ('ref', 'thread', 'wqx_thread', 'wqx_ref', 'human') then why0 := coalesce(why0, 'ربط الرد بكتابنا تقديري، أكّده من مركز وثيقة'); end if;
  if rd is null then why0 := coalesce(why0, 'تاريخ الرد غير معروف'); end if;
  select w2.no into other from public.watheqa_docs w2 where w2.parent = l.id and w2.id <> w.id and w2.dir = 'in' and coalesce(w2.kind, '') <> 'موافقة' and coalesce(w2.body, '') <> '' limit 1;
  if other is not null then why0 := coalesce(why0, 'على كتابنا رد آخر غير موافقة: ' || other); end if;
  select state into att from public.wq_att_queue where doc_id = w.id;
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
      s := coalesce(s, rd); e := (s + interval '6 months')::date - 1;
    end if; end if;
  -- «اعتبارًا من تاريخ الموافقة»: البداية تاريخ الرد نفسه، لا تاريخ كتابنا ولا نهاية الموافقة السابقة
  if doc is null and rd is not null and public.wqx_norm(w.body) ~ 'من تاريخ (ال)?موافق' then s := rd; e := (rd + interval '6 months')::date - 1; end if;
  -- مدة صريحة في الرد تخالف كتابنا: لا يصدر التصريح بأطول مما وافقت عليه الجهة
  m2 := regexp_match(public.wqx_norm(w.body), 'من\s+(?:تاريخ\s*:?\s*)?(\d{1,2}/\d{1,2}/20\d\d)\s*م?\s*الي\s+(\d{1,2}/\d{1,2}/20\d\d)');
  if m2 is not null then re_ := to_date(m2[2], 'DD/MM/YYYY');
  else m2 := regexp_match(public.wqx_norm(w.body), 'لمده[^.\n]{0,40}من\s+(?:تاريخ\s*:?\s*)?(\d{1,2}/\d{1,2}/20\d\d)'); if m2 is not null then re_ := (to_date(m2[1], 'DD/MM/YYYY') + interval '6 months')::date - 1; end if; end if;
  -- مدة الجهة أقصر من طلبنا: يصدر التصريح إلى نهاية موافقتها هي (قرار يوسف 22/12/2026 في 2612-5374). والقريبة جدًا من البداية تُراجع
  if re_ < e then if re_ < s + 28 then why0 := coalesce(why0, 'مدة الموافقة في الرد تنتهي ' || to_char(re_, 'DD/MM/YYYY') || ' وطلبنا يبدأ ' || to_char(s, 'DD/MM/YYYY')); else e := re_; end if; end if;
  if s is null or e is null or e < s then why0 := coalesce(why0, 'مدة الموافقة غير واضحة'); elsif e < t then why0 := coalesce(why0, 'مدة الموافقة انتهت'); elsif e > (s + interval '6 months')::date and doc is null then why0 := coalesce(why0, 'مدة الموافقة أطول من ستة أشهر'); end if;

  -- ج) الرد الذي يذكر جدولًا أو يومًا: كل صف يجب أن يَرِد فيه بمسجده ويومه ووقته (الموافقة الجزئية)
  rb := private.pa_cmp(w.body); tab := cardinality(private.pa_days(rb)) > 0 or strpos(w.body, '|') > 0;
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
    lbl_ := private.pa_row_label(dp, l.body, r.n);
    if r.seg is null then why := coalesce(why, 'جدول كتابنا غير مقروء آليًا');
    else
      -- النشاط القائم: من الموافقة المجدَّدة أو المسجَّل برقم كتابنا
      select count(*), min(x.id) into cnt, k from public.acts x left join public.mosques_n q on q.dept = x.dept and q.id = x.data->>'mosque'
        where x.dept = dp and x.data->>'doc' in (l.no, ren) and coalesce(x.data->>'status', '') not in ('ملغى', 'مكتمل') and private.pa_match(r.seg, x.data->>'lect', q.name, private.pa_int_days(x.data), x.data->>'time');
      -- الدرس مسجل برقم كتاب آخر: يُعرف بمحاضره ومسجده ويومه ووقته معًا
      if cnt = 0 then select z.c, z.i into cnt, k from private.pa_act_any(dp, r.seg, lbl_, public.wqx_norm(l.subj) ~ 'اضافه') z; end if;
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
        else ra := private.pa_row_new(dp, l.actions, lbl_, r.seg);   -- درس جديد كامل البيانات في كتابنا الرسمي: يُسجَّل نشاطه منه
          if ra is null then why := coalesce(why, 'لا نشاط ولا طلب بوابة يطابق الصف ' || r.n || ' في كتابنا'); end if; end if;
      end if;
    end if;
    continue when p_key is not null and p_key <> k and p_key <> 'row:' || r.n;
    select state into prevst from public.permit_auto where letter_id = l.id and act_key = k; continue when prevst in ('issued', 'skipped', 'dismissed') and p_by is null or prevst = 'issued';
    -- رد آخر على الكتاب نفسه استثنى هذا الصف: لا يُلغى الاستثناء آليًا بموافقة عامة
    if q->>'d' = 'ok' and r.n > 0 then
      select w2.no into other from public.watheqa_docs w2 where w2.parent = l.id and w2.id <> w.id and w2.dir = 'in' and w2.kind = 'موافقة' and public.permit_read(w2.body, rj, null)->'rows'->(r.n::text)->>'d' in ('no', 'time', 'retime') limit 1;
      if found then why := coalesce(why, 'رد آخر على الكتاب (' || other || ') استثنى هذا الموعد، احسمه بعد قراءة الردين'); end if; end if;

    if a.id is null and ra is not null and coalesce(why, '') = '' then
      mid := private.mosque_find(dp, ra->>'mosRaw', coalesce(ra->>'area', (select min(q.area) from public.mosques_n q where q.dept = dp and private.mosque_key(q.name) = private.mosque_key(ra->>'mosRaw') and strpos(r.seg, private.pa_cmp(q.area)) > 0)));
      if mid is null then why := 'المسجد «' || coalesce(ra->>'mosRaw', '') || '» غير محدد في سجل المساجد'; end if;
      a.id := 'ap' || left(md5(l.id || k), 12); a.dept := dp; newact := true;
      a.data := jsonb_build_object('n', coalesce((select max((x.data->>'n')::int) from public.acts x where x.data->>'n' ~ '^\d{1,9}$'), 0) + 1, 'type', coalesce(nullif(ra->>'type', ''), 'درس ديني'), 'comm', coalesce(rq.data->>'comm', ra->>'comm', ''), 'mosque', coalesce(mid, ''),
        'gov', coalesce((select q.gov from public.mosques_n q where q.dept = dp and q.id = mid), ra->>'gov', ''), 'days', private.days_of(ra), 'daily', false, 'time', btrim(ra->>'time'), 'lect', regexp_replace(btrim(ra->>'lect'), '\s+', ' ', 'g'), 'title', coalesce(ra->>'title', ''),
        'start', greatest(s, t)::text, 'end', e::text, 'status', 'مجدول', 'doc', l.no, 'notes', 'أُضيف تلقائيًا من موافقة ' || w.no || coalesce(' على الطلب ط-' || rq.no, ''));
    end if;

    if q->>'d' in ('ok', 'unclear') and r.seg ~ 'بعدصلاهالعشاء' and public.wqx_norm(w.body) ~ 'ينتهي (ال)?(درس|دروس|نشاط)( [^ ]+){0,2} (مع|قبل|عند) اذان (صلاه )?العشاء' then
      q := q || jsonb_build_object('d', 'time', 'why', 'الوقت بعد صلاة العشاء يخالف شرط الموافقة: ينتهي الدرس عند أذان العشاء', 'todo', 'اتفق مع المنسق على وقت آخر، ثم أرسل كتابًا جديدًا بالموعد'); det := det || jsonb_build_object('dec', 'time', 'todo', q->>'todo'); end if;
    -- المستثنى بنص الرد لا يصدر له تصريح ولو قرر المخوّل: له كتاب جديد. والملتبس وحده يعود للقراءة
    if q->>'d' in ('no', 'time') then why := q->>'why'; st := 'excluded'; can := false;
    elsif q->>'d' in ('retime', 'unlisted') then why := q->>'why'; can := false;
    elsif q->>'d' = 'unclear' and why is null and p_by is null then why := q->>'why'; can := true; end if;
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
    -- المحاضر لا يكون في مسجدين في وقت واحد: المسجد نفسه باسم آخر مغطى بتصريحه، وغيره يُراجع
    if a.id is not null and why is null and coalesce(a.data->>'rep', 'weekly') in ('', 'weekly') then
      select p2.no, private.mosque_same(dp, x.data->>'mosque', a.data->>'mosque') and p2.until >= e - 30 into other, same_ from public.permits p2 join public.acts x on x.id = p2.act_id where p2.dept = dp and not coalesce(p2.revoked, false) and p2.until >= greatest(s, t) and x.id <> a.id and coalesce(x.data->>'status', '') = 'مجدول'
         and private.lect_key(x.data->>'lect') = private.lect_key(a.data->>'lect') and private.pa_int_days(x.data) && private.pa_int_days(a.data) and private.pa_cmp(x.data->>'time') = private.pa_cmp(a.data->>'time') and coalesce(x.data->>'rep', 'weekly') in ('', 'weekly') order by 2 desc nulls last limit 1;
      if found and same_ then why := 'له تصريح ساري: ' || other; st := 'skipped'; can := false;
      elsif found then why := 'للمحاضر تصريح ساري في اليوم والوقت نفسيهما: ' || other; end if; end if;
    -- د) ما يخص النشاط
    if a.id is not null and why is null then
      if cfg->'hold' ? a.id then why := 'النشاط له حكم خاص ولا يصدر له تصريح تلقائي';
      elsif coalesce(a.data->>'status', '') <> 'مجدول' then why := 'حالة النشاط: ' || coalesce(a.data->>'status', 'غير محددة');
      elsif coalesce(a.data->>'notes', '') ~ '⚠' and p_by is null and not coalesce(cfg->'cleared' ? a.id, false) then why := 'على النشاط ملاحظة تحذير تحتاج قرارًا: ' || left(btrim(regexp_replace(substring(a.data->>'notes' from '⚠[^·]*'), '⚠', '', 'g')), 160); can := true;
      elsif coalesce(a.data->>'type', '') !~ 'درس' and m is null and m3 is null then why := 'محاضرة أو دورة: مواعيدها غير صريحة في الكتاب';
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
        select p2.no into other from public.permits p2 join public.acts x on x.id = p2.act_id where p2.dept = dp and not coalesce(p2.revoked, false) and p2.until >= greatest(s, t) and x.id <> a.id and x.data->>'mosque' = a.data->>'mosque' and coalesce(x.data->>'status', '') = 'مجدول'
           and private.pa_int_days(x.data) && private.pa_int_days(a.data) and private.pa_cmp(x.data->>'time') = private.pa_cmp(a.data->>'time') and coalesce(x.data->>'rep', 'weekly') in ('', 'weekly') limit 1;
        if found then why := 'تعارض مع التصريح ' || other || ' في المسجد والوقت نفسيهما'; end if; end if;
    end if;
    det := det || jsonb_strip_nulls(jsonb_build_object('lbl', case when a.id is null and ra is null then private.pa_row_label(dp, l.body, r.n) end, 'lect', coalesce(a.data->>'lect', ra->>'lect'), 'mosque', private.mosque_label(dp, a.data->>'mosque', a.data->>'gov'), 'seg', case when a.id is null then left(r.seg, 160) end, 'start', s, 'end', e, 'cond', v->>'cond', 'can', case when can then true end));

    if r.n > 0 and why is null and wait0 is null then update public.permit_auto x set act_key = k where x.letter_id = l.id and x.act_key <> k and (x.detail->>'row')::int = r.n and x.state in ('review', 'waiting') and not exists (select 1 from public.permit_auto y where y.letter_id = l.id and y.act_key = k); end if;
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
    perform private.portal_permit_push(r.c, case when r.n = 1 then 'صدر تصريح نشاطكم' else 'صدرت تصاريح أنشطتكم' end, case when r.n = 1 then 'التصريح ' || r.no || '، ' || coalesce(r.mos, '') || '، ساري حتى ' || to_char(r.u, 'DD/MM/YYYY') else left('عددها ' || r.n || ': ' || r.sh, 160) end); end loop;
  perform set_config('permit.batch', '', true);
  perform set_config('app.dept', '', true);
  return jsonb_build_object('issued', n_iss, 'review', n_rev);
end $function$;

CREATE OR REPLACE FUNCTION private.permit_pdf_due()
 RETURNS TABLE(id uuid, dept text, key text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  with s as materialized (select md5(coalesce(value->>'sig', '') || coalesce(value->>'stamp', '')) h from public.settings where key = 'permit_assets')
  select p.id, p.dept, k.key from public.permits p left join public.acts a on a.id = p.act_id left join public.permit_files f on f.permit_id = p.id
    cross join lateral (select private.permit_pdf_key(p, coalesce(nullif(p.data->>'kind', ''), a.data->>'type', ''), (select h from s)) key) k
   where not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date and coalesce(p.data->>'ext_path', '') = ''
     and (f.permit_id is null or f.key <> k.key or f.path is null and f.tries < 5 and coalesce(f.lease, '-infinity') < now())
   order by p.issued_at desc $function$;

CREATE OR REPLACE FUNCTION public.permit_pdf_done(p_id uuid, p_key text, p_path text, p_sha text, p_bytes integer, p_err text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare f public.permit_files; n text;
begin
  if p_err is null then
    update public.permit_files set path = p_path, sha256 = p_sha, bytes = p_bytes, made_at = now(), lease = null, err = null where permit_id = p_id and key = p_key and p_path like dept || '/' || p_id || '/%.pdf';
    return found; end if;
  update public.permit_files set err = left(p_err, 200) where permit_id = p_id and key = p_key returning * into f;
  if f.tries >= 5 then
    select no into n from public.permits where id = p_id;
    insert into public.health_events(key, source, severity, message, action) values ('permit_pdf', 'ملفات التصاريح', 'متوسط', 'تعذّر بناء ملف التصريح ' || coalesce(n, '') || ': ' || left(p_err, 120), 'راجع permit_files')
      on conflict (key) do update set last_seen = now(), hits = health_events.hits + 1, message = excluded.message, status = 'مفتوح', closed_at = null;
  end if;
  return false;
end $function$;
