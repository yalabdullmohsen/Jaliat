-- 23/12/2026 (أمر يوسف: «أين رقم الطلب، أصلحه وأظهره»): طلب التجديد كان بلا رقم. يأخذ رقمًا من تسلسل الطلبات نفسه (ط-…) ويثبت له.
alter table public.renew_answers add column if not exists no bigint;
create or replace function private.renew_no() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if tg_op = 'UPDATE' then new.no := old.no; end if;
  if new.answer = 'نعم' and new.no is null and (tg_op = 'UPDATE' or not exists (select 1 from renew_answers where doc_no = new.doc_no)) then new.no := nextval('public.requests_no_seq'); end if;
  return new;
end $f$;
revoke all on function private.renew_no() from public;
do $b$ declare r record; begin for r in select doc_no from public.renew_answers where answer = 'نعم' and no is null order by at loop
  update public.renew_answers set no = nextval('public.requests_no_seq') where doc_no = r.doc_no; end loop; end $b$;
create unique index if not exists renew_answers_no_key on public.renew_answers(no);
create or replace trigger renew_no before insert or update on public.renew_answers for each row execute function private.renew_no();
select private.fn_patch('public.jlm_staff_portal_inbox()'::regprocedure, $x$'k', 'renew', 'id', ra.doc_no, 'comm'$x$, $x$'k', 'renew', 'id', ra.doc_no, 'no', ra.no, 'comm'$x$);
select private.fn_patch('public.portal_me_requests(text)'::regprocedure, $x$'staff', ra.staff_state, 'no'$x$, $x$'staff', ra.staff_state, 'rno', ra.no, 'no'$x$);
select private.fn_patch('public.portal_renew(text,text,text,text)'::regprocedure, $x$full_note text;$x$, $x$full_note text; rno bigint;$x$);
select private.fn_patch('public.portal_renew(text,text,text,text)'::regprocedure, $x$comm = excluded.comm, at = now();$x$, $x$comm = excluded.comm, at = now() returning no into rno;$x$);
select private.fn_patch('public.portal_renew(text,text,text,text)'::regprocedure, $x$' يطلب تجديد الموافقة ' || p_doc else$x$, $x$' يطلب تجديد الموافقة ' || p_doc || ' (رقم الطلب ط-' || rno || ')' else$x$);
select private.fn_patch('public.portal_renew(text,text,text,text)'::regprocedure, $x$return jsonb_build_object('ok', true);$x$, $x$return jsonb_build_object('ok', true, 'no', rno);$x$);
