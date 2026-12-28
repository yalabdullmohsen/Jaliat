-- تراجع v786a: يعيد الدالتين إلى نصهما السابق حرفيًا. لا يمس صفًا
do $down$ declare r record; d text; begin
  for r in select * from (values
    (0, 'public.wq_docs_merge(jsonb,text,text,bigint)', $a$  refs := private.wq_reply_refs(p_rows);
  for r in select * from jsonb_array_elements(p_rows) loop
    -- v786a: رد على كتابنا بلا كلمات الجاليات يحمل رقم كتابنا، كما في wqx_ingest_raw
    if refs ? coalesce(r->>'id', '') and (coalesce(btrim(r->>'subj'), '') <> '' or not exists (select 1 from public.watheqa_docs w where w.id = r->>'id')) and not public.wq_is_jaliyat(r->>'subj', r->>'body') then
      r := r || jsonb_build_object('subj', left(btrim(coalesce(r->>'subj', '') || ' (كتابنا رقم ' || (refs->>(r->>'id')) || ')'), 500)); end if;$a$, $b$  for r in select * from jsonb_array_elements(p_rows) loop$b$),
    (1, 'public.wq_docs_merge(jsonb,text,text,bigint)', $a$  bump text; v_after boolean; refs jsonb;$a$, $b$  bump text; v_after boolean;$b$),
    (2, 'public.wqx_ingest_raw(jsonb,text,text,uuid,text,timestamptz)', $a$ref := refs ->> (d ->> 'id');$a$, $b$ref := private.wq_reply_ref(d ->> 'id', coalesce(m ->> 'no', old.no), p_docs);$b$),
    (3, 'public.wqx_ingest_raw(jsonb,text,text,uuid,text,timestamptz)', $a$  refs := private.wq_reply_refs(p_docs);
  for d in select x from jsonb_array_elements(p_docs) x loop$a$, $b$  for d in select x from jsonb_array_elements(p_docs) x loop$b$),
    (4, 'public.wqx_ingest_raw(jsonb,text,text,uuid,text,timestamptz)', $a$declare refs jsonb; ref text;$a$, $b$declare ref text;$b$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'تراجع v786a: % ليس كما هو متوقع', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop; end $down$;
drop function if exists private.wq_reply_refs(jsonb);
