-- تراجع v757a
do $do$ declare d text := pg_get_functiondef('private.minute_tick()'::regprocedure); a text := $x$'select private.permit_pdf_tick()', 'select private.req_letters_tick()']$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a_down: private.minute_tick() ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$'select private.permit_pdf_tick()']$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.req_portal_push_trg()'::regprocedure); a text := $x$  -- صدر التصريح واكتمل به الطلب: إشعار «صدر تصريح نشاطكم» يصل من التصريح نفسه، فلا يتكرر
  if new.status = 'مكتمل' and old.status is distinct from 'مكتمل' and new.data->>'reply' like 'صدرت الموافقة والتصريح، وهو متاح%' and new.data->>'reply' is distinct from old.data->>'reply'
     and exists (select 1 from permits p join acts a on a.id = p.act_id where new.data->'permits' ? p.id::text and not coalesce(p.revoked, false) and a.data->>'comm' in (c, nullif(pa_family(c), ''))) then return new; end if;
  if new.status is distinct from old.status then
$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a_down: public.req_portal_push_trg() ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$  if new.status is distinct from old.status then
$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$        -- كتاب بدرس واحد وذكر الرد محاضره ويومه ووقته ونصه كله معروف: يصدره المخوّل (كتاب 24/12/2026)
        if hit = 0 and p_by is not null and nrows = 1 and strpos(rb, private.pa_cmp(a.data->>'lect')) > 0 and private.pa_days(replace(replace(rb, private.pa_cmp(a.data->>'lect'), '|'), private.pa_cmp(a.data->>'time'), '|')) = private.pa_int_days(a.data) and strpos(rb, private.pa_cmp(a.data->>'time')) > 0 and private.pa_plain_ok(w.body, a.data->>'lect', a.data->>'time') then hit := 1; end if;
        if hit = 0 and not coalesce(r.seg = any (rrows), false) then why := 'لم يَرِد هذا الموعد في جدول الموافقة'; end if;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a_down: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$        if hit = 0 and not coalesce(r.seg = any (rrows), false) then why := 'لم يَرِد هذا الموعد في جدول الموافقة'; end if;$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text := $x$    from X x join Q q on x.src = 'request' and q.id = x.rq
    left join lateral (select w.id, w.no, w.dt, v.id rep, v.dt rdt, jsonb_array_length(q.data->'acts') - (select count(distinct i) from jsonb_array_elements(q.data->'letters') y, jsonb_array_elements(y->'acts') i) miss, t->'cut'->0->>'why' cut
        from jsonb_array_elements(case when q.status = 'بانتظار الموافقة' and jsonb_typeof(q.data->'letters') = 'array' then q.data->'letters' else '[]' end) t join W w on w.id = t->>'id' left join W v on v.parent = w.id and v.dir = 'in'
        order by (t->'cut' is null), (v.id is null), w.dt desc, v.dt desc limit 1) lt on true left join OW ow$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a_down: public.tx_rows(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$    from X x join Q q on x.src = 'request' and q.id = x.rq left join OW ow$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text := $x$      case when q.status = 'بانتظار الموافقة' and lt.id is not null and lt.cut is null and (lt.rep is not null or lt.miss = 0) then 'wq:' || coalesce(lt.rep, lt.id) else 'req:' || q.id end,
      case when q.status = 'بانتظار الموافقة' and lt.id is not null then case when lt.cut is not null then 'استثنته الجهة: ' || lt.cut || '، كتابنا ' when lt.rep is not null then 'وصل رد الجهة على كتابنا ' else 'أُرسل كتابنا ' end || lt.no
           when coalesce($x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a_down: public.tx_rows(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$      'req:' || q.id,
      case when coalesce($x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text := $x$      case when q.status = 'بانتظار الموافقة' and lt.id is not null then case when lt.cut is not null then 'الاتفاق مع المنسق على موعد آخر' when lt.rep is not null then 'قراءة رد الجهة' when lt.miss > 0 then 'إرسال كتاب بقية الأنشطة' else 'انتظار رد الجهة' end
           when q.status = 'بانتظار الموافقة' and q.data->>'kind' in ('جديد', 'تجديد', 'نشاط غير مسجل') then 'التأكد من إرسال كتاب الطلب'
           when coalesce(q.status, 'جديد') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') then 'البت في الطلب'
$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a_down: public.tx_rows(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$      case when coalesce(q.status, 'جديد') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') then 'البت في الطلب'
$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text := $x$coalesce(nullif(q.data->>'subj', ''), 'طلب منسق'), q.dt, coalesce(q.status, 'جديد'), ow.assignee, case when lt.id is null then sla_at((select sla_rule('req.reply', 3)), q.dt) when lt.rep is not null then sla_at((select sla_rule('wq.decision', 3)), lt.rdt) else sla_at((select sla_rule('wq.out', 14)), lt.dt) end,$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a_down: public.tx_rows(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$coalesce(nullif(q.data->>'subj', ''), 'طلب منسق'), q.dt, coalesce(q.status, 'جديد'), ow.assignee, sla_at((select sla_rule('req.reply', 3)), q.dt),$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text := $x$      from X x join Q q on q.data->>'doc' = x.ano where x.ano is not null and q.id is distinct from x.rq
    -- كتاب الطلب المرسل قبل وصول رده (private.req_letters_link): من الطلب إلى كتابه، ومن الكتاب إلى طلبه
    union all select x.ref, 'request', q.id::text, 'طلب منسق ط-' || coalesce(q.no::text, ''), 'مؤكد', 'كتاب هذا الطلب'
      from Q q cross join lateral jsonb_array_elements(case when jsonb_typeof(q.data->'letters') = 'array' then q.data->'letters' else '[]' end) t join X x on x.wid = t->>'id'
    union all select x.ref, 'wq', v.id, coalesce(v.kind, 'كتاب') || ' ' || coalesce(v.no, ''), 'مؤكد', 'كتاب هذا الطلب'
      from X x join Q q on x.src = 'request' and q.id = x.rq cross join lateral jsonb_array_elements(case when jsonb_typeof(q.data->'letters') = 'array' then q.data->'letters' else '[]' end) t join W v on v.id = t->>'id'
$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v757a_down: public.tx_rows(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$      from X x join Q q on q.data->>'doc' = x.ano where x.ano is not null and q.id is distinct from x.rq
$x$); end $do$;
drop function private.req_letters_tick(); drop function private.req_letters_link(); drop function private.req_act_in(text, jsonb, boolean); drop function private.pa_plain_ok(text, text, text); drop function private.req_act_sig(jsonb);
update public.requests set data = data - 'letters' where data ? 'letters';
