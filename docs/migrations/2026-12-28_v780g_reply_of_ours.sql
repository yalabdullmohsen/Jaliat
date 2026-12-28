-- v780g: رد الجهة على كتاب من كتبنا لا يُسقطه مرشّح الصلة (سقط ردّا 2612-0353 و2612-0357 يوم 27/12 لخلوّ نصهما من كلمات الجاليات). التراجع: 2026-12-28_v780g_down.sql
create or replace function private.wq_reply_ref(p_id text, p_no text, p_docs jsonb default '[]') returns text
language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  /* رد في سلسلة كتاب من كتبنا: رقمه (كتابنا-02)، أو صفحة كتابنا تذكره. يعيد رقمًا معروفًا للمرشّح، أو لا شيء */
  with par as (
    select w.no, w.is_kw, w.subj, w.body from public.watheqa_docs w
     where w.dir = 'out' and w.id <> p_id and (p_no ~ '^\d{4}-\d{4}-\d{1,3}$' and w.no = left(p_no, 9) or w.links @> array[p_id])
    union all
    select q->>'no', public.wq_is_jaliyat_kw(q->>'subj', q->>'body'), q->>'subj', q->>'body' from jsonb_array_elements(p_docs) q
     where p_no ~ '^\d{4}-\d{4}-\d{1,3}$' and q->>'no' = left(p_no, 9) and public.wqx_dir(q->>'signer', q->>'to') = 'out')
  select coalesce((select no from par where is_kw limit 1),
    (select par.no || '، ' || h[1] from par, regexp_matches(coalesce(subj, '') || ' ' || coalesce(body, ''), '(?<![0-9])([0-9]{4}-[0-9]{4})(?![0-9])', 'g') h where public.wq_refs_known(h[1]) limit 1)) $f$;
revoke all on function private.wq_reply_ref(text, text, jsonb) from public;
do $do$ declare d text := pg_get_functiondef('public.wqx_ingest_raw(jsonb,text,text,uuid,text,timestamptz)'::regprocedure); r record; begin
  for r in select * from (values
    ($a$rel := known or public.wq_is_jaliyat(m ->> 'subj', m ->> 'body');$a$, $b$rel := known or public.wq_is_jaliyat(m ->> 'subj', m ->> 'body');
    -- v780g: رد الجهة على كتاب من كتبنا يُقبل ولو خلا نصه من كلمات الجاليات. يُذكر رقم كتابنا في موضوعه فيعرفه المرشّح في كل موضع
    -- والتحديث الجزئي (موضوع بلا نص) يُحكم عليه مع النص المخزن، فلا يمسح الإضافة
    old := null; if known then select w.* into old from public.watheqa_docs w where w.id = d ->> 'id'; end if;
    if (m ? 'subj' or not known) and not public.wq_is_jaliyat(coalesce(m ->> 'subj', old.subj), coalesce(m ->> 'body', old.body)) then
      ref := private.wq_reply_ref(d ->> 'id', coalesce(m ->> 'no', old.no), p_docs);
      if ref is not null then rel := true; m := m || jsonb_build_object('subj', left(btrim(coalesce(m ->> 'subj', '') || ' (كتابنا رقم ' || ref || ')'), 500)); end if;
    end if;$b$),
    ($a$declare d jsonb; m jsonb;$a$, $b$declare ref text; old public.watheqa_docs; d jsonb; m jsonb;$b$),
    ($a$on conflict (idem_key) do update set hits = wqx_raw.hits + 1, last_seen = now()$a$, $b$on conflict (idem_key) do update set hits = wqx_raw.hits + 1, last_seen = now(),
        -- كتاب تُخطّي سابقًا ثم صار معروف الصلة: يدخل المعالجة بدل بقائه متخطّى
        payload = case when wqx_raw.status = 'skipped' and excluded.relevant then excluded.payload else wqx_raw.payload end,
        relevant = wqx_raw.relevant or excluded.relevant, status = case when wqx_raw.status = 'skipped' and excluded.relevant and coalesce(wqx_raw.last_error, 'filtered:') like 'filtered:%' then 'new' else wqx_raw.status end$b$)) v(a, b) loop
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception 'v780g: النص المتوقع غير موجود مرة واحدة: %', left(r.a, 60); end if;
    d := replace(d, r.a, r.b); end loop;
  execute d; end $do$;
