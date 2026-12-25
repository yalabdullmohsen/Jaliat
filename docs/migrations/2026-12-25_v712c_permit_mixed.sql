-- v712c (أمر المالك 25/12/2026): الرد المختلط لا يُستبعد قبل تحليله، والطلب يكتمل بنتيجة كل نشاط لا بعدد التصاريح.

-- 1) رد فيه موافقة صريحة واعتذار معًا، والاعتذار غير محدد الدرس: كان يُصنَّف «رفض» فلا يصل إلى المحرك ولا إلى مراجعة موظف.
create or replace function public.wq_mixed(p_body text) returns boolean language sql immutable security definer set search_path to 'pg_catalog', 'public' as $$
  select coalesce(bool_or(k = 'ok') and bool_or(k in ('no', 'ex')), false) from private.wq_clauses(p_body) $$;
revoke all on function public.wq_mixed(text) from public, anon; grant execute on function public.wq_mixed(text) to authenticated, service_role;
select private.fn_patch('public.wq_kind_of(text,text,text,text,text,boolean,text)'::regprocedure, 'عدم إمكان|عدم امكان|لا يمكن|رفض'' then ''رفض''', 'عدم إمكان|عدم امكان|لا يمكن|رفض'' and not public.wq_mixed(p_body) then ''رفض''');
select private.fn_patch('public.permit_auto_run()'::regprocedure, 'w.dir = ''in'' and w.kind = ''موافقة'' and w.parent is not null', 'w.dir = ''in'' and w.parent is not null and (w.kind = ''موافقة'' or w.kind in (''رد'', ''رفض'') and public.wq_mixed(w.body))');
-- الردود المختلطة السابقة على كتبنا تُصحَّح تسميتها وحدها (لا اعتماد ولا نص يتغير)
update public.watheqa_docs set kind = 'رد' where dir = 'in' and kind = 'رفض' and public.wq_mixed(body);

-- 2) نتيجة كل نشاط في الطلب: من سجل الإصدار برقمه في الطلب، ثم من تصريح يطابقه محاضرًا ومسجدًا ويومًا ووقتًا
create or replace function private.req_results(p_req uuid, p_key text default null, p_permit uuid default null) returns jsonb
language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('i', x.o, 'lect', x.a ->> 'lect', 'mosque', x.a ->> 'mosRaw',
           'st', case when p.id is not null then 'issued' when g.state in ('excluded', 'dismissed', 'review', 'waiting') then g.state else 'none' end,
           'permit', p.id, 'no', p.no, 'why', case when p.id is null then nullif(g.reason, '') end)) order by x.o), '[]')
    from public.requests r
    cross join lateral jsonb_array_elements(case when jsonb_typeof(r.data -> 'acts') = 'array' then r.data -> 'acts' else '[]' end) with ordinality x(a, o)
    left join lateral (select z.* from public.permit_auto z where z.act_key = 'req:' || r.id || ':' || x.o order by (z.state = 'issued') desc, z.updated_at desc limit 1) g on true
    left join lateral (select q.id, q.no from public.permits q where not coalesce(q.revoked, false)
        and (q.id = case when p_key = 'req:' || r.id || ':' || x.o then p_permit else g.permit_id end
             or r.data -> 'permits' ? q.id::text and private.req_act_is(q.data, x.a)) order by q.issued_at desc limit 1) p on true
   where r.id = p_req $$;
revoke all on function private.req_results(uuid, text, uuid) from public, anon;
select private.fn_patch('private.permit_auto_reply(text,text,uuid)'::regprocedure, 'jsonb_array_length(rq.data->''permits'') >= jsonb_array_length(rq.data->''acts'')',
  'jsonb_array_length(rq.data->''acts'') > 0 and (select bool_and(z->>''st'' = ''issued'') from jsonb_array_elements(private.req_results(rq.id, k, p.id)) z)');

-- 3) يوم مذكور في جملة الاستثناء كان يجعل الرد «جدولًا»، فتُحال الدروس الموافق عليها كلها إلى المراجعة. اليوم يُحسب من غير جمل الاستثناء
select private.fn_patch('private.permit_auto_reply(text,text,uuid)'::regprocedure, $q$tab := cardinality(private.pa_days(rb)) > 0 or strpos(w.body, '|') > 0;$q$,
  $q$tab := strpos(w.body, '|') > 0 or exists (select 1 from private.pa_rows(w.body)) or cardinality(private.pa_days(private.pa_cmp(coalesce((select string_agg(z.o, ' ') from private.wq_clauses(w.body) z where z.k not in ('no', 'ex')), '')))) > 0;$q$);
-- 4) إعادة قراءة الرد كانت تضيف سطر «له تصريح ساري» بجانب سطر الدرس الصادر نفسه. لكل درس في الكتاب سطر واحد
select private.fn_patch('private.permit_auto_reply(text,text,uuid)'::regprocedure, $q$select state into prevst from public.permit_auto where letter_id = l.id and act_key = k; continue when$q$,
  $q$select state into prevst from public.permit_auto where letter_id = l.id and (act_key = k or r.n > 0 and state = 'issued' and (detail->>'row')::int = r.n) order by (state = 'issued') desc limit 1; continue when$q$);
