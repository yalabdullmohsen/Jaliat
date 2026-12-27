-- v761a: قرارات متزامنة وإشعارات مقطوعة وطلب يُقرأ موافقة. لا يمس صفًا واحدًا، ولا صلاحية.
-- ١) اعتماد الاستبدال: لا يُعتمد طلب ألغاه المنسق أو رُفض، ولو كانت شاشة الموظف قديمة، والاعتمادان المتزامنان بالتتابع
-- ٢) طلب فتح تسجيل الدرس: ضغطتان معًا لا تنتجان طلبين
-- ٣) جوابا جاليتين على التجديد في اللحظة نفسها: يُحفظان معًا ليحسم الموظف، ولا يمحو الثاني الأول
-- ٤) إشعار البوابة: مهلة 20 ث كإشعار الموظف (الخدمة بلغت 15 ث في 27/12 والمهلة كانت 5)
-- ٥) كتاب وارد يطلب «التكرم بالموافقة على» ليس موافقة من الجهة
-- ٦) قائمة كتب وثيقة: العمود المولّد is_kw قبل الفحص الكامل (النتيجة نفسها، ونحو نصف زمن الترشيح)
create or replace function private.wq_unask(p text) returns text language sql immutable set search_path to 'pg_catalog' as $f$
  select regexp_replace(p, '(التكرم|التفضل|موافاتنا|يرجى|نرجو|نأمل|برجاء|الرجاء)\s+(منكم\s+|من\s+سيادتكم\s+)?ب?الموافقة\s+على', '\1', 'g') $f$;
revoke all on function private.wq_unask(text) from public;

do $do$ declare r record; d text; k int; begin
  for r in select * from (values
    (1, 'public.subst_approve(uuid,text,text)', 1, $a$  if r.status = 'معتمد' then raise exception 'الطلب معتمد من قبل'; end if;$a$,
      $b$  perform pg_advisory_xact_lock(hashtext('subst_approve:' || r.dept));
  select * into r from public.requests where id = p_req for update;
  if not found then raise exception 'الطلب غير موجود' using errcode = '42501'; end if;
  if r.status = 'معتمد' then raise exception 'الطلب معتمد من قبل'; end if;
  if r.status in ('مرفوض', 'مكتمل', 'ملغى') then raise exception 'الطلب مُغلق من قبل، حدّث الصفحة'; end if;$b$),
    (2, 'public.portal_me_rec_ask(text,text,date,text)', 1, $a$  if exists (select 1 from public.rec_requests where act_id = p_act$a$,
      $b$  perform pg_advisory_xact_lock(hashtext('rec_ask:' || p_act));
  if exists (select 1 from public.rec_requests where act_id = p_act$b$),
    (3, 'public.portal_renew(text,text,text,text)', 1, $a$  select * into prev from renew_answers where doc_no = p_doc for update;$a$,
      $b$  perform pg_advisory_xact_lock(hashtext('renew:' || p_doc));
  select * into prev from renew_answers where doc_no = p_doc for update;$b$),
    (4, 'public.portal_notify(text,text,text)', 1, $a$'x-hook',(select v from app_secrets where k = 'hook')));$a$, $b$'x-hook',(select v from app_secrets where k = 'hook')), timeout_milliseconds := 20000);$b$),
    (5, 'private.portal_notify_circular(uuid,text)', 1, $a$'x-hook',x));$a$, $b$'x-hook',x), timeout_milliseconds := 20000);$b$),
    (6, 'private.portal_permit_push(text,text,text)', 1, $a$'x-hook', (select v from app_secrets where k = 'hook')));$a$, $b$'x-hook', (select v from app_secrets where k = 'hook')), timeout_milliseconds := 20000);$b$),
    (7, 'public.wqx_process(integer)', 3, $a$((snap ->> 'body') ~ ok_re$a$, $b$(private.wq_unask(snap ->> 'body') ~ ok_re$b$),
    (8, 'public.wqx_rows(text)', 1, $a$and public.wq_is_jaliyat(w.subj, w.body)$a$, $b$and (w.is_kw or public.wq_is_jaliyat(w.subj, w.body))$b$)
  ) x(i, f, n, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if strpos(d, r.b) > 0 then continue; end if;   -- مطبَّق من قبل
    k := (length(d) - length(replace(d, r.a, ''))) / length(r.a);
    if k <> r.n then raise exception 'v761a: % ليست كما هو متوقع (% بدل %)', r.f, k, r.n; end if;
    execute replace(d, r.a, r.b);
  end loop; end $do$;
