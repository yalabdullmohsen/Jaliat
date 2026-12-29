-- v831b (مراجعة هندسية، 29/12/2026): النشاط المؤجل أو الذي ألغاه موظف لا يُنشأ من جديد تلقائيًا، وتاريخ لا وجود له (31/06) لا يوقف المعالجة،
-- وتصريحان لنشاط واحد لا يصدران معًا، وحارس الأداء لا يغلق تنبيه دالة معطلة.

-- 1) التواريخ: ما لا وجود له في التقويم = فارغ، لا خطأ يُسقط الشاشة أو الدورة
create or replace function private.iso_date(p text) returns date language sql immutable set search_path to 'pg_catalog'
as $function$ select case when p ~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$' and left(p, 4) <> '0000' then case when right(p, 2)::int <= extract(day from make_date(left(p, 4)::int, substr(p, 6, 2)::int, 1) + interval '1 month -1 day') then p::date end end $function$;
create or replace function private.dmy(p text) returns date language sql immutable set search_path to 'pg_catalog'
as $function$ select private.iso_date(m[3] || '-' || lpad(m[2], 2, '0') || '-' || lpad(m[1], 2, '0')) from regexp_match(p, '^\s*(\d{1,2})/(\d{1,2})/(\d{4})\s*$') m $function$;
revoke all on function private.dmy(text) from public, anon, authenticated;
create or replace function public.permit_wq_date(t text) returns date language sql immutable set search_path to 'public', 'extensions', 'pg_temp'
as $function$
  select case when x[3]::int > 0 and x[2]::int between 1 and 12 then case when x[1]::int between 1 and extract(day from make_date(x[3]::int, x[2]::int, 1) + interval '1 month -1 day') then make_date(x[3]::int, x[2]::int, x[1]::int) end end from (select regexp_match(t, '(\d{2})/(\d{2})/(\d{4})') x) q $function$;   -- مكتفية بنفسها: تُستدعى بأدوار لا تصل إلى private

select private.fn_patch('private.permit_auto_reply(text,text,uuid)', $a$s := to_date(m[1], 'DD/MM/YYYY'); e := to_date(m[2], 'DD/MM/YYYY');$a$, $b$s := private.dmy(m[1]); e := private.dmy(m[2]); if s is null or e is null then why0 := coalesce(why0, 'في كتابنا تاريخ لا وجود له، راجعه ثم أصدر يدويًا'); end if;   -- v831b$b$);
select private.fn_patch('private.permit_auto_reply(text,text,uuid)', $a$if m2 is not null then re_ := to_date(m2[2], 'DD/MM/YYYY');$a$, $b$if m2 is not null then re_ := private.dmy(m2[2]); if re_ is null then why0 := coalesce(why0, 'في رد الجهة تاريخ لا وجود له، راجعه ثم أصدر يدويًا'); end if;$b$);
select private.fn_patch('private.permit_auto_reply(text,text,uuid)', $a$if m2 is not null then re_ := (to_date(m2[1], 'DD/MM/YYYY') + interval '6 months')::date - 1; end if; end if;$a$, $b$if m2 is not null then re_ := (private.dmy(m2[1]) + interval '6 months')::date - 1; if re_ is null then why0 := coalesce(why0, 'في رد الجهة تاريخ لا وجود له، راجعه ثم أصدر يدويًا'); end if; end if; end if;$b$);
select private.fn_patch('private.permit_auto_reply(text,text,uuid)', $a$s := make_date(m3[3]::int, m3[2]::int, m3[1]::int); e := s; if s < t then$a$, $b$s := private.dmy(m3[1] || '/' || m3[2] || '/' || m3[3]); e := s; if s is null then why := coalesce(why, 'تاريخ المحاضرة في كتابنا لا وجود له، راجعه'); elsif s < t then$b$);

-- 2) نشاط ألغاه موظف وكتابه نفسه وصلت موافقته: للموظف، ولا يُنشأ بدلًا عنه نشاط جديد وتصريح
select private.fn_patch('private.permit_auto_reply(text,text,uuid)', $a$    if a.id is null and ra is not null and coalesce(why, '') = '' then
$a$, $b$    if a.id is null and ra is not null and coalesce(why, '') = '' and p_by is null then   -- v831b
      select x.data->>'n' into other from public.acts x left join public.mosques_n q on q.dept = x.dept and q.id = x.data->>'mosque' where x.dept = dp and x.data->>'doc' in (l.no, w.no, ren) and x.data->>'status' = 'ملغى'
        and (private.pa_match(r.seg, x.data->>'lect', q.name, private.pa_int_days(x.data), x.data->>'time') or x.data->>'mosque' = ra->>'mid' and private.lect_key(x.data->>'lect') = private.lect_key(ra->>'lect') and private.pa_int_days(x.data) && private.pa_int_days(ra)
          and (private.time_meets(regexp_replace(x.data->>'time', '^.*،', ''), ra->>'time') or not (coalesce(x.data->>'time', '') ~ 'فجر|ظهر|عصر|مغرب|عشاء|جمعة' and coalesce(ra->>'time', '') ~ 'فجر|ظهر|عصر|مغرب|عشاء|جمعة'))) limit 1;   -- درسه الآخر في اليوم نفسه بوقت آخر لا يُمنع
      if found then why := 'ألغى موظف هذا النشاط' || coalesce(' (رقم ' || other || ')', '') || '، فلا يُعاد وحده'; can := true; end if; end if;
    if a.id is null and ra is not null and coalesce(why, '') = '' then
$b$);

-- 3) النشاط المؤجل للمحاضر نفسه: للموظف. والمؤجل لمحاضر آخر لا يحجز الموعد (قرار يوسف 29/12/2026: أُوقف درس فصدر غيره في وقته)
select private.fn_patch('private.pa_row_read(text,text,text,text,jsonb)', $a$private.pa_int_days(a.data) xd, regexp_replace(a.data->>'time', '^.*،', '') xt$a$, $b$private.pa_int_days(a.data) xd, regexp_replace(a.data->>'time', '^.*،', '') xt, a.data->>'status' xs$b$);
select private.fn_patch('private.pa_row_read(text,text,text,text,jsonb)', $a$where a.dept = p_dept and a.data->>'mosque' = q.id and a.data->>'status' = 'مجدول' and private.pa_int_days(a.data) && ds$a$, $b$where a.dept = p_dept and a.data->>'mosque' = q.id and a.data->>'status' in ('مجدول', 'مؤجل') and private.pa_int_days(a.data) && ds$b$);
select private.fn_patch('private.pa_row_read(text,text,text,text,jsonb)', $a$    if x.me then return jsonb_build_object('act', x.id); end if;$a$, $b$    if x.xs = 'مؤجل' then if x.me or x.sl then return jsonb_build_object('why', 'النشاط ' || x.n || ' مؤجل. أعده إلى «مجدول» إن عاد، ثم أصدر'); end if; continue; end if;   -- v831b
    if x.me then return jsonb_build_object('act', x.id); end if;$b$);

-- 4) تصريحان في اللحظة نفسها للنشاط نفسه: الثاني ينتظر الأول ثم يُرفض
select private.fn_patch('public.permit_excluded_guard()', $a$  if new.act_id is null then return new; end if;
$a$, $b$  if new.act_id is null then return new; end if;
  if tg_op = 'INSERT' then perform pg_advisory_xact_lock(hashtext('permit_act:' || new.act_id)); end if;   -- v831b
$b$);

-- 5) تذكير التجديد لا يصل لموافقة كل أنشطتها ملغاة أو مؤجلة، ودرس ملغى لا يُطلب تجديده من البوابة، ولا تنبيه بيانات ناقصة لمؤجل
select private.fn_patch('public.jln_portal_expiry_push()', $a$and pa_renew_req(x.no) is null loop$a$, $b$and pa_renew_req(x.no) is null
     and not (exists (select 1 from acts g where g.dept = public.cur_dept() and g.data->>'doc' = x.no) and not exists (select 1 from acts g where g.dept = public.cur_dept() and g.data->>'doc' = x.no and coalesce(g.data->>'status', '') not in ('ملغى', 'مؤجل'))) loop$b$);
select private.fn_patch('private.approval_rows(text,text,text)', $a$tm from l, private.pa_rows(l.body) z),$a$, $b$tm from l, private.pa_rows(l.body) z
   where not exists (select 1 from public.acts c join public.mosques_n cm on cm.dept = c.dept and cm.id = c.data->>'mosque' where c.dept = p_dept and c.data->>'doc' = p_no and c.data->>'status' = 'ملغى' and private.pa_match(z.seg, c.data->>'lect', cm.name, private.pa_int_days(c.data), c.data->>'time'))),$b$);
-- كتاب كل دروسه ملغاة: موافقة بلا دروس ولا تجديد، لا «غير مقروء» فيعود زر التجديد في البوابة
select private.fn_patch('private.approval_rows(text,text,text)', $a$'acts', jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', 'L' || n, 'type', 'درس ديني', 'mosque', nm, 'area', area, 'gov', gov, 'days', to_jsonb(ds),
     'time', tm, 'due', by_act is null, 'by', by_act, 'pno', pno, 'pu', pu, 'until', coalesce(pu, (select e from dc)))) order by n),$a$, $b$'acts', coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', 'L' || n, 'type', 'درس ديني', 'mosque', nm, 'area', area, 'gov', gov, 'days', to_jsonb(ds),
     'time', tm, 'due', by_act is null, 'by', by_act, 'pno', pno, 'pu', pu, 'until', coalesce(pu, (select e from dc)))) order by n), '[]'),$b$);
select private.fn_patch('private.approval_rows(text,text,text)', $a$'due', bool_or(by_act is null) and$a$, $b$'due', coalesce(bool_or(by_act is null), false) and$b$);
select private.fn_patch('private.approval_rows(text,text,text)', $a$from g having count(*) > 0 and bool_and(nm is not null and cardinality(ds) > 0)$a$, $b$from g having case when count(*) = 0 then exists (select 1 from l, private.pa_rows(l.body)) else bool_and(nm is not null and cardinality(ds) > 0) end$b$);
select private.fn_patch('public.permit_check_act(text)', $a$in ('ملغى', 'مكتمل', 'منتهٍ')$a$, $b$in ('ملغى', 'مكتمل', 'منتهٍ', 'مؤجل')$b$);

-- 6) حارس الأداء: الدالة المعطلة أو التي قطعها حد الوقت تنبيه مفتوح، لا «سليمة»
select private.fn_patch('private.perf_watch()', $a$exception when others then best := 0;$a$, $b$exception when query_canceled or others then best := -1;$b$);
select private.fn_patch('private.perf_watch()', $a$    if best > r.lim then
$a$, $b$    if best < 0 then
      insert into public.health_events(key, source, severity, message, action) values ('perf:' || r.k, 'الأداء', 'حرج', r.k || ' تعطلت: ' || (o->>(r.k || '_err')), 'شغّل الدالة وحدها وأصلح الخطأ')
        on conflict (key) do update set last_seen = now(), hits = public.health_events.hits + 1, severity = excluded.severity, message = excluded.message, action = excluded.action, status = 'مفتوح', closed_at = null;
    elsif best > r.lim then
$b$);

-- فهرس مفتاح أجنبي على جدول يكبر مع كل إشعار بوابة
do $$ begin if to_regclass('private.portal_notice_reads') is not null then create index if not exists portal_notice_reads_notice_idx on private.portal_notice_reads(notice_id); end if; end $$;
