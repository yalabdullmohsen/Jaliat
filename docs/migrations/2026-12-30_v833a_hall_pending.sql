-- v833a (أمر يوسف 30/12/2026): حجز المسرح والقاعات منفصل عن الكتب، واعتماده بضغطة.
-- اقتراحات booking_sync كانت تتكرر للكتاب ورده، ولا يظهر منها للموظف إلا نص عام داخل «صفحة المعاملة». هنا بند واحد لكل طلب بموعده وجاليته وتعارضه.
-- القراءة لا تغيّر شيئًا، والقرار يمر كله بـwqx_review_decide (الصلاحية والقيد والسجل كما هي).
create or replace function public.wq_hall_pending() returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public'
as $function$
declare c record; t date := (now() at time zone 'Asia/Kuwait')::date; o jsonb;
begin
  select * into c from public.wqx_ctx(true);
  if c.dept <> 'com_m' then return '[]'; end if;
  with x as (
    select r.id, w.id wid, w.dir, w.no wno, w.doc_date, coalesce(p.id, w.id) rid, coalesce(p.no, w.no) rno, coalesce(p.subj, w.subj) subj, coalesce(p.dept, w.dept) dept,
           s->>'to' st, s->>'hall' hall, (s->>'day')::date d, (s->>'t_from')::time tf, (s->>'t_to')::time tt
      from public.wqx_review r join public.watheqa_docs w on w.id = r.doc_id and w.dept = r.dept
      left join public.watheqa_docs p on p.id = w.parent and p.dept = w.dept and w.dir = 'in', jsonb_array_elements(case when jsonb_typeof(r.payload->'changes') = 'array' then r.payload->'changes' else '[]' end) s
     where r.kind = 'booking_sync' and r.state = 'open' and r.dept = c.dept and (s->>'day')::date >= t),
  g as (
    select rid, st, min(rno) rno, min(subj) subj, min(dept) dept, jsonb_agg(distinct id) ids, max(wid) filter (where dir = 'in') reply, max(wno) filter (where dir = 'in') reply_no,
           jsonb_agg(distinct jsonb_build_object('hall', hall, 'day', d, 'from', to_char(tf, 'HH24:MI'), 'to', to_char(tt, 'HH24:MI'))) slots
      from x group by rid, st)
  select coalesce(jsonb_agg(jsonb_build_object('ids', g.ids, 'to', g.st, 'req', g.rid, 'no', g.rno, 'reply', g.reply, 'reply_no', g.reply_no, 'subj', g.subj, 'slots', g.slots,
           'comm', private.letter_comm(g.dept, to_jsonb(array_remove(array[g.rno, g.reply_no], null))),
           'clash', (select jsonb_agg(distinct jsonb_build_object('id', b.id, 't', coalesce(nullif(b.data->>'comm', ''), b.data->>'title', 'حجز آخر'))) from public.bookings b, jsonb_array_elements(g.slots) s
                      where g.st = 'مؤكد' and b.dept = g.dept and b.status in ('مؤكد', 'مبدئي') and b.hall = s->>'hall' and b.day = (s->>'day')::date and b.t_from < (s->>'to')::time and b.t_to > (s->>'from')::time
                        and b.data->>'watheqa_no' is distinct from substring(g.rno from '^\d{4}-\d{4}'))) order by g.slots->0->>'day', g.rno), '[]') into o
    from g
   -- ما طُبّق فعلًا من الطلب نفسه لا يُعرض
   where exists (select 1 from jsonb_array_elements(g.slots) s where not exists (select 1 from public.bookings b where b.dept = g.dept and b.data->>'src' = 'watheqa' and b.data->>'watheqa_no' = substring(g.rno from '^\d{4}-\d{4}')
                  and b.hall = s->>'hall' and b.day = (s->>'day')::date and b.t_from = (s->>'from')::time and b.t_to = (s->>'to')::time and b.status = g.st));
  return o;
end $function$;

create or replace function public.wq_hall_decide(p_ids bigint[], p_accept boolean) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public'
as $function$
declare c record; i bigint; r jsonb; hall text; n int := 0; root text; bk uuid;
begin
  select * into c from public.wqx_ctx(true);
  if coalesce(cardinality(p_ids), 0) not between 1 and 20 then raise exception 'بنود غير صالحة' using errcode = '22023'; end if;
  -- الرد قبل كتابنا: نتيجته هي نتيجة الحجز، والبند الثاني للطلب نفسه يُغلق معه
  for i in select v.id from public.wqx_review v join public.watheqa_docs w on w.id = v.doc_id where v.id = any (p_ids) and v.kind = 'booking_sync' and v.dept = c.dept and v.state = 'open' order by (w.dir = 'in') desc, v.id loop
    r := public.wqx_review_decide(i, p_accept, null, null); n := n + 1;
    if hall is null or hall = 'request' then hall := r->>'hall'; end if;
    root := coalesce(root, (select substring(w.no from '^\d{4}-\d{4}') from public.wqx_review v join public.watheqa_docs w on w.id = v.doc_id where v.id = i)); end loop;
  if n = 0 then raise exception 'غير موجود أو محسوم' using errcode = 'P0002'; end if;
  if p_accept then select b.id into bk from public.bookings b where b.dept = c.dept and b.data->>'src' = 'watheqa' and b.data->>'watheqa_no' = root and b.status = 'مؤكد' and coalesce(b.data->>'comm', '') = '' order by b.created_at desc limit 1; end if;
  return jsonb_build_object('ok', true, 'n', n, 'hall', hall, 'no_comm', bk);
end $function$;
revoke all on function public.wq_hall_pending(), public.wq_hall_decide(bigint[], boolean) from public, anon;
grant execute on function public.wq_hall_pending(), public.wq_hall_decide(bigint[], boolean) to authenticated;
