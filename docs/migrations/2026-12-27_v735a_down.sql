-- تراجع v735a: يعيد الدوال إلى نصها السابق حرفيًا. لا يمس صفًا واحدًا.
do $down$ declare r record; d text; begin
  for r in select * from (values
    (0, 'public.rec_del_decide(bigint,boolean,text)', $a$  if p_ok and coalesce(d.comm, '') <> '' then perform public.portal_notify(d.comm, 'حُذف تسجيل', concat_ws('، ', d.khatib, d.mosque, to_char(d.fri, 'DD/MM/YYYY')) || '. للاستفسار تواصل مع القسم.'); end if;
  perform public.notify(d.requested_by$a$, $b$  perform public.notify(d.requested_by$b$),
    (1, 'private.act_edit_match(public.requests)', $a$  else
    if a.data->>'status' = 'ملغى' then iss := iss || 'النشاط موقوف، أعد تفعيله أولًا ثم اعتمد التعديل'::text; end if;
    if a.data->>'comm' is distinct from c then$a$, $b$  else
    if a.data->>'comm' is distinct from c then$b$),
    (2, 'private.permit_revoked_push()', $a$begin
  update public.requests r set updated_at = now(), data = r.data || jsonb_build_object('reply_at', now(), 'reply', 'أُلغي التصريح رقم ' || coalesce(new.no, '') || case when exists (
      select 1 from public.permits o where r.data->'permits' ? o.id::text and o.id <> new.id and not coalesce(o.revoked, false)) then '، وبقية تصاريح الطلب متاحة في «التصاريح».' else '. تواصل مع القسم لمعرفة الإجراء التالي.' end)
   where r.dept = new.dept and jsonb_typeof(r.data->'permits') = 'array' and r.data->'permits' ? new.id::text and (r.data->>'reply' like 'صدرت الموافقة والتصريح، وهو متاح%' or r.data->>'reply' like 'أُلغي التصريح رقم %');
  if auth.uid() is null$a$, $b$begin
  if auth.uid() is null$b$),
    (3, 'public.jlm_staff_profile_decide(uuid,boolean,text)', $a$or a.role <> 'شيخ' and not (a.role = 'منسق' and pa_is_khatib(a.civil)) then$a$, $b$or a.role <> 'شيخ' then$b$),
    (4, 'private.injaz_hall_request_guard()', $a$      raise exception 'لا يمكن تغيير هوية طلب حجز القاعة' using errcode = '42501';
    end if;
    if old.status = 'معتمد' and new.status is distinct from old.status and new.status <> 'مكتمل' and old.data->>'src' = 'portal' and old.data->>'kind' = 'حجز قاعة'
       and exists (select 1 from public.bookings b where b.dept = old.dept and b.data->>'req' = old.no::text and b.data->>'src' = 'portal' and b.status = 'مؤكد') then
      raise exception 'الحجز مؤكد. ألغِه من سجل القاعة أولًا وسيتغير الطلب معه' using errcode = '42501';
    end if;$a$, $b$      raise exception 'لا يمكن تغيير هوية طلب حجز القاعة' using errcode = '42501';
    end if;$b$),
    (5, 'public.hall_req_sync()', $a$and status in ('طلب بلا موافقة', 'مبدئي')
       and not exists (select 1 from booking_reviews v where v.booking_id = bookings.id);$a$, $b$and status in ('طلب بلا موافقة', 'مبدئي');$b$),
    (6, 'public.booking_review_close(uuid,text,date)', $a$'closed', btrim(p_reason), p_date);
  if b.data->>'src' = 'portal' and nullif(b.data->>'req', '') is not null then
    update requests r set status = 'ملغى', updated_at = now(), data = r.data || jsonb_build_object('reply', 'انتهى موعد الحجز المطلوب دون تأكيد. يمكنكم إرسال طلب بموعد جديد.', 'reply_at', now())
     where r.no::text = b.data->>'req' and r.dept = b.dept and r.data->>'src' = 'portal' and r.data->>'kind' = 'حجز قاعة' and r.status in ('جديد', 'قيد المراجعة', 'بانتظار الموافقة');
  end if;$a$, $b$'closed', btrim(p_reason), p_date);$b$),
    (7, 'public.source_conflicts()', $a$   where b.dept = any(d) and private.kh_like(z.nm, b.name) is not true
  union all select 'permit_reply', 'تصريح ساري ووصل على كتابه رد يخالفه', v.dept, v.permit_no, 'الرد ' || v.reply_no || ': ' || v.why, 'راجع الرد. إن كان التصريح صحيحًا فأكّده، وإلا فألغه من صفحته ثم أبلغ المنسق', 'permits', v.permit_id::text
    from private.permit_late_replies(d) v;$a$, $b$   where b.dept = any(d) and private.kh_like(z.nm, b.name) is not true;$b$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'تراجع v735a: % ليس كما هو متوقع', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop; end $down$;
drop function if exists public.permit_replies_ok(uuid);
drop function if exists private.permit_late_replies(text[]);
