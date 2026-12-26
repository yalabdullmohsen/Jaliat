-- v721a (قرار يوسف 26/12/2026: «اجعل الموظف هو يحسم الأمرين»)
-- 1) جوابا جاليتين مختلفان على تجديد موافقة مشتركة: يُحفظ الجواب المخالف بجانب الأول، ويصل الموظف، ولا يمضي شيء حتى يحسم
-- 2) تغيير بديل اعتُمد من طلب المنسق: الموظف يقرر هل يُبلَّغ المنسق في البوابة
alter table public.renew_answers add column if not exists alt jsonb, add column if not exists decided jsonb;
comment on column public.renew_answers.alt is 'جواب مخالف من جالية أخرى بانتظار حسم الموظف {comm,answer,note,at}';
comment on column public.renew_answers.decided is 'حسم الموظف {at,by,answer,other:{comm,answer}}';

select private.fn_patch('public.portal_renew(text,text,text,text)',
  $a$  if found and prev.comm is distinct from l.comm then
    if prev.answer = p_answer then return jsonb_build_object('ok', true, 'no', prev.no); end if;
    raise exception 'سبق أن أجاب منسق % عن هذه الموافقة بـ«%». راسل القسم ليُحسم الجواب.', prev.comm, prev.answer; end if;$a$,
  $b$  if prev.decided is not null then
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
    return jsonb_build_object('ok', true, 'clash', true); end if;$b$);
select private.fn_patch('public.portal_renew(text,text,text,text)',
  $a$comm = excluded.comm, at = now() returning no into rno;$a$,
  $b$comm = excluded.comm, at = now(), alt = case when renew_answers.alt->>'answer' = excluded.answer then null else renew_answers.alt end returning no into rno;$b$);

-- إلغاء الجواب: لا يمحو جواب الجالية الأخرى، ولا يقول «تم» وهو لم يلغِ شيئًا
select private.fn_patch('public.portal_me_renew_cancel(text,text)',
  $a$  delete from renew_answers where doc_no = p_doc and comm = l.comm;$a$,
  $b$  if exists (select 1 from renew_answers where doc_no = p_doc and decided is not null) then raise exception 'حسم القسم جواب هذه الموافقة. راسل القسم لتغييره.'; end if;
  update renew_answers set alt = null where doc_no = p_doc and alt->>'comm' = l.comm;
  if found then return jsonb_build_object('ok', true); end if;
  update renew_answers set comm = alt->>'comm', answer = alt->>'answer', note = alt->>'note', at = (alt->>'at')::timestamptz, alt = null, staff_state = null, staff_at = null where doc_no = p_doc and comm = l.comm and alt is not null;
  if found then return jsonb_build_object('ok', true); end if;
  delete from renew_answers where doc_no = p_doc and comm = l.comm;
  if not found and exists (select 1 from renew_answers where doc_no = p_doc) then raise exception 'هذا جواب جالية أخرى في الموافقة نفسها. سجّل جوابك إن كان مختلفًا.'; end if;$b$);

-- قائمة الموظف: الموافقة المتعارض جوابها تظهر ولو كان الجواب الأول «لا»
select private.fn_patch('public.jlm_staff_portal_inbox()',
  $a$'sum', jsonb_build_object('doc', ra.doc_no, 'end', d->>'end'))$a$,
  $b$'sum', jsonb_build_object('doc', ra.doc_no, 'end', d->>'end') || case when ra.alt is null then '{}'::jsonb else jsonb_build_object('two', jsonb_build_array(jsonb_build_object('comm', ra.comm, 'answer', ra.answer), jsonb_build_object('comm', ra.alt->>'comm', 'answer', ra.alt->>'answer'))) end)$b$);
select private.fn_patch('public.jlm_staff_portal_inbox()',
  $a$where ra.answer = 'نعم' and coalesce(d->>'end', '9999') >= to_char(td - 90, 'YYYY-MM-DD') and pa_renew_req(ra.doc_no) is null and ra.doc_no <> all (early)$a$,
  $b$where coalesce(d->>'end', '9999') >= to_char(td - 90, 'YYYY-MM-DD') and (ra.alt is not null or (ra.answer = 'نعم' and pa_renew_req(ra.doc_no) is null and ra.doc_no <> all (early)))$b$);

-- البوابة: المنسقان يريان أن الجواب عند القسم، ثم ما حسمه
select private.fn_patch('public.portal_info(text)',
  $a$'answer', ra.answer, 'staff', ra.staff_state,$a$,
  $b$'answer', ra.answer, 'staff', ra.staff_state, 'clash', ra.alt is not null, 'decided', ra.decided is not null, 'mine', ra.comm = (select comm from l),$b$);

-- تغيير اسم الجالية يشمل الجواب المخالف المحفوظ
select private.fn_patch('public.jlm_staff_comm_rename(text,text)',
  $a$  foreach r in array array['acts','bookings'$a$,
  $b$  update renew_answers set alt = jsonb_set(alt, '{comm}', to_jsonb(p_new)) where alt->>'comm' = p_old;
  foreach r in array array['acts','bookings'$b$);

create or replace function public.renew_decide(p_doc text, p_answer text) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $function$
declare r public.renew_answers;
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') or not coalesce(public.perm_area_can('requests', 'edit'), false) then raise exception 'لا تملك صلاحية حسم طلبات البوابة' using errcode = '42501'; end if;
  if p_answer not in ('نعم', 'لا') then raise exception 'اختر يُجدَّد أو لا يُجدَّد'; end if;
  select * into r from public.renew_answers where doc_no = p_doc and dept = public.cur_dept() and public.dept_ok(dept) for update;
  if r.doc_no is null then raise exception 'الموافقة غير موجودة في قسمك' using errcode = '42501'; end if;
  if r.alt is null then raise exception 'لا تعارض قائم على هذه الموافقة، حدّث القائمة'; end if;
  update public.renew_answers set comm = case when answer = p_answer then comm else alt->>'comm' end, answer = p_answer, alt = null,
      decided = jsonb_build_object('at', now(), 'by', auth.uid(), 'answer', p_answer, 'was', jsonb_build_array(jsonb_build_object('comm', r.comm, 'answer', r.answer), r.alt - 'note'))
    where doc_no = p_doc returning * into r;
  return to_jsonb(r); end $function$;
revoke all on function public.renew_decide(text, text) from public, anon;
grant execute on function public.renew_decide(text, text) to authenticated;

create or replace function public.swap_tell_coord(p_req uuid, p_kh text, p_fri date) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $function$
declare r public.requests := private.subst_staff(p_req); s public.khatib_swaps; c text := r.data->>'comm'; tag text := 'ط-' || r.no; dev boolean;
begin
  if not coalesce(public.perm_area_can('sermons', 'add'), false) then raise exception 'لا تملك صلاحية الاستبدال' using errcode = '42501'; end if;
  select * into s from public.khatib_swaps where kh_id = p_kh and fri = p_fri and dept = r.dept for update;
  if s.id is null or s.req_id is not null or s.note !~ (tag || '(\D|$)') then raise exception 'لا تغيير على بديل هذا الطلب'; end if;
  if s.note like '%أُبلغ المنسق%' then return jsonb_build_object('ok', true, 'again', true); end if;
  select exists (select 1 from public.portal_push p join public.portal_accounts a on a.id = p.account_id where a.comm = c and a.active) into dev;
  if dev then
    perform public.portal_notify(c, 'تغيّر خطيب الجمعة', 'طلب رقم ' || tag || '، جمعة ' || to_char(p_fri, 'DD/MM/YYYY') || case when s.sub_name = '' then ': أُلغي تكليف البديل، ويُكلَّف غيره.' else ': الخطيب ' || s.sub_name || '.' end);
    update public.khatib_swaps set note = s.note || '، أُبلغ المنسق' where id = s.id; end if;
  return jsonb_build_object('ok', dev); end $function$;
revoke all on function public.swap_tell_coord(uuid, text, date) from public, anon;
grant execute on function public.swap_tell_coord(uuid, text, date) to authenticated;
