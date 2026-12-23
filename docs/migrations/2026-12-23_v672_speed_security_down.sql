grant select, insert, update, delete on public.sig_tmp, public._si_payload to authenticated;
grant execute on function public.wq_is_jaliyat(text, text) to anon;
select private.fn_patch('public.source_conflicts()'::regprocedure,
  'from public.khatib_bank b join (select distinct on (h.dept, btrim(v.c)) h.dept, btrim(v.c) c, h.id, v.nm from public.khatibs h, lateral (values (1, h.data->>''pid'', h.data->>''pri''), (2, h.data->>''bid'', h.data->>''bak'')) v(o, c, nm) where h.dept = any(d) and btrim(v.c) <> '''' order by h.dept, btrim(v.c), v.o, h.id) z on z.dept = b.dept and z.c = btrim(b.cid)',
  'from public.khatib_bank b join lateral (select h.id, v.nm from public.khatibs h, lateral (values (h.data->>''pid'', h.data->>''pri''), (h.data->>''bid'', h.data->>''bak'')) v(c, nm) where h.dept = b.dept and btrim(v.c) = btrim(b.cid) limit 1) z on true');
drop index if exists public.permits_act_until_live;
select private.fn_patch('public.wqx_doc_visible(text)'::regprocedure, '(w.is_kw or public.wq_is_jaliyat(w.subj, w.body))', 'public.wq_is_jaliyat(w.subj, w.body)');
select private.fn_patch('public.wqx_review_pending()'::regprocedure, '(w.is_kw or public.wq_is_jaliyat(w.subj, w.body))', 'public.wq_is_jaliyat(w.subj, w.body)');
select private.fn_patch('public.wqx_health_info()'::regprocedure, '(w.is_kw or public.wq_is_jaliyat(w.subj, w.body))', 'public.wq_is_jaliyat(w.subj, w.body)');
select private.fn_patch('public.wq_refs_known(text)'::regprocedure, 'w.is_kw', 'public.wq_is_jaliyat_kw(w.subj, w.body)');
alter policy "members read watheqa" on public.watheqa_docs using (((select public.my_role()) is not null) and public.wq_is_jaliyat(subj, body));
alter table public.watheqa_docs drop column if exists is_kw;
