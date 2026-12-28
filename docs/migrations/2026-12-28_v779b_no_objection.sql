-- v779b: «ليس لديها مانع» و«تم التجديد» موافقة. كان 17 كتابًا، كلها موافقات مؤكدة في السجل، بنتيجة «غير حاسم»، وما فيه «ما عدا» يُقرأ «موافقة جزئية». التراجع: 2026-12-28_v779b_down.sql
do $do$ declare d text := pg_get_functiondef('public.wqx_rules()'::regprocedure); a text := 'الموافقه علي طلبكم|'; b text := 'الموافقه علي طلبكم|ليس لدي[^ ]* (اي )?مانع|^ *تم التجديد|'; was jsonb; n int; bad int; part int;
begin
  select jsonb_object_agg(id, public.wqx_outcome(body, dir)->>'outcome') into was from public.watheqa_docs where dir = 'in';
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v779b: قاعدة الموافقة غير متوقعة'; end if;
  execute replace(d, a, b);
  select count(*), count(*) filter (where approval is not true or o in ('عدم موافقة', 'غير حاسم')), count(*) filter (where body ~ 'ما ?عدا' and o <> 'موافقة جزئية') into n, bad, part
    from (select w.*, public.wqx_outcome(w.body, w.dir)->>'outcome' o from public.watheqa_docs w where w.dir = 'in') z where o is distinct from was->>id;
  if n <> 17 or bad > 0 or part > 0 then raise exception 'v779b: تغيّر % كتابًا، منها % غير متوقع و% جزئي لم يُعرف', n, bad, part; end if;
  update public.wqx_extract e set outcome = public.wqx_outcome(w.body, w.dir)->>'outcome', confidence = (public.wqx_outcome(w.body, w.dir)->>'confidence')::numeric from public.watheqa_docs w
    where w.id = e.doc_id and w.dir = 'in' and e.outcome = 'غير حاسم' and e.confirmed_outcome is null and was->>w.id = 'غير حاسم' and public.wqx_outcome(w.body, w.dir)->>'outcome' <> 'غير حاسم';
  update public.wqx_review r set state = 'void', note = 'حُسم بالقاعدة: لا مانع لدى الجهة (v779b)' from public.watheqa_docs w where r.kind = 'outcome' and r.state = 'open' and w.id = r.doc_id and public.wqx_outcome(w.body, w.dir)->>'outcome' <> 'غير حاسم';
end $do$;
