-- v672: (1) تسريع قائمة وثيقة والرادار ومتابعة الدروس بلا تغيير في النتائج، (2) سحب صلاحيات غير لازمة.
-- is_kw نتيجة wq_is_jaliyat_kw محفوظة مع الصف (عمود مولَّد). عند تغيير كلمات الدالة يلزم إعادة توليده:
--   alter table public.watheqa_docs drop column is_kw cascade، ثم إعادة هذه الترقية.
alter table public.watheqa_docs add column if not exists is_kw boolean generated always as (public.wq_is_jaliyat_kw(subj, body)) stored;
comment on column public.watheqa_docs.is_kw is 'نتيجة wq_is_jaliyat_kw المحفوظة (v672). مرشّح الصلة يبقى wq_is_jaliyat';

alter policy "members read watheqa" on public.watheqa_docs
  using (((select public.my_role()) is not null) and (is_kw or public.wq_is_jaliyat(subj, body)));

select private.fn_patch('public.wq_refs_known(text)'::regprocedure, 'public.wq_is_jaliyat_kw(w.subj, w.body)', 'w.is_kw');
select private.fn_patch('public.wqx_health_info()'::regprocedure, 'public.wq_is_jaliyat(w.subj, w.body)', '(w.is_kw or public.wq_is_jaliyat(w.subj, w.body))');
select private.fn_patch('public.wqx_review_pending()'::regprocedure, 'public.wq_is_jaliyat(w.subj, w.body)', '(w.is_kw or public.wq_is_jaliyat(w.subj, w.body))');
select private.fn_patch('public.wqx_doc_visible(text)'::regprocedure, 'public.wq_is_jaliyat(w.subj, w.body)', '(w.is_kw or public.wq_is_jaliyat(w.subj, w.body))');

create index if not exists permits_act_until_live on public.permits (act_id, until desc) where not coalesce(revoked, false);

select private.fn_patch('public.source_conflicts()'::regprocedure,
  'from public.khatib_bank b join lateral (select h.id, v.nm from public.khatibs h, lateral (values (h.data->>''pid'', h.data->>''pri''), (h.data->>''bid'', h.data->>''bak'')) v(c, nm) where h.dept = b.dept and btrim(v.c) = btrim(b.cid) limit 1) z on true',
  'from public.khatib_bank b join (select distinct on (h.dept, btrim(v.c)) h.dept, btrim(v.c) c, h.id, v.nm from public.khatibs h, lateral (values (1, h.data->>''pid'', h.data->>''pri''), (2, h.data->>''bid'', h.data->>''bak'')) v(o, c, nm) where h.dept = any(d) and btrim(v.c) <> '''' order by h.dept, btrim(v.c), v.o, h.id) z on z.dept = b.dept and z.c = btrim(b.cid)');

revoke execute on function public.wq_is_jaliyat(text, text) from anon;
revoke all on public.sig_tmp, public._si_payload from authenticated, anon;
