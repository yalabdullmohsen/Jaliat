-- v712f (أمر المالك 25/12/2026): مسار المعاملة الواحد. أي سجل (طلب، كتاب، موافقة، نشاط، تصريح، مهمة، حجز) يعرف معاملته برقم واحد ثابت،
-- ومراحلها وما بقي ومن المسؤول. لا جدول جديد: كل شيء مشتق من tx_rows وروابطها، بصلاحيات المستدعي.
create or replace function public.tx_ref_of(p_t text, p_id text) returns text language plpgsql stable security invoker set search_path to 'pg_catalog', 'public' as $$
declare n text; w public.watheqa_docs; r text;
begin
  if public.my_role() is null or coalesce(p_id, '') = '' then return null; end if;
  case p_t
    when 'act' then select data ->> 'doc' into n from public.acts where id = p_id;
    when 'permit' then select a.data ->> 'doc' into n from public.permits p join public.acts a on a.id = p.act_id where p.id::text = p_id;
    when 'request' then select data ->> 'doc' into n from public.requests where id::text = p_id; if not found then return null; end if; r := 'rq:' || p_id;
    when 'doc' then n := p_id;
    when 'booking' then select b.data ->> 'watheqa_no', case when coalesce(b.data ->> 'watheqa_id', '') <> '' then 'wq:' || (b.data ->> 'watheqa_id') end into n, r from public.bookings b where b.id::text = p_id;
    when 'task' then select k.link into n from public.tasks k where k.id::text = p_id;
      return case when n ~ '^#(wq|req|act|permit|doc):' then public.tx_ref_of(case split_part(substr(n, 2), ':', 1) when 'req' then 'request' else split_part(substr(n, 2), ':', 1) end, split_part(substr(n, 2), ':', 2)) end;
    when 'wq' then
      select * into w from public.watheqa_docs where id = p_id; if not found then return null; end if; n := w.no; r := 'wq:' || w.id;
      -- رد على كتابنا: المعاملة هي معاملة الكتاب الأصل
      if w.parent is not null and w.parent <> w.id and not exists (select 1 from public.refs f cross join lateral jsonb_array_elements(f.data -> 'list') e where f.id ~ '(^|:)docs$' and jsonb_typeof(f.data -> 'list') = 'array' and e ->> 'no' = w.no)
        then select v.no, 'wq:' || v.id into n, r from public.watheqa_docs v where v.id = w.parent; if not found then n := w.no; r := 'wq:' || w.id; end if; end if;
    else return null;
  end case;
  if coalesce(n, '') <> '' and exists (select 1 from public.refs f cross join lateral jsonb_array_elements(f.data -> 'list') e where f.id ~ '(^|:)docs$' and jsonb_typeof(f.data -> 'list') = 'array' and e ->> 'no' = n) then return 'ap:' || n; end if;
  return r;
end $$;

create or replace function public.tx_flow(p_t text, p_id text) returns jsonb language plpgsql stable security invoker set search_path to 'pg_catalog', 'public' as $$
declare f text := public.tx_ref_of(p_t, p_id); x record; td date := (now() at time zone 'Asia/Kuwait')::date; q public.requests; rq text; wq text; nact int; nlive int; npm int; ap boolean; st jsonb := '[]'; kd text; no_ text; cur boolean := false;
begin
  if f is null then return null; end if;
  select * into x from public.tx_rows(f) limit 1; if not found then return null; end if;
  ap := x.src = 'approval';
  rq := case when x.src = 'request' then substr(f, 4) else (select e ->> 'id' from jsonb_array_elements(x.links) e where e ->> 't' = 'request' and e ->> 'st' = 'مؤكد' limit 1) end;
  if rq is not null then select * into q from public.requests where id::text = rq; end if; kd := q.data ->> 'kind';
  if x.src = 'request' and kd is not null and kd not in ('جديد', 'تجديد', 'نشاط غير مسجل') then
    st := jsonb_build_array(jsonb_build_object('t', 'request', 'l', kd, 'st', 'done', 'tok', 'req:' || rq, 'at', x.at),
      jsonb_build_object('t', 'decision', 'l', case when q.status in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') then q.status else 'القرار' end, 'st', case when q.status in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') then 'done' else 'now' end, 'at', left(q.data ->> 'decided', 10)),
      jsonb_build_object('t', 'told', 'l', 'إبلاغ المنسق', 'st', case when coalesce(q.data ->> 'reply', '') <> '' or q.status = 'مكتمل' then 'done' else 'wait' end));
  else
    -- كتاب طلبنا إلى الجهة: صادر مرتبط، أو الكتاب نفسه
    select v.id, v.no into wq, no_ from public.watheqa_docs v where v.dir = 'out' and (v.id = x.wid or v.id in (select e ->> 'id' from jsonb_array_elements(x.links) e where e ->> 't' = 'wq' and e ->> 'st' = 'مؤكد') or v.id = (select z.parent from public.watheqa_docs z where z.id = x.wid)) order by v.doc_date limit 1;
    select count(*), count(*) filter (where a.data ->> 'status' = 'مجدول' and (coalesce(a.data ->> 'end', '') = '' or a.data ->> 'end' >= td::text)) into nact, nlive from public.acts a where ap and a.data ->> 'doc' = x.no;
    select count(distinct p.act_id) into npm from public.permits p join public.acts a on a.id = p.act_id where ap and a.data ->> 'doc' = x.no and not coalesce(p.revoked, false) and p.until >= td and a.data ->> 'status' = 'مجدول' and (coalesce(a.data ->> 'end', '') = '' or a.data ->> 'end' >= td::text);
    st := jsonb_build_array(
      jsonb_build_object('t', 'request', 'l', 'طلب المنسق', 'st', case when rq is null then 'none' when q.status = 'مرفوض' then 'stop' when q.status in ('معتمد', 'مكتمل') or ap or wq is not null then 'done' else 'now' end, 'tok', 'req:' || rq, 'at', left(q.data ->> 'date', 10)),
      jsonb_build_object('t', 'wq', 'l', 'كتاب الطلب', 'st', case when wq is not null then 'done' when ap then 'none' else 'wait' end, 'tok', 'wq:' || wq, 'n', no_),
      jsonb_build_object('t', 'approval', 'l', 'الموافقة', 'st', case when ap then 'done' else 'wait' end, 'tok', case when ap then 'doc:' || x.no end, 'n', case when ap then x.no end, 'at', case when ap then x.at end),
      jsonb_build_object('t', 'act', 'l', 'النشاط', 'st', case when nact > 0 then 'done' else 'wait' end, 'n', nullif(nact, 0)),
      jsonb_build_object('t', 'permit', 'l', 'التصريح', 'st', case when nact > 0 and nlive = 0 then 'done' when nlive > 0 and npm >= nlive then 'done' else 'wait' end, 'n', case when nlive > 0 then npm || ' من ' || nlive end));
    if coalesce(q.status, '') <> 'مرفوض' then   -- أول مرحلة ناقصة هي الحالية
      select jsonb_agg(case when e ->> 'st' = 'wait' and i = (select min(j) from jsonb_array_elements(st) with ordinality z(y, j) where y ->> 'st' in ('wait', 'now')) then jsonb_set(e, '{st}', '"now"') else e end order by i) into st from jsonb_array_elements(st) with ordinality t(e, i);
    end if;
  end if;
  return jsonb_build_object('ref', f, 'no', x.no, 'kind', x.kind, 'status', x.status, 'open', x.open, 'next', case when x.open then x.next_step end, 'tok', x.next_tok, 'why', x.why, 'owner', x.owner, 'due', x.due, 'late', x.late, 'steps', st);
end $$;
revoke all on function public.tx_ref_of(text, text), public.tx_flow(text, text) from public, anon;
grant execute on function public.tx_ref_of(text, text), public.tx_flow(text, text) to authenticated;

-- المنسق يرى نتيجة كل درس في طلبه حين تختلف (وافقوا على بعضها): صدر تصريحه، أو لم تشمله الموافقة، أو ما زال ينتظر. بلا أسباب داخلية
-- في req_journey لا في دالة البوابة: دور البوابة لا يصل إلى المخطط الخاص (كُشف في فحص الإنتاج 25/12)
select private.fn_patch('public.req_journey(uuid)'::regprocedure, 'return public.jlm_req_journey($1);', $q$return (select public.jlm_req_journey($1) || case when jsonb_array_length(z) > 1 and exists (select 1 from jsonb_array_elements(z) e where e->>'st' in ('issued', 'excluded'))
    then jsonb_build_object('acts', (select jsonb_agg(jsonb_build_object('lect', e->>'lect', 'mosque', e->>'mosque', 'st', case e->>'st' when 'issued' then 'ok' when 'excluded' then 'no' else 'w' end) order by (e->>'i')::int) from jsonb_array_elements(z) e)) else '{}'::jsonb end from private.req_results($1) z);$q$);
