-- مراجعات وثيقة بالدليل (22/12/2026): ربط مقترح بتشابه الموضوع يُستبعد إذا ناقضه مسجد الرد، والمقترح المكرر لبند قائم يُدمج فيه. لا يُربط كتاب ولا يُعتمد شيء آليًا.
-- يعتمد على private.pa_cmp وpermit_verdict (permit_auto_engine). ومحافظة النشاط الفارغة تُملأ من مسجده؛ المختلفة تبقى للمراجعة.
set local lock_timeout = '4s';
create or replace function public.wqx_review_settle() returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare n int; k int;
begin
  with u as (update public.wqx_review r set state = 'void', decided_at = now(), note = case when w.parent = r.ref then 'محسوم: الكتاب مربوط فعلًا بالكتاب المقترح' else 'محسوم: الكتاب مربوط بمرجعه الصريح، والمقترح غيره' end
      from public.watheqa_docs w where w.id = r.doc_id and r.state = 'open' and r.kind = 'link' and w.parent is not null and w.parent_by in ('ref', 'human', 'thread') returning 1),
  o as (update public.wqx_review r set state = 'void', decided_at = now(), note = 'محسوم: نتيجة الكتاب أكدها موظف'
      where r.state = 'open' and r.kind = 'outcome' and (select e.confirmed_outcome from public.wqx_extract e where e.doc_id = r.doc_id order by e.ver desc limit 1) is not null returning 1)
  select (select count(*) from u) + (select count(*) from o) into n;
  with m as materialized (select dept, private.pa_cmp(name) k from public.mosques_n where length(private.pa_cmp(name)) > 5),
  x as materialized (select r.id, r.dept, r.doc_id, r.ref, private.pa_cmp(d.body) b, private.pa_cmp(p.body) pb from public.wqx_review r join public.watheqa_docs d on d.id = r.doc_id join public.watheqa_docs p on p.id = r.ref where r.state = 'open' and r.kind = 'link'),
  v as (select x.id, case when exists (select 1 from public.wqx_review l where l.kind = 'legacy_match' and l.state = 'open' and l.doc_id = x.doc_id and l.ref = x.ref) then 'مكرر: الاقتراح نفسه في بند مفتوح آخر للكتاب'
      when exists (select 1 from m where m.dept = x.dept and strpos(x.b, m.k) > 0) and exists (select 1 from m where m.dept = x.dept and strpos(x.pb, m.k) > 0) and not exists (select 1 from m where m.dept = x.dept and strpos(x.b, m.k) > 0 and strpos(x.pb, m.k) > 0) then 'مستبعد: مسجد الرد لا يرد في الكتاب المقترح' end why from x)
  update public.wqx_review r set state = 'void', decided_at = now(), note = v.why from v where v.id = r.id and v.why is not null;
  get diagnostics k = row_count; n := n + k;
  -- نتيجة الرد: لا سؤال عن نتيجة في كتاب وارد ليس ردًّا على كتاب لنا، ولا في رد تصنيفه ونصه الصريح متفقان
  update public.wqx_review r set state = 'void', decided_at = now(), note = case when d.kind = 'وارد' then 'محسوم: كتاب وارد وليس ردًّا على طلب منا، فلا نتيجة له' when d.kind = 'موافقة' then 'محسوم: موافقة صريحة في النص' else 'محسوم: اعتذار صريح في النص' end
    from public.watheqa_docs d where d.id = r.doc_id and r.state = 'open' and r.kind = 'outcome'
      and (d.kind = 'وارد' and d.parent is null or d.kind = 'موافقة' and (public.permit_verdict(d.body)->>'ok')::boolean or d.kind = 'رفض' and public.wqx_norm(d.body) ~ '(نعتذر|لا نوافق|عدم الموافق)');
  get diagnostics k = row_count; return n + k;
end $$;
revoke all on function public.wqx_review_settle() from public, anon, authenticated;
update public.acts a set data = a.data || jsonb_build_object('gov', m.gov) from public.mosques_n m where m.dept = a.dept and m.id = a.data->>'mosque' and coalesce(m.gov, '') <> '' and coalesce(a.data->>'gov', '') = '' and a.data->>'status' = 'مجدول';
do $$ begin perform public.wqx_review_settle(); end $$;
