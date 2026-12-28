-- v808a (أمر يوسف 29/12/2026): موافقة نقل ردها جدولنا بنص معروف كله تصدر وحدها (2612-5377)، والنشاط بلا تاريخ لا يُعدّ «ليوم واحد» فيسقط (2612-5375)،
-- والموافقة سجل واحد برقم كتابنا، والطلب الذي أُرسل كتابه ينتقل مرة إلى «بانتظار الموافقة» وحده.
-- نشاط ليوم واحد: تاريخه، من النشاط نفسه أو من موافقته حين تكون خانتاه فارغتين. وما عداه null
create or replace function private.act_day(p_dept text, p_act jsonb) returns text language sql stable set search_path to 'pg_catalog', 'public' as $f$
  select case when v.s = v.e then v.e end from (select coalesce(nullif(p_act->>'start', ''), nullif(d.x->>'start', '')) s, coalesce(nullif(p_act->>'end', ''), nullif(d.x->>'end', '')) e
    from (select 1) one left join lateral (select x from public.refs f, jsonb_array_elements(f.data->'list') x where f.id = private.ref_id(p_dept, 'docs') and x->>'no' = p_act->>'doc' limit 1) d on true) v $f$;
-- الرد كله نص معروف وجدوله هو جدول كتابنا بكل صفوفه حرفًا بحرف. أي كلمة زائدة قبل الجدول أو بعده قد تكون شرطًا أو استثناء، فيعود للقراءة
create or replace function private.pa_exact_ok(p_body text, p_rows jsonb) returns boolean language plpgsql immutable set search_path to 'pg_catalog', 'public' as $f$
declare m text[]; r text;
begin
  m := regexp_match(private.pa_cmp(p_body), '^(?:السلامعليكمورحمهاللهوبركاته)?(?:بالاشارهاليالموضوعاعلاه)?(?:نعلمكم|نفيدكم|نحيطكمعلما)بان(?:الاداره|ه)?لامانع(?:لديها|لدينا)?مناقامه(?:درس|دروس|الدرس|الدروس)(?:ديني|دينيه|الديني|الدينيه)(?:للجاليه(?:الهنديه|البنغلاديشيه|البنغاليه|الباكستانيه|الارديه|الاورديه|الاردويه|المليباريه|التامليه|التاميليه|الفلبينيه|النيباليه|السريلانكيه|الاندونيسيه|الاثيوبيه))?وفقاللجدولالتالي(?:م)?اسمالشيخالبرنامجالمسجدالمنطقهالمحافظهاليومالوقت(1.*)$');
  if m is null then return false; end if;
  select string_agg((e->>'n') || (e->>'seg'), '' order by (e->>'n')::int) into r from jsonb_array_elements(p_rows) e;
  return coalesce(left(m[1], length(r)) = r and substr(m[1], length(r) + 1) ~ '^(?:علماانهذاالتصريحصالحلمدهستهاشهرمنتاريخصدوره)?(?:معضرورهالالتزامبادابالمسجدوعدممخالفهميثاقالمسجد)?(?:ويعتبرهذاالتصريحملغيااذالمتبداالجههبعملهاخلالشهرين)?(?:وتفضلوابقبولفائقالاحترام(?:والتقدير)?)?$', false);
end $f$;
-- سجل الموافقات: ما سجّله الموظف برقم الرد يصير قيد كتابنا نفسه بمدة التصريح، وبياناته السابقة محفوظة فيه (was)، فلا تتكرر الموافقة. وما يُشار إليه برقمه يبقى كما هو
create or replace function private.docs_put(p_list jsonb, p_dept text, p_reply text, p_new jsonb) returns jsonb language sql stable set search_path to 'pg_catalog', 'public' as $f$
  with u as (select p_reply is distinct from p_new->>'no' and exists (select 1 from jsonb_array_elements(p_list) x where x->>'no' = p_reply)
      and not exists (select 1 from public.acts y where y.dept = p_dept and y.data->>'doc' = p_reply) and not exists (select 1 from public.requests q where q.dept = p_dept and q.data->>'doc' = p_reply)
      and not exists (select 1 from public.permits z where z.dept = p_dept and z.data->'book'->>'no' = p_reply) and not exists (select 1 from public.watheqa_docs w where w.dept = p_dept and w.dir = 'out' and w.subj ~ ('تجديد[^0-9]{0,60}' || p_reply)) ok)
  select case when u.ok then (select jsonb_agg(case when x->>'no' = p_reply then x || jsonb_build_object('no', p_new->'no', 'start', p_new->'start', 'end', p_new->'end', 'was', x - 'was') else x end order by o) from jsonb_array_elements(p_list) with ordinality z(x, o)) else p_list || jsonb_build_array(p_new) end from u $f$;
revoke all on function private.act_day(text, jsonb), private.pa_exact_ok(text, jsonb), private.docs_put(jsonb, text, text, jsonb) from public, anon, authenticated;
do $do$ declare d text := pg_get_functiondef('public.permit_read(text,jsonb,text)'::regprocedure); a text := $x$when '1' then 'unclear' else 'unlisted' end;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: public.permit_read(text,jsonb,text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$when '1' then case when not ex and private.pa_exact_ok(p_body, p_rows) then 'ok' else 'unclear' end else 'unlisted' end;$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$  -- مدة الجهة أقصر من طلبنا: يصدر التصريح إلى نهاية موافقتها هي$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$  -- «صالح لمدة ستة أشهر من تاريخ صدوره»: نهاية موافقة الجهة ستة أشهر من تاريخ ردها، ولو طلبنا أبعد
  if re_ is null and rd is not null and private.pa_cmp(w.body) ~ 'ستهاشهرمنتاريخصدور' then re_ := (rd + interval '6 months')::date - 1; end if;
  -- مدة الجهة أقصر من طلبنا: يصدر التصريح إلى نهاية موافقتها هي$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$and not (wn is not null and x.data->>'start' = x.data->>'end' and x.data->>'end' is distinct from wn->>'date')$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$and not (wn is not null and private.act_day(x.dept, x.data) is not null and private.act_day(x.dept, x.data) is distinct from wn->>'date')$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$where x.id = k and x.data->>'start' = x.data->>'end' and x.data->>'end' is distinct from wn->>'date')$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$where x.id = k and private.act_day(x.dept, x.data) is not null and private.act_day(x.dept, x.data) is distinct from wn->>'date')$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$        update public.refs f set data = jsonb_set(f.data, '{list}', (f.data->'list') || jsonb_build_array(jsonb_build_object('no', l.no, 'date', rd::text, 'subj', 'موافقة ' || coalesce(nullif(a.data->>'type', ''), 'درس ديني') || '، ' || coalesce(a.data->>'comm', ''), 'comm', coalesce(a.data->>'comm', ''), 'start', s::text, 'end', e::text, 'notes', 'رد ' || w.no || case when ren is not null then '، تجديد ' || ren else '' end)))$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$        update public.refs f set data = jsonb_set(f.data, '{list}', private.docs_put(f.data->'list', dp, w.no, jsonb_build_object('no', l.no, 'date', rd::text, 'subj', 'موافقة ' || coalesce(nullif(a.data->>'type', ''), 'درس ديني') || '، ' || coalesce(a.data->>'comm', ''), 'comm', coalesce(a.data->>'comm', ''), 'start', s::text, 'end', e::text, 'notes', 'رد ' || w.no || case when ren is not null then '، تجديد ' || ren else '' end)))$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.req_letters_link()'::regprocedure); a text := $x$declare r record; n int := 0;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: private.req_letters_link() ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$declare r record; wt boolean; n int := 0;$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.req_letters_link()'::regprocedure); a text := $x$(q.created_at at time zone 'Asia/Kuwait')::date cd, q.data from$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: private.req_letters_link() ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$(q.created_at at time zone 'Asia/Kuwait')::date cd, q.status, q.data from$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.req_letters_link()'::regprocedure); a text := $x$    if o <> coalesce(r.data->'letters', '[]') then update public.requests q set data = q.data || jsonb_build_object('letters', o) where q.id = r.id; n := n + 1; end if;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v808a: private.req_letters_link() ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$    -- كل نشاط في الطلب له كتاب أُرسل للإدارة: الطلب استُلم وصار «بانتظار الموافقة»، ولو لم يضغط الموظف الزر.
    -- مرة واحدة: ما أعاده الموظف بعدها يبقى كما قرر، وما استثنته الجهة أو صدر تصريحه لا يُنقل
    wt := r.status in ('جديد', 'قيد المراجعة') and jsonb_array_length(r.data->'acts') > 0 and not exists (select 1 from generate_series(1, jsonb_array_length(r.data->'acts')) g where not m ? g::text or m->(g::text) ? 'cut')
      and coalesce(jsonb_typeof(r.data->'done'), 'null') = 'null' and jsonb_path_exists(o, '$[*].cut') is not true and not exists (select 1 from public.permit_auto z where z.state in ('issued', 'skipped') and z.letter_id in (select y->>'id' from jsonb_array_elements(o) y) and private.pa_cmp(z.detail->>'lect') in (select private.pa_cmp(y->>'lect') from jsonb_array_elements(r.data->'acts') y));
    if wt or o <> coalesce(r.data->'letters', '[]') then update public.requests q set status = case when wt then 'بانتظار الموافقة' else q.status end, updated_at = case when wt then now() else q.updated_at end,
        data = q.data || jsonb_build_object('letters', o) || case when wt then jsonb_build_object('ack', coalesce(nullif(q.data->'ack', 'null'), jsonb_build_object('at', now(), 'via', 'letter')), 'done', coalesce(nullif(q.data->'done', 'null'), jsonb_build_object('at', now(), 'via', 'letter'))) || case when btrim(coalesce(q.data->>'reply', '')) in ('', 'تم استلام طلبكم، وجاري عمل اللازم.') then jsonb_build_object('reply', 'تم اتخاذ اللازم ورُفع طلبكم للموافقة، وسيصلكم إشعار عند صدورها.') else '{}' end else '{}' end
      where q.id = r.id and q.status = r.status; n := n + 1; end if;$x$); end $do$;
