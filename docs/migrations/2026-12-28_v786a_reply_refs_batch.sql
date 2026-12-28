-- v786a: الرد على كتابنا يُعرف للدفعة كلها مرة واحدة، وفي مساري الحفظ معًا.
-- واقعة 28/12/2026 11:00 ص: v780g كان يفحص كل كتاب وحده على الدفعة كلها، فتجاوز wqx_ingest_raw مهلته، وحفظت الدالة عبر wq_docs_merge بالمرشّح القديم فأسقطت رد 2612-0353.
create or replace function private.wq_reply_refs(p_docs jsonb) returns jsonb
language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  /* {معرّف الكتاب: رقم كتابنا} لما في الدفعة من ردود على كتبنا. المرشّح أولًا بالرقم (كتابنا-02) أو بوروده في روابط صفحة كتابنا */
  with q as materialized (select x->>'id' id, coalesce(nullif(btrim(x->>'no'), ''), w.no) no, x->>'subj' subj, x->>'body' body, x->>'signer' signer, coalesce(x->>'to', x->>'to_whom') dest
      from jsonb_array_elements(p_docs) x left join public.watheqa_docs w on w.id = x->>'id' where jsonb_typeof(x) = 'object'),
  sfx as materialized (select distinct id, left(no, 9) pno from q where no ~ '^\d{4}-\d{4}-\d{1,3}$'),
  own as materialized (select w.id, w.no, w.is_kw, w.subj, w.body, w.links from public.watheqa_docs w where w.dir = 'out'),
  link as materialized (select o.no, l.id kid from own o, unnest(o.links) l(id) where l.id <> o.id),
  pair as materialized (select s.id, o.no from sfx s join own o on o.no = s.pno and o.id <> s.id union select q.id, l.no from q join link l on l.kid = q.id
    union select s.id, p.no from sfx s join q p on p.no = s.pno where public.wqx_dir(p.signer, p.dest) = 'out'),
  -- كل كتاب أصل يُحسب مرة: معروف الصلة برقمه، أو يذكر رقم كتاب معروف
  par as materialized (select z.no, case when bool_or(z.kw) then z.no else min((select z.no || '، ' || h[1] from regexp_matches(coalesce(z.subj, '') || ' ' || coalesce(z.body, ''), '(?<![0-9])([0-9]{4}-[0-9]{4})(?![0-9])', 'g') h where public.wq_refs_known(h[1]) limit 1)) end ref
    from (select o.no, o.is_kw kw, o.subj, o.body from own o where o.no in (select no from pair)
      union all select p.no, public.wq_is_jaliyat_kw(p.subj, p.body), p.subj, p.body from q p where p.no in (select no from pair) and not exists (select 1 from own o where o.no = p.no)) z group by z.no)
  select coalesce(jsonb_object_agg(id, ref), '{}') from (select pair.id, min(par.ref) ref from pair join par using (no) where par.ref is not null group by pair.id) f $f$;
revoke all on function private.wq_reply_refs(jsonb) from public, anon, authenticated;

do $do$ declare d text; r record; begin
  for r in select * from (values
    ('public.wqx_ingest_raw(jsonb,text,text,uuid,text,timestamptz)', $a$declare ref text;$a$, $b$declare refs jsonb; ref text;$b$),
    ('public.wqx_ingest_raw(jsonb,text,text,uuid,text,timestamptz)', $a$  for d in select x from jsonb_array_elements(p_docs) x loop$a$, $b$  refs := private.wq_reply_refs(p_docs);
  for d in select x from jsonb_array_elements(p_docs) x loop$b$),
    ('public.wqx_ingest_raw(jsonb,text,text,uuid,text,timestamptz)', $a$ref := private.wq_reply_ref(d ->> 'id', coalesce(m ->> 'no', old.no), p_docs);$a$, $b$ref := refs ->> (d ->> 'id');$b$),
    ('public.wq_docs_merge(jsonb,text,text,bigint)', $a$  bump text; v_after boolean;$a$, $b$  bump text; v_after boolean; refs jsonb;$b$),
    ('public.wq_docs_merge(jsonb,text,text,bigint)', $a$  for r in select * from jsonb_array_elements(p_rows) loop$a$, $b$  refs := private.wq_reply_refs(p_rows);
  for r in select * from jsonb_array_elements(p_rows) loop
    -- v786a: رد على كتابنا بلا كلمات الجاليات يحمل رقم كتابنا، كما في wqx_ingest_raw
    if refs ? coalesce(r->>'id', '') and (coalesce(btrim(r->>'subj'), '') <> '' or not exists (select 1 from public.watheqa_docs w where w.id = r->>'id')) and not public.wq_is_jaliyat(r->>'subj', r->>'body') then
      r := r || jsonb_build_object('subj', left(btrim(coalesce(r->>'subj', '') || ' (كتابنا رقم ' || (refs->>(r->>'id')) || ')'), 500)); end if;$b$)) v(f, a, b) loop
    d := pg_get_functiondef(r.f::regprocedure);
    if position(r.b in d) > 0 then continue; end if;
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception 'v786a: النص المتوقع غير موجود مرة واحدة: %', left(r.a, 60); end if;
    execute replace(d, r.a, r.b); end loop; end $do$;
