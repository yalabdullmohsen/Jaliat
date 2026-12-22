-- حسم مراجعات وثيقة بالرقم المقتبس في نص الرد، ووقف حجز كتبنا الصادرة كأنها موافقات (22/12/2026)
create or replace function private.wq_quotes(p_body text, p_no text) returns boolean language sql immutable set search_path to 'pg_catalog', 'public' as $$
  select case when p_no ~ '^\d{4}-\d{4}$' then translate(coalesce(p_body, ''), '٠١٢٣٤٥٦٧٨٩ـ', '0123456789-') ~ ('(?<!\d)(' || left(p_no, 4) || '[^0-9ء-ي]{0,6}' || right(p_no, 4) || '|' || right(p_no, 4) || '[^0-9ء-ي]{0,6}' || left(p_no, 4) || ')(?!\d)') else false end $$;
-- رقم كتاب مكتوب بعد «رقم»: مرجع الرد الصريح
create or replace function private.wq_has_quote(p_body text) returns boolean language sql immutable set search_path to 'pg_catalog', 'public' as $$
  select translate(coalesce(p_body, ''), '٠١٢٣٤٥٦٧٨٩ـ', '0123456789-') ~ '(رقم|ارقام|أرقام)[^0-9]{0,8}(\d{4}[^0-9ء-ي]{0,6}2[3-9](0[1-9]|1[0-2])|2[3-9](0[1-9]|1[0-2])[^0-9ء-ي]{0,6}\d{4})(?!\d)' $$;
revoke all on function private.wq_quotes(text, text), private.wq_has_quote(text) from public;

create or replace function private.wqx_settle_quotes() returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare r record; n int := 0;
begin
  perform set_config('wqx.hold_bookings', 'on', true);
  for r in select v.id, v.kind, v.doc_id, v.ref, d.body, d.parent, d.parent_by, p.no pno, p.dept pd, (select o.id from public.watheqa_docs o where o.dept = d.dept and o.dir = 'out' and o.id <> d.id and private.wq_quotes(t.x, o.no) order by o.id desc limit 1) q,
        exists (select 1 from public.watheqa_docs o where o.dept = d.dept and o.dir = 'in' and o.id <> d.id and o.parent = v.ref and o.parent_by in ('ref', 'human', 'thread', 'wqx_ref', 'wqx_thread') and private.wq_quotes(t.x, o.no)) chain,
        t.x ~ '(كتابكم|الكتاب الوارد|الطلب الوارد|كتاب إدارة العلاقات)[^.،]{0,70}رقم' ours
      from public.wqx_review v join public.watheqa_docs d on d.id = v.doc_id join public.watheqa_docs p on p.id = v.ref
      -- رد جهة أصله مرفق PDF: رقم كتابنا في نص المرفق المقروء
      cross join lateral (select case when private.wq_has_quote(d.body) or d.dir is distinct from 'in' then d.body else d.att_text end x) t where v.state = 'open' and v.kind in ('link', 'legacy_match') and private.wq_has_quote(t.x) loop
    -- رد يذكر رقم كتاب ليس من كتبنا ولا دليل على سلسلته: يبقى لموظف
    if r.q is null and not r.chain and not r.ours then continue; end if;
    if r.q is not null and (r.parent is null or r.parent_by = 'match') then update public.watheqa_docs set parent = r.q, parent_by = 'wqx_ref' where id = r.doc_id;
    elsif r.q is null and not r.chain and r.kind = 'legacy_match' and r.parent = r.ref and r.parent_by = 'match' then update public.watheqa_docs set parent = null, parent_by = null where id = r.doc_id; end if;
    update public.wqx_review set state = case when r.q = r.ref or r.chain then 'accepted' else 'void' end, decided_at = now(), note = case when r.q = r.ref then 'محسوم بالدليل: رقم كتابنا ' || r.pno || ' مكتوب في نص الرد' when r.chain then 'محسوم بالدليل: الرد متابعة لكتاب مربوط بكتابنا ' || r.pno else 'محسوم بالدليل: الرد يذكر رقم كتاب آخر' end where id = r.id;
    insert into public.sensitive_audit(actor_role, tbl, row_key, op, old_v, new_v) values ('auto', 'wqx_review', r.id::text, 'settle_quote', jsonb_build_object('parent', r.parent, 'by', r.parent_by), jsonb_build_object('doc', r.doc_id, 'ref', r.ref, 'quoted', r.q));
    n := n + 1;
  end loop;
  perform set_config('wqx.hold_bookings', '', true); return n;
end $$;
revoke all on function private.wqx_settle_quotes() from public;

select private.fn_patch('public.wqx_review_settle()', 'declare n int; k int;
begin', 'declare n int; k int; q int;
begin
  q := private.wqx_settle_quotes();');
select private.fn_patch('public.wqx_review_settle()', 'get diagnostics k = row_count; return n + k;', 'get diagnostics k = row_count; return n + k + q;');
-- الموافقة قرار الجهة في كتاب وارد. كتابنا الصادر لا يُحجز لأن نصه «يرجى التكرم بالموافقة»، ولا وارد لم يتغير نصه. wq_classify يعيد حساب الموافقة عند الكتابة
select private.fn_patch('public.wqx_process(integer)', 'v_new_appr := case when snap ? ''body'' then', 'v_new_appr := case when cur.dir = ''out'' or cur.body is null and (snap ->> ''body'') ~ ''(يرجى|نرجو|برجاء) التكرم بالموافقة'' or (snap ->> ''body'') is not distinct from cur.body then cur.approval when snap ? ''body'' then');
-- المحجوز سابقًا للسبب نفسه: تُطبّق بيانات وثيقة دون مساس بالموافقة، والأقدم من نسخة الكتاب يُغلق «قديم»
do $m$
declare h record; a boolean;
begin
  perform set_config('wqx.hold_bookings', 'on', true);
  for h in select x.*, d.approval was, d.synced_at now_sync from private.wq_review_hold x join public.watheqa_docs d on d.id = x.doc_id where x.decision is null
      and (d.dir = 'out' or d.body is null and x.payload->>'body' ~ '(يرجى|نرجو|برجاء) التكرم بالموافقة' or x.payload->>'body' is not distinct from d.body) order by x.id loop
    if h.now_sync is not distinct from h.doc_synced_at then
      update public.watheqa_docs d set doc_date = coalesce(nullif(btrim(h.payload->>'doc_date'), ''), d.doc_date), to_whom = coalesce(nullif(btrim(h.payload->>'to_whom'), ''), d.to_whom), subj = coalesce(nullif(btrim(h.payload->>'subj'), ''), d.subj),
        body = coalesce(nullif(btrim(h.payload->>'body'), ''), d.body), signer = coalesce(nullif(btrim(h.payload->>'signer'), ''), d.signer), status = coalesce(nullif(btrim(h.payload->>'status'), ''), d.status), action_state = coalesce(nullif(btrim(h.payload->>'action_state'), ''), d.action_state),
        created = coalesce(nullif(btrim(h.payload->>'created'), ''), d.created), last_action = coalesce(nullif(btrim(h.payload->>'last_action'), ''), d.last_action), actions = coalesce(nullif(btrim(h.payload->>'actions'), ''), d.actions), synced_at = now() where d.id = h.doc_id returning approval into a;
      if coalesce(a, false) is distinct from coalesce(h.was, false) then raise exception 'تغيرت موافقة الكتاب %', h.doc_id; end if;
    end if;
    update private.wq_review_hold set decision = case when h.now_sync is not distinct from h.doc_synced_at then 'applied' else 'stale' end, decided_at = now() where id = h.id;
    insert into public.sensitive_audit(actor_role, tbl, row_key, op, new_v) values ('auto', 'wq_review_hold', h.id::text, 'settle_same_approval', jsonb_build_object('doc', h.doc_id, 'approval', h.was));
  end loop;
  perform set_config('wqx.hold_bookings', '', true);
end $m$;
select public.wqx_review_settle();
