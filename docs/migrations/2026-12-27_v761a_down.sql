-- تراجع v761a: يعيد الدوال إلى نصها السابق حرفيًا. لا يمس صفًا واحدًا.
do $do$ declare r record; d text; k int; begin
  for r in select * from (values
    (1, 'public.subst_approve(uuid,text,text)', 1, $a$  perform pg_advisory_xact_lock(hashtext('subst_approve:' || r.dept));
  select * into r from public.requests where id = p_req for update;
  if not found then raise exception 'الطلب غير موجود' using errcode = '42501'; end if;
  if r.status = 'معتمد' then raise exception 'الطلب معتمد من قبل'; end if;
  if r.status in ('مرفوض', 'مكتمل', 'ملغى') then raise exception 'الطلب مُغلق من قبل، حدّث الصفحة'; end if;$a$,
      $b$  if r.status = 'معتمد' then raise exception 'الطلب معتمد من قبل'; end if;$b$),
    (2, 'public.portal_me_rec_ask(text,text,date,text)', 1, $a$  perform pg_advisory_xact_lock(hashtext('rec_ask:' || p_act));
  if exists (select 1 from public.rec_requests where act_id = p_act$a$,
      $b$  if exists (select 1 from public.rec_requests where act_id = p_act$b$),
    (3, 'public.portal_renew(text,text,text,text)', 1, $a$  perform pg_advisory_xact_lock(hashtext('renew:' || p_doc));
  select * into prev from renew_answers where doc_no = p_doc for update;$a$,
      $b$  select * into prev from renew_answers where doc_no = p_doc for update;$b$),
    (4, 'public.portal_notify(text,text,text)', 1, $a$'x-hook',(select v from app_secrets where k = 'hook')), timeout_milliseconds := 20000);$a$, $b$'x-hook',(select v from app_secrets where k = 'hook')));$b$),
    (5, 'private.portal_notify_circular(uuid,text)', 1, $a$'x-hook',x), timeout_milliseconds := 20000);$a$, $b$'x-hook',x));$b$),
    (6, 'private.portal_permit_push(text,text,text)', 1, $a$'x-hook', (select v from app_secrets where k = 'hook')), timeout_milliseconds := 20000);$a$, $b$'x-hook', (select v from app_secrets where k = 'hook')));$b$),
    (7, 'public.wqx_process(integer)', 3, $a$(private.wq_unask(snap ->> 'body') ~ ok_re$a$, $b$((snap ->> 'body') ~ ok_re$b$),
    (8, 'public.wqx_rows(text)', 1, $a$and (w.is_kw or public.wq_is_jaliyat(w.subj, w.body))$a$, $b$and public.wq_is_jaliyat(w.subj, w.body)$b$)
  ) x(i, f, n, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    k := (length(d) - length(replace(d, r.a, ''))) / length(r.a);
    if k <> r.n then raise exception 'v761a_down: % ليست كما هو متوقع (% بدل %)', r.f, k, r.n; end if;
    execute replace(d, r.a, r.b);
  end loop; end $do$;
drop function private.wq_unask(text);
