select private.fn_patch('public.jlm_staff_portal_inbox()'::regprocedure, $x$ra.doc_no, 'no', ra.no, 'comm'$x$, $x$ra.doc_no, 'comm'$x$);
select private.fn_patch('public.portal_me_requests(text)'::regprocedure, $x$'rno', ra.no, $x$, $x$$x$);
select private.fn_patch('public.portal_renew(text,text,text,text)'::regprocedure, $x$ returning no into rno;$x$, $x$;$x$);
select private.fn_patch('public.portal_renew(text,text,text,text)'::regprocedure, $x$ || ' (رقم الطلب ط-' || rno || ')'$x$, $x$$x$);
select private.fn_patch('public.portal_renew(text,text,text,text)'::regprocedure, $x$, 'no', rno)$x$, $x$)$x$);
select private.fn_patch('public.portal_renew(text,text,text,text)'::regprocedure, $x$ rno bigint;$x$, $x$$x$);
drop trigger if exists renew_no on public.renew_answers;
drop function if exists private.renew_no();
alter table public.renew_answers drop column if exists no;
