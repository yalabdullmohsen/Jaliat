-- v786b: اتجاه كل كتاب في الدفعة يُحسب مرة (كان wqx_dir يُستدعى 23 ألف مرة لدفعة 195 كتابًا). النتيجة نفسها
create or replace function private.wq_reply_refs(p_docs jsonb) returns jsonb
language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  /* {معرّف الكتاب: رقم كتابنا} لما في الدفعة من ردود على كتبنا. المرشّح أولًا بالرقم (كتابنا-02) أو بوروده في روابط صفحة كتابنا */
  with q as materialized (select x->>'id' id, coalesce(nullif(btrim(x->>'no'), ''), w.no) no, x->>'subj' subj, x->>'body' body, x->>'signer' signer, coalesce(x->>'to', x->>'to_whom') dest
      from jsonb_array_elements(p_docs) x left join public.watheqa_docs w on w.id = x->>'id' where jsonb_typeof(x) = 'object'),
  sfx as materialized (select distinct id, left(no, 9) pno from q where no ~ '^\d{4}-\d{4}-\d{1,3}$'),
  own as materialized (select w.id, w.no, w.is_kw, w.subj, w.body, w.links from public.watheqa_docs w where w.dir = 'out'),
  bat as materialized (select q.no, q.subj, q.body, public.wqx_dir(q.signer, q.dest) dir from q where q.no in (select pno from sfx)),
  link as materialized (select o.no, l.id kid from own o, unnest(o.links) l(id) where l.id <> o.id),
  pair as materialized (select s.id, o.no from sfx s join own o on o.no = s.pno and o.id <> s.id union select q.id, l.no from q join link l on l.kid = q.id
    union select s.id, b.no from sfx s join bat b on b.no = s.pno where b.dir = 'out'),
  -- كل كتاب أصل يُحسب مرة: معروف الصلة برقمه، أو يذكر رقم كتاب معروف
  par as materialized (select z.no, case when bool_or(z.kw) then z.no else min((select z.no || '، ' || h[1] from regexp_matches(coalesce(z.subj, '') || ' ' || coalesce(z.body, ''), '(?<![0-9])([0-9]{4}-[0-9]{4})(?![0-9])', 'g') h where public.wq_refs_known(h[1]) limit 1)) end ref
    from (select o.no, o.is_kw kw, o.subj, o.body from own o where o.no in (select no from pair)
      union all select b.no, public.wq_is_jaliyat_kw(b.subj, b.body), b.subj, b.body from bat b where b.dir = 'out' and not exists (select 1 from own o where o.no = b.no)) z group by z.no)
  select coalesce(jsonb_object_agg(id, ref), '{}') from (select pair.id, min(par.ref) ref from pair join par using (no) where par.ref is not null group by pair.id) f $f$;
