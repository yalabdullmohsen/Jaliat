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
  for r in select v.id, v.kind, v.doc_id, v.ref, d.body, d.parent, d.parent_by, p.no pno, p.dept pd, (select o.id from public.watheqa_docs o where o.dept = d.dept and o.dir = 'out' and o.id <> d.id and private.wq_quotes(d.body, o.no) order by o.id desc limit 1) q
      from public.wqx_review v join public.watheqa_docs d on d.id = v.doc_id join public.watheqa_docs p on p.id = v.ref where v.state = 'open' and v.kind in ('link', 'legacy_match') and private.wq_has_quote(d.body) loop
    if r.q is not null and (r.parent is null or r.parent_by = 'match') then update public.watheqa_docs set parent = r.q, parent_by = 'wqx_ref' where id = r.doc_id;
    elsif r.q is null and r.kind = 'legacy_match' and r.parent = r.ref and r.parent_by = 'match' then update public.watheqa_docs set parent = null, parent_by = null where id = r.doc_id; end if;
    update public.wqx_review set state = case when r.q = r.ref then 'accepted' else 'void' end, decided_at = now(), note = case when r.q = r.ref then 'محسوم بالدليل: رقم كتابنا ' || r.pno || ' مكتوب في نص الرد' else 'محسوم بالدليل: الرد يذكر رقم كتاب آخر' end where id = r.id;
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
-- الموافقة قرار الجهة في كتاب وارد. كتابنا الصادر لا يُحجز لأن نصه يطلب «الموافقة على»
select private.fn_patch('public.wqx_process(integer)', 'v_new_appr := case when snap ? ''body'' then', 'v_new_appr := case when cur.dir is distinct from ''in'' then cur.approval when snap ? ''body'' and coalesce(cur.approval, false) and (snap ->> ''body'') is not distinct from cur.body then cur.approval when snap ? ''body'' then');
