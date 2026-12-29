-- تراجع v808a: يعيد نصوص الدوال كما كانت. قيود «الموافقات» التي ضُمّت تحمل أصلها في was
do $do$ declare d text := pg_get_functiondef('private.req_letters_link()'::regprocedure); a text := $x$    -- كل نشاط في الطلب له كتاب أُرسل للإدارة: الطلب استُلم وصار «بانتظار الموافقة»، ولو لم يضغط الموظف الزر.
    -- مرة واحدة: ما أعاده الموظف بعدها يبقى كما قرر، وما استثنته الجهة أو صدر تصريحه لا يُنقل
    wt := r.status in ('جديد', 'قيد المراجعة') and jsonb_array_length(r.data->'acts') > 0 and not exists (select 1 from generate_series(1, jsonb_array_length(r.data->'acts')) g where not m ? g::text or m->(g::text) ? 'cut')
      and coalesce(jsonb_typeof(r.data->'done'), 'null') = 'null' and jsonb_path_exists(o, '$[*].cut') is not true and not exists (select 1 from public.permit_auto z where z.state in ('issued', 'skipped') and z.letter_id in (select y->>'id' from jsonb_array_elements(o) y) and private.pa_cmp(z.detail->>'lect') in (select private.pa_cmp(y->>'lect') from jsonb_array_elements(r.data->'acts') y));
    if wt or o <> coalesce(r.data->'letters', '[]') then update public.requests q set status = case when wt then 'بانتظار الموافقة' else q.status end, updated_at = case when wt then now() else q.updated_at end,
        data = q.data || jsonb_build_object('letters', o) || case when wt then jsonb_build_object('ack', coalesce(nullif(q.data->'ack', 'null'), jsonb_build_object('at', now(), 'via', 'letter')), 'done', coalesce(nullif(q.data->'done', 'null'), jsonb_build_object('at', now(), 'via', 'letter'))) || case when btrim(coalesce(q.data->>'reply', '')) in ('', 'تم استلام طلبكم، وجاري عمل اللازم.') then jsonb_build_object('reply', 'تم اتخاذ اللازم ورُفع طلبكم للموافقة، وسيصلكم إشعار عند صدورها.') else '{}' end else '{}' end
      where q.id = r.id and q.status = r.status; n := n + 1; end if;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: private.req_letters_link() ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$    if o <> coalesce(r.data->'letters', '[]') then update public.requests q set data = q.data || jsonb_build_object('letters', o) where q.id = r.id; n := n + 1; end if;$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.req_letters_link()'::regprocedure); a text := $x$(q.created_at at time zone 'Asia/Kuwait')::date cd, q.status, q.data from$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: private.req_letters_link() ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$(q.created_at at time zone 'Asia/Kuwait')::date cd, q.data from$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.req_letters_link()'::regprocedure); a text := $x$declare r record; wt boolean; n int := 0;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: private.req_letters_link() ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$declare r record; n int := 0;$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$        update public.refs f set data = jsonb_set(f.data, '{list}', private.docs_put(f.data->'list', dp, w.no, jsonb_build_object('no', l.no, 'date', rd::text, 'subj', 'موافقة ' || coalesce(nullif(a.data->>'type', ''), 'درس ديني') || '، ' || coalesce(a.data->>'comm', ''), 'comm', coalesce(a.data->>'comm', ''), 'start', s::text, 'end', e::text, 'notes', 'رد ' || w.no || case when ren is not null then '، تجديد ' || ren else '' end)))$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$        update public.refs f set data = jsonb_set(f.data, '{list}', (f.data->'list') || jsonb_build_array(jsonb_build_object('no', l.no, 'date', rd::text, 'subj', 'موافقة ' || coalesce(nullif(a.data->>'type', ''), 'درس ديني') || '، ' || coalesce(a.data->>'comm', ''), 'comm', coalesce(a.data->>'comm', ''), 'start', s::text, 'end', e::text, 'notes', 'رد ' || w.no || case when ren is not null then '، تجديد ' || ren else '' end)))$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$where x.id = k and private.act_day(x.dept, x.data) is not null and private.act_day(x.dept, x.data) is distinct from wn->>'date')$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$where x.id = k and x.data->>'start' = x.data->>'end' and x.data->>'end' is distinct from wn->>'date')$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$and not (wn is not null and private.act_day(x.dept, x.data) is not null and private.act_day(x.dept, x.data) is distinct from wn->>'date')$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$and not (wn is not null and x.data->>'start' = x.data->>'end' and x.data->>'end' is distinct from wn->>'date')$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$  -- «صالح لمدة ستة أشهر من تاريخ صدوره»: نهاية موافقة الجهة ستة أشهر من تاريخ ردها، ولو طلبنا أبعد
  if re_ is null and rd is not null and private.pa_cmp(w.body) ~ 'ستهاشهرمنتاريخصدور' then re_ := (rd + interval '6 months')::date - 1; end if;
  -- مدة الجهة أقصر من طلبنا: يصدر التصريح إلى نهاية موافقتها هي$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$  -- مدة الجهة أقصر من طلبنا: يصدر التصريح إلى نهاية موافقتها هي$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.permit_read(text,jsonb,text)'::regprocedure); a text := $x$when '1' then case when not ex and private.pa_exact_ok(p_body, p_rows) then 'ok' else 'unclear' end else 'unlisted' end;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: public.permit_read(text,jsonb,text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$when '1' then 'unclear' else 'unlisted' end;$x$); end $do$;
drop function if exists private.act_day(text, jsonb);
drop function if exists private.pa_exact_ok(text, jsonb);
drop function if exists private.docs_put(jsonb, text, text, jsonb);
