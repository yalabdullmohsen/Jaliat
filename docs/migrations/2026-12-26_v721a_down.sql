-- تراجع v721a: يعيد الدوال إلى نصها السابق حرفيًا. لا يمس صفًا واحدًا.
do $down$ declare r record; d text; begin
  for r in select * from (values
    (0, 'public.jlm_staff_comm_rename(text,text)', $a$  update renew_answers set alt = jsonb_set(alt, '{comm}', to_jsonb(p_new)) where alt->>'comm' = p_old;
  foreach r in array array['acts','bookings'$a$, $b$  foreach r in array array['acts','bookings'$b$),
    (1, 'public.portal_info(text)', $a$'answer', ra.answer, 'staff', ra.staff_state, 'clash', ra.alt is not null, 'decided', ra.decided is not null, 'mine', ra.comm = (select comm from l),$a$, $b$'answer', ra.answer, 'staff', ra.staff_state,$b$),
    (2, 'public.jlm_staff_portal_inbox()', $a$where coalesce(d->>'end', '9999') >= to_char(td - 90, 'YYYY-MM-DD') and (ra.alt is not null or (ra.answer = 'نعم' and pa_renew_req(ra.doc_no) is null and ra.doc_no <> all (early)))$a$, $b$where ra.answer = 'نعم' and coalesce(d->>'end', '9999') >= to_char(td - 90, 'YYYY-MM-DD') and pa_renew_req(ra.doc_no) is null and ra.doc_no <> all (early)$b$),
    (3, 'public.jlm_staff_portal_inbox()', $a$'sum', jsonb_build_object('doc', ra.doc_no, 'end', d->>'end') || case when ra.alt is null then '{}'::jsonb else jsonb_build_object('two', jsonb_build_array(jsonb_build_object('comm', ra.comm, 'answer', ra.answer), jsonb_build_object('comm', ra.alt->>'comm', 'answer', ra.alt->>'answer'))) end)$a$, $b$'sum', jsonb_build_object('doc', ra.doc_no, 'end', d->>'end'))$b$),
    (4, 'public.portal_me_renew_cancel(text,text)', $a$  if exists (select 1 from renew_answers where doc_no = p_doc and decided is not null) then raise exception 'حسم القسم جواب هذه الموافقة. راسل القسم لتغييره.'; end if;
  update renew_answers set alt = null where doc_no = p_doc and alt->>'comm' = l.comm;
  if found then return jsonb_build_object('ok', true); end if;
  update renew_answers set comm = alt->>'comm', answer = alt->>'answer', note = alt->>'note', at = (alt->>'at')::timestamptz, alt = null, staff_state = null, staff_at = null where doc_no = p_doc and comm = l.comm and alt is not null;
  if found then return jsonb_build_object('ok', true); end if;
  delete from renew_answers where doc_no = p_doc and comm = l.comm;
  if not found and exists (select 1 from renew_answers where doc_no = p_doc) then raise exception 'هذا جواب جالية أخرى في الموافقة نفسها. سجّل جوابك إن كان مختلفًا.'; end if;$a$, $b$  delete from renew_answers where doc_no = p_doc and comm = l.comm;$b$),
    (5, 'public.portal_renew(text,text,text,text)', $a$comm = excluded.comm, at = now(), alt = case when renew_answers.alt->>'answer' = excluded.answer then null else renew_answers.alt end returning no into rno;$a$, $b$comm = excluded.comm, at = now() returning no into rno;$b$),
    (6, 'public.portal_renew(text,text,text,text)', $a$  if prev.decided is not null then
    if prev.answer = p_answer then return jsonb_build_object('ok', true, 'no', prev.no); end if;
    raise exception 'حسم القسم جواب هذه الموافقة. راسل القسم لتغييره.'; end if;
  if prev.doc_no is not null and prev.comm is distinct from l.comm then
    if prev.answer = p_answer then
      update renew_answers set alt = null where doc_no = p_doc and alt->>'comm' = l.comm;
      return jsonb_build_object('ok', true, 'no', prev.no); end if;
    if p_answer = 'نعم' then why := doc_renew_why(public.cur_dept(), p_doc); if why is not null then raise exception '%', why; end if; end if;
    update renew_answers set alt = jsonb_build_object('comm', l.comm, 'answer', p_answer, 'note', left(coalesce(p_note, ''), 200), 'at', now()) where doc_no = p_doc;
    if prev.alt->>'comm' is distinct from l.comm then
      perform notify_team('renew_answer', 'جوابان مختلفان على تجديد الموافقة ' || p_doc, prev.comm || ': ' || prev.answer || '، ' || l.comm || ': ' || p_answer || '. احسم الجواب من طلبات البوابة.', '#portal', null); end if;
    return jsonb_build_object('ok', true, 'clash', true); end if;$a$, $b$  if found and prev.comm is distinct from l.comm then
    if prev.answer = p_answer then return jsonb_build_object('ok', true, 'no', prev.no); end if;
    raise exception 'سبق أن أجاب منسق % عن هذه الموافقة بـ«%». راسل القسم ليُحسم الجواب.', prev.comm, prev.answer; end if;$b$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'تراجع v721a: % ليس كما هو متوقع', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop; end $down$;
drop function if exists public.renew_decide(text, text);
drop function if exists public.swap_tell_coord(uuid, text, date);
-- العمودان alt وdecided يبقيان: فيهما أجوبة منسقين وقرارات موظفين، ولا أثر لهما على النص السابق
