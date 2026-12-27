-- v757a: الطلب مربوط بكتابه من يوم إرساله لا من يوم الموافقة، وخطوته التالية تقول أين يقف فعلًا. وإشعار واحد عند صدور التصريح، وزر «إصدار» يعمل حين يذكر الرد المحاضر واليوم والوقت دون المسجد.
-- الرابط في requests.data.letters وحدها: data.doc تعني «تمت الموافقة» عند البوابة، والكتب لا تظهر للمنسقين.
-- صف الكتاب هو نشاط الطلب: المحاضر واليوم والوقت كما هي، والمسجد باسمه، أو بكل كلمات اسمه مع منطقته («صالح الكندري» و«صالح أحمد الكندري»)
create or replace function private.req_act_in(p_seg text, p_act jsonb, p_own boolean default false) returns boolean language plpgsql stable set search_path to 'pg_catalog', 'public' as $f$
declare s text := regexp_replace(p_seg, '(اول|ثاني|ثالث|رابع|اخر)(احد|اثنين|ثلاثاء|اربعاء|خميس|جمعه|سبت)', '\1ال\2', 'g'); m text := regexp_replace(btrim(split_part(regexp_replace(coalesce(p_act->>'mosRaw', ''), '\s*\(.*$', ''), '،', 1)), '^(مسجد|جامع)\s+', ''); ar text := private.pa_cmp(p_act->>'area'); k text[]; d int[] := private.pa_int_days(p_act);
begin
  -- كتب الموظف رقم الطلب على هذا الكتاب: لا يلزم أن يطابق اسم المسجد حرفًا
  if p_own then return private.pa_cmp(p_act->>'lect') <> '' and private.pa_cmp(p_act->>'time') <> '' and cardinality(d) > 0 and strpos(s, private.pa_cmp(p_act->>'lect')) > 0 and strpos(s, private.pa_cmp(p_act->>'time')) > 0 and private.pa_days(replace(replace(s, private.pa_cmp(p_act->>'lect'), '|'), private.pa_cmp(p_act->>'time'), '|')) = d; end if;
  if m = '' then return false; end if;
  if private.pa_match(s, p_act->>'lect', m, d, p_act->>'time') then return true; end if;
  k := array(select x from regexp_split_to_table(m, '\s+') x where length(x) > 2);
  if cardinality(k) < 2 or coalesce(ar, '') = '' or strpos(s, ar) = 0 or exists (select 1 from unnest(k) x where strpos(s, private.pa_cmp(x)) = 0) then return false; end if;
  return private.pa_match(s, p_act->>'lect', k[cardinality(k)], d, p_act->>'time'); end $f$;
create or replace function private.req_act_sig(a jsonb) returns text language sql immutable set search_path to 'pg_catalog' as $f$ select left(md5(concat_ws('|', a->>'lect', a->>'mosRaw', a->>'days', a->>'time')), 10) $f$;
-- كل نشاط في طلب مفتوح يُربط بكتابنا بعد تاريخ الطلب: صف فيه المحاضر والمسجد واليوم والوقت. وإن كتب الموظف رقم الطلب في آخر تأشيرته («ط47») كفى المحاضر واليوم والوقت، وحسم بين كتابين. كتابان بلا رقم = لا ربط، يقرر الموظف.
-- وما استثنته الجهة في ردها (permit_auto) يُكتب سببه مع الرابط (cut)، فلا يبقى الطلب «بانتظار الموافقة» وقد جاء رده. والكتاب البديل بعده يحل محله
create or replace function private.req_letters_link() returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare r record; n int := 0; o jsonb; m jsonb; x record; l record; ls jsonb; d0 date;
begin
  select min((q.created_at at time zone 'Asia/Kuwait')::date) into d0 from public.requests q where q.status in ('جديد', 'قيد المراجعة', 'بانتظار الموافقة') and q.data->>'kind' in ('جديد', 'تجديد', 'نشاط غير مسجل') and jsonb_typeof(q.data->'acts') = 'array';
  if d0 is null then return 0; end if;
  -- كل كتاب تُقرأ صفوفه مرة واحدة
  select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'no', w.no, 'dept', w.dept, 'd', public.permit_wq_date(w.doc_date), 'rq', (regexp_match(btrim(split_part(w.actions, '|', 1)), '(?:^|\s)ط ?-? ?(\d{1,6})$'))[1],
      'segs', (select coalesce(jsonb_agg(z.seg), '[]') from private.pa_rows(w.body) z))), '[]') into ls
    from public.watheqa_docs w where w.dir = 'out' and w.subj !~ '(حجز|إيقاف|ايقاف|إلغاء|الغاء|اعتذار)' and public.permit_wq_date(w.doc_date) >= greatest(d0, current_date - 200);
  for r in select q.id, q.no, q.dept, (q.created_at at time zone 'Asia/Kuwait')::date cd, q.data from public.requests q where q.status in ('جديد', 'قيد المراجعة', 'بانتظار الموافقة') and q.data->>'kind' in ('جديد', 'تجديد', 'نشاط غير مسجل') and jsonb_typeof(q.data->'acts') = 'array' order by q.created_at desc limit 200 loop
    -- m: رقم النشاط ← كتابه. الرابط يتبع بصمة النشاط لا ترتيبه: من تغيّر أو حُذف يسقط رابطه ويُبحث له من جديد
    select coalesce(jsonb_object_agg(z.i, jsonb_build_object('id', y->'id', 'no', y->'no', 'date', y->'date') || case when exists (select 1 from jsonb_array_elements(coalesce(y->'cut', '[]')) c where c->>'sig' = private.req_act_sig(z.a)) then '{"cut":1}' else '{}' end::jsonb), '{}') into m
      from jsonb_array_elements(r.data->'acts') with ordinality z(a, i), jsonb_array_elements(case when jsonb_typeof(r.data->'letters') = 'array' then r.data->'letters' else '[]' end) y where y->'sig' ? private.req_act_sig(z.a);
    for x in select a, i::text i, m->(i::text) k, private.pa_cmp((regexp_split_to_array(coalesce(a->>'lect', ''), '\s*[/،]\s*|\s+و\s+'))[1]) lc from jsonb_array_elements(r.data->'acts') with ordinality z(a, i) where not m ? i::text or m->(i::text) ? 'cut' loop
      select f.*, count(*) over (partition by f.own) n into l from (select w.id, w.no, w.d, coalesce(w.rq = r.no::text, false) own from jsonb_to_recordset(ls) w(id text, no text, dept text, d date, rq text, segs jsonb)
          where w.dept = r.dept and w.d >= r.cd and (x.k is null or (w.d, w.no) > ((x.k->>'date')::date, x.k->>'no')) and exists (select 1 from jsonb_array_elements_text(w.segs) z where case when strpos(z, x.lc) = 0 then false else private.req_act_in(z, x.a, coalesce(w.rq = r.no::text, false)) end)) f order by f.own desc limit 1;
      if l.id is not null and l.n = 1 then m := m || jsonb_build_object(x.i, jsonb_build_object('id', l.id, 'no', l.no, 'date', l.d)); end if;
    end loop;
    -- التجميع بالكتاب، وسبب الاستثناء من نتيجة الرد
    select coalesce(jsonb_agg(g.v || jsonb_build_object('acts', g.acts, 'sig', g.sig) || case when g.cut is null then '{}' else jsonb_build_object('cut', g.cut) end order by g.v->>'date', g.v->>'no'), '[]') into o from (
      select e.value - 'cut' v, jsonb_agg(e.key::int order by e.key::int) acts, jsonb_agg(private.req_act_sig(r.data->'acts'->(e.key::int - 1)) order by e.key::int) sig, jsonb_agg(jsonb_build_object('act', e.key::int, 'sig', private.req_act_sig(r.data->'acts'->(e.key::int - 1)), 'why', left(p.reason, 200)) order by e.key::int) filter (where p.reason is not null) cut
        from jsonb_each(m) e left join lateral (select z.reason from public.permit_auto z where z.letter_id = e.value->>'id' and (z.state = 'excluded' or z.state = 'dismissed' and z.reason ~ '(تعارض|استثن|يخالف)') and private.pa_cmp(z.detail->>'lect') = private.pa_cmp(r.data->'acts'->(e.key::int - 1)->>'lect')
          and not exists (select 1 from regexp_split_to_table(split_part(regexp_replace(r.data->'acts'->(e.key::int - 1)->>'mosRaw', '\s*\(.*$', ''), '،', 1), '\s+') k where length(k) > 2 and strpos(private.pa_cmp(z.detail->>'mosque'), private.pa_cmp(k)) = 0) limit 1) p on true group by 1) g;
    if o <> coalesce(r.data->'letters', '[]') then update public.requests q set data = q.data || jsonb_build_object('letters', o) where q.id = r.id; n := n + 1; end if;
  end loop; return n; end $f$;
-- رد لا يذكر مسجدًا: يصدره المخوّل إن كان نصه كله معروفًا (المحاضر واليوم والوقت وعبارات الموافقة المعتادة). أي كلمة زائدة قد تكون مكانًا آخر أو شرطًا أو اعتذارًا، فتعود للقراءة
create or replace function private.pa_plain_ok(p_body text, p_lect text, p_time text) returns boolean language plpgsql immutable set search_path to 'pg_catalog', 'public' as $f$
declare s text; lc text; tm text; k text;
begin
  s := ' ' || btrim(regexp_replace(regexp_replace(public.wqx_norm(p_body), '[^ا-يئءؤ0-9]+', ' ', 'g'), '\s+', ' ', 'g')) || ' ';
  lc := btrim(regexp_replace(regexp_replace(public.wqx_norm(p_lect), '[^ا-يئءؤ0-9]+', ' ', 'g'), '\s+', ' ', 'g')); tm := btrim(regexp_replace(public.wqx_norm(p_time), '\s+', ' ', 'g'));
  if p_body ~ '[A-Za-z]' or lc = '' or tm = '' or strpos(s, ' ' || lc || ' ') = 0 or strpos(s, ' ' || tm || ' ') = 0 or strpos(s, ' لا مانع ') = 0 then return false; end if;
  s := replace(replace(s, ' ' || lc || ' ', ' '), ' ' || tm || ' ', ' ');
  foreach k in array array['السلام عليكم ورحمه الله وبركاته', 'بالاشاره الي الموضوع اعلاه', 'وتفضلوا بقبول فائق الاحترام والتقدير', 'وتفضلوا بقبول فائق الاحترام', 'مع ضروره الالتزام باداب المسجد وعدم مخالفه ميثاق المسجد', 'ويعتبر هذا التصريح ملغيا اذا لم تبدا الجهه بعملها خلال شهرين', 'هذا التصريح صالح لمده سته اشهر من تاريخ صدوره', 'لمده سته اشهر', 'لمده 6 اشهر', 'من تاريخ الموافقه', 'لا مانع', 'من كل اسبوع'] loop s := replace(s, ' ' || k || ' ', ' '); end loop;
  s := regexp_replace(s, ' (ل)?لجاليه ال[ا-ي]+يه ', ' ');
  return not exists (select 1 from regexp_split_to_table(btrim(s), ' ') w where w <> '' and w not in ('نعلمكم', 'نفيدكم', 'نحيطكم', 'علما', 'بان', 'بانه', 'ان', 'انه', 'الاداره', 'لديها', 'لدينا', 'من', 'اقامه', 'درس', 'دروس', 'الدرس', 'الدروس', 'ديني', 'دينيه', 'الديني', 'الدينيه', 'للشيخ', 'الشيخ', 'وذلك', 'يوم', 'كل', 'اسبوعيا', 'الاحد', 'الاثنين', 'الثلاثاء', 'الاربعاء', 'الخميس', 'الجمعه', 'السبت'));
end $f$;
-- مع وصول كتاب صادر جديد من وثيقة، ومرة كل نصف ساعة
create or replace function private.req_letters_tick() returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
begin if extract(minute from now())::int % 30 <> 7 and not exists (select 1 from public.watheqa_docs where dir = 'out' and synced_at > now() - interval '2 minutes') then return 0; end if; return private.req_letters_link(); end $f$;
revoke all on function private.req_act_in(text, jsonb, boolean), private.req_act_sig(jsonb), private.pa_plain_ok(text, text, text), private.req_letters_link(), private.req_letters_tick() from public, anon, authenticated;
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text := $x$      from X x join Q q on q.data->>'doc' = x.ano where x.ano is not null and q.id is distinct from x.rq
$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a: public.tx_rows(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$      from X x join Q q on q.data->>'doc' = x.ano where x.ano is not null and q.id is distinct from x.rq
    -- كتاب الطلب المرسل قبل وصول رده (private.req_letters_link): من الطلب إلى كتابه، ومن الكتاب إلى طلبه
    union all select x.ref, 'request', q.id::text, 'طلب منسق ط-' || coalesce(q.no::text, ''), 'مؤكد', 'كتاب هذا الطلب'
      from Q q cross join lateral jsonb_array_elements(case when jsonb_typeof(q.data->'letters') = 'array' then q.data->'letters' else '[]' end) t join X x on x.wid = t->>'id'
    union all select x.ref, 'wq', v.id, coalesce(v.kind, 'كتاب') || ' ' || coalesce(v.no, ''), 'مؤكد', 'كتاب هذا الطلب'
      from X x join Q q on x.src = 'request' and q.id = x.rq cross join lateral jsonb_array_elements(case when jsonb_typeof(q.data->'letters') = 'array' then q.data->'letters' else '[]' end) t join W v on v.id = t->>'id'
$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text := $x$coalesce(nullif(q.data->>'subj', ''), 'طلب منسق'), q.dt, coalesce(q.status, 'جديد'), ow.assignee, sla_at((select sla_rule('req.reply', 3)), q.dt),$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a: public.tx_rows(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$coalesce(nullif(q.data->>'subj', ''), 'طلب منسق'), q.dt, coalesce(q.status, 'جديد'), ow.assignee, case when lt.id is null then sla_at((select sla_rule('req.reply', 3)), q.dt) when lt.rep is not null then sla_at((select sla_rule('wq.decision', 3)), lt.rdt) else sla_at((select sla_rule('wq.out', 14)), lt.dt) end,$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text := $x$      case when coalesce(q.status, 'جديد') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') then 'البت في الطلب'
$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a: public.tx_rows(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$      case when q.status = 'بانتظار الموافقة' and lt.id is not null then case when lt.cut is not null then 'الاتفاق مع المنسق على موعد آخر' when lt.rep is not null then 'قراءة رد الجهة' when lt.miss > 0 then 'إرسال كتاب بقية الأنشطة' else 'انتظار رد الجهة' end
           when q.status = 'بانتظار الموافقة' and q.data->>'kind' in ('جديد', 'تجديد', 'نشاط غير مسجل') then 'التأكد من إرسال كتاب الطلب'
           when coalesce(q.status, 'جديد') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') then 'البت في الطلب'
$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text := $x$      'req:' || q.id,
      case when coalesce($x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a: public.tx_rows(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$      case when q.status = 'بانتظار الموافقة' and lt.id is not null and lt.cut is null and (lt.rep is not null or lt.miss = 0) then 'wq:' || coalesce(lt.rep, lt.id) else 'req:' || q.id end,
      case when q.status = 'بانتظار الموافقة' and lt.id is not null then case when lt.cut is not null then 'استثنته الجهة: ' || lt.cut || '، كتابنا ' when lt.rep is not null then 'وصل رد الجهة على كتابنا ' else 'أُرسل كتابنا ' end || lt.no
           when coalesce($x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text := $x$    from X x join Q q on x.src = 'request' and q.id = x.rq left join OW ow$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a: public.tx_rows(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$    from X x join Q q on x.src = 'request' and q.id = x.rq
    left join lateral (select w.id, w.no, w.dt, v.id rep, v.dt rdt, jsonb_array_length(q.data->'acts') - (select count(distinct i) from jsonb_array_elements(q.data->'letters') y, jsonb_array_elements(y->'acts') i) miss, t->'cut'->0->>'why' cut
        from jsonb_array_elements(case when q.status = 'بانتظار الموافقة' and jsonb_typeof(q.data->'letters') = 'array' then q.data->'letters' else '[]' end) t join W w on w.id = t->>'id' left join W v on v.parent = w.id and v.dir = 'in'
        order by (t->'cut' is null), (v.id is null), w.dt desc, v.dt desc limit 1) lt on true left join OW ow$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$        if hit = 0 and not coalesce(r.seg = any (rrows), false) then why := 'لم يَرِد هذا الموعد في جدول الموافقة'; end if;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$        -- كتاب بدرس واحد وذكر الرد محاضره ويومه ووقته ونصه كله معروف: يصدره المخوّل (كتاب 24/12/2026)
        if hit = 0 and p_by is not null and nrows = 1 and strpos(rb, private.pa_cmp(a.data->>'lect')) > 0 and private.pa_days(replace(replace(rb, private.pa_cmp(a.data->>'lect'), '|'), private.pa_cmp(a.data->>'time'), '|')) = private.pa_int_days(a.data) and strpos(rb, private.pa_cmp(a.data->>'time')) > 0 and private.pa_plain_ok(w.body, a.data->>'lect', a.data->>'time') then hit := 1; end if;
        if hit = 0 and not coalesce(r.seg = any (rrows), false) then why := 'لم يَرِد هذا الموعد في جدول الموافقة'; end if;$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.req_portal_push_trg()'::regprocedure); a text := $x$  if new.status is distinct from old.status then
$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a: public.req_portal_push_trg() ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$  -- صدر التصريح واكتمل به الطلب: إشعار «صدر تصريح نشاطكم» يصل من التصريح نفسه، فلا يتكرر
  if new.status = 'مكتمل' and old.status is distinct from 'مكتمل' and new.data->>'reply' like 'صدرت الموافقة والتصريح، وهو متاح%' and new.data->>'reply' is distinct from old.data->>'reply'
     and exists (select 1 from permits p join acts a on a.id = p.act_id where new.data->'permits' ? p.id::text and not coalesce(p.revoked, false) and a.data->>'comm' in (c, nullif(pa_family(c), ''))) then return new; end if;
  if new.status is distinct from old.status then
$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.minute_tick()'::regprocedure); a text := $x$'select private.permit_pdf_tick()']$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a: private.minute_tick() ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$'select private.permit_pdf_tick()', 'select private.req_letters_tick()']$x$); end $do$;
