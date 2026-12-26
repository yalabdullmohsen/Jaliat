-- v735a: إغلاق حلقات دورة العمل التي أثبتها التدقيق على القاعدة المعزولة (27/12/2026).
-- لا يغيّر سجلًا قائمًا ولا يلغي تصريحًا ولا حجزًا: الغامض يظهر للموظف وهو يقرر.
set local lock_timeout = '10s';

-- 1) رد يستثني الموعد أو يرفضه أو يقصّر مدته، وللموعد تصريح ساري: يظهر للمراجعة بلا إلغاء آلي.
--    يُقرأ صف التصريح وحده في كتابنا (محاضره ومسجده ويومه ووقته)، فلا يُعمَّم استثناء درس على غيره.
create or replace function private.permit_late_replies(p_depts text[])
returns table(dept text, permit_id uuid, permit_no text, reply_no text, why text)
language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  with x as materialized (
    select p.dept, p.id, p.no, p.until, w.no rno, w.kind, l.body lb, w.body wb, w.actions, w.att_text, l.no lno, a.data ad, m.name mname
    from public.permits p
    join public.watheqa_docs l on l.dept = p.dept and l.dir = 'out' and l.no = p.data->'book'->>'no'
    join public.watheqa_docs w on w.parent = l.id and w.dir = 'in' and w.dept = p.dept and coalesce(w.body, '') <> ''
    join public.acts a on a.id = p.act_id and a.dept = p.dept
    left join public.mosques_n m on m.dept = p.dept and m.id = a.data->>'mosque'
    where p.dept = any(p_depts) and not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date
      and w.no is distinct from p.data->'auto'->>'reply' and not coalesce(p.data->'seen_replies' ? w.no, false))
  select x.dept, x.id, x.no, x.rno,
         case when r.d in ('no', 'time', 'retime') then coalesce(nullif(r.why, ''), 'الرد يستثني هذا الموعد') when x.kind = 'رفض' then 'الرد اعتذار عن الكتاب كله'
              else 'الرد يحدد نهاية أقرب: ' || to_char(e.d, 'DD/MM/YYYY') end
  from x
  left join lateral (select v->>'d' d, v->>'why' why from private.pa_rows(x.lb) z,
      lateral (select public.permit_read(x.wb, (select coalesce(jsonb_agg(private.pa_row_info(x.dept, array[x.lno], y.n, y.seg) order by y.n), '[]') from private.pa_rows(x.lb) y), concat_ws(E'\n', x.actions, x.att_text))->'rows'->(z.n::text) v) q
    where private.pa_match(z.seg, x.ad->>'lect', x.mname, private.pa_int_days(x.ad), x.ad->>'time') limit 1) r on true
  left join lateral (select private.iso_date(g[3] || '-' || lpad(g[2], 2, '0') || '-' || lpad(g[1], 2, '0')) d
    from regexp_match(public.wqx_norm(x.wb), 'من\s+(?:تاريخ\s*:?\s*)?\d{1,2}/\d{1,2}/20\d\d\s*م?\s*الي\s+(\d{1,2})/(\d{1,2})/(20\d\d)') g) e on true
  where r.d in ('no', 'time', 'retime')
     or x.kind = 'رفض' and (select count(*) from private.pa_rows(x.lb)) <= 1
     or e.d < x.until and coalesce(r.d, 'ok') = 'ok' and x.kind is distinct from 'رفض'
$f$;
revoke all on function private.permit_late_replies(text[]) from public, anon, authenticated;

select private.fn_patch('public.source_conflicts()', $a$   where b.dept = any(d) and private.kh_like(z.nm, b.name) is not true;$a$, $b$   where b.dept = any(d) and private.kh_like(z.nm, b.name) is not true
  union all select 'permit_reply', 'تصريح ساري ووصل على كتابه رد يخالفه', v.dept, v.permit_no, 'الرد ' || v.reply_no || ': ' || v.why, 'راجع الرد. إن كان التصريح صحيحًا فأكّده، وإلا فألغه من صفحته ثم أبلغ المنسق', 'permits', v.permit_id::text
    from private.permit_late_replies(d) v;$b$);

-- الموظف قرأ الرد ورأى أن التصريح صحيح: لا يعود للتنبيه بالرد نفسه، ويُسجَّل من أكّد ومتى
create or replace function public.permit_replies_ok(p_permit uuid) returns integer
language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare p public.permits; n jsonb;
begin
  if public.my_role() is null or public.my_role() not in ('admin', 'editor') then raise exception 'غير مخوّل' using errcode = '42501'; end if;
  select * into p from public.permits where id = p_permit for update;
  if p.id is null or not public.dept_ok(p.dept) then raise exception 'التصريح غير موجود' using errcode = '42501'; end if;
  select jsonb_agg(v.reply_no) into n from private.permit_late_replies(array[p.dept]) v where v.permit_id = p.id;
  if n is null then return 0; end if;
  update public.permits set data = data || jsonb_build_object('seen_replies', coalesce(data->'seen_replies', '[]') || n) where id = p.id;
  insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op, new_v) values (auth.uid(), public.my_role(), 'permits', p.id::text, 'reply_reviewed', jsonb_build_object('no', p.no, 'replies', n));
  return jsonb_array_length(n);
end $f$;
revoke all on function public.permit_replies_ok(uuid) from public, anon; grant execute on function public.permit_replies_ok(uuid) to authenticated;

-- 2) إغلاق حجز مضى موعده يغلق طلب المنسق معه بنص واضح، وكان يبقى «جديد» بلا نهاية. سجل الحجز نفسه لا يتغير
select private.fn_patch('public.booking_review_close(uuid,text,date)', $a$'closed', btrim(p_reason), p_date);$a$, $b$'closed', btrim(p_reason), p_date);
  if b.data->>'src' = 'portal' and nullif(b.data->>'req', '') is not null then
    update requests r set status = 'ملغى', updated_at = now(), data = r.data || jsonb_build_object('reply', 'انتهى موعد الحجز المطلوب دون تأكيد. يمكنكم إرسال طلب بموعد جديد.', 'reply_at', now())
     where r.no::text = b.data->>'req' and r.dept = b.dept and r.data->>'src' = 'portal' and r.data->>'kind' = 'حجز قاعة' and r.status in ('جديد', 'قيد المراجعة', 'بانتظار الموافقة');
  end if;$b$);
select private.fn_patch('public.hall_req_sync()', $a$and status in ('طلب بلا موافقة', 'مبدئي');$a$, $b$and status in ('طلب بلا موافقة', 'مبدئي')
       and not exists (select 1 from booking_reviews v where v.booking_id = bookings.id);$b$);

-- 3) طلب قاعة معتمد وحجزه مؤكد لا يُرفض من صفحة الطلبات: يُلغى الحجز من سجل القاعة فيتبعه الطلب
select private.fn_patch('private.injaz_hall_request_guard()', $a$      raise exception 'لا يمكن تغيير هوية طلب حجز القاعة' using errcode = '42501';
    end if;$a$, $b$      raise exception 'لا يمكن تغيير هوية طلب حجز القاعة' using errcode = '42501';
    end if;
    if old.status = 'معتمد' and new.status is distinct from old.status and new.status <> 'مكتمل' and old.data->>'src' = 'portal' and old.data->>'kind' = 'حجز قاعة'
       and exists (select 1 from public.bookings b where b.dept = old.dept and b.data->>'req' = old.no::text and b.data->>'src' = 'portal' and b.status = 'مؤكد') then
      raise exception 'الحجز مؤكد. ألغِه من سجل القاعة أولًا وسيتغير الطلب معه' using errcode = '42501';
    end if;$b$);

-- 4) المنسق الذي هو خطيب يقدّم تحديث بياناته، وكان لا يُعتمد: شرط الاعتماد صار شرط التقديم نفسه
select private.fn_patch('public.jlm_staff_profile_decide(uuid,boolean,text)', $a$or a.role <> 'شيخ' then$a$, $b$or a.role <> 'شيخ' and not (a.role = 'منسق' and pa_is_khatib(a.civil)) then$b$);

-- 5) إلغاء التصريح يصحّح رد الطلب الآلي الذي كان يبقى «متاح في التصاريح». رد الموظف المكتوب بيده لا يُمس
select private.fn_patch('private.permit_revoked_push()', $a$begin
  if auth.uid() is null$a$, $b$begin
  update public.requests r set updated_at = now(), data = r.data || jsonb_build_object('reply_at', now(), 'reply', 'أُلغي التصريح رقم ' || coalesce(new.no, '') || case when exists (
      select 1 from public.permits o where r.data->'permits' ? o.id::text and o.id <> new.id and not coalesce(o.revoked, false)) then '، وبقية تصاريح الطلب متاحة في «التصاريح».' else '. تواصل مع القسم لمعرفة الإجراء التالي.' end)
   where r.dept = new.dept and jsonb_typeof(r.data->'permits') = 'array' and r.data->'permits' ? new.id::text and (r.data->>'reply' like 'صدرت الموافقة والتصريح، وهو متاح%' or r.data->>'reply' like 'أُلغي التصريح رقم %');
  if auth.uid() is null$b$);

-- 6) تعديل نشاط موقوف كان يُعتمد فلا يظهر له أثر
select private.fn_patch('private.act_edit_match(public.requests)', $a$  else
    if a.data->>'comm' is distinct from c then$a$, $b$  else
    if a.data->>'status' = 'ملغى' then iss := iss || 'النشاط موقوف، أعد تفعيله أولًا ثم اعتمد التعديل'::text; end if;
    if a.data->>'comm' is distinct from c then$b$);

-- 7) المنسق يُبلَّغ بحذف تسجيله (الحذف نفسه بقرار رئيس القسم كما هو)
select private.fn_patch('public.rec_del_decide(bigint,boolean,text)', $a$  perform public.notify(d.requested_by$a$, $b$  if p_ok and coalesce(d.comm, '') <> '' then perform public.portal_notify(d.comm, 'حُذف تسجيل', concat_ws('، ', d.khatib, d.mosque, to_char(d.fri, 'DD/MM/YYYY')) || '. للاستفسار تواصل مع القسم.'); end if;
  perform public.notify(d.requested_by$b$);

-- fn_patch تتخطى بصمت دالة لم تجد توقيعها: يُتحقق هنا أن كل ترقيع وصل، وإلا يُلغى الترحيل كله
do $chk$ declare r record; begin
  for r in select * from (values ('public.source_conflicts()', 'permit_late_replies'), ('public.booking_review_close(uuid,text,date)', 'انتهى موعد الحجز'), ('public.hall_req_sync()', 'booking_reviews v'),
    ('private.injaz_hall_request_guard()', 'ألغِه من سجل القاعة'), ('public.jlm_staff_profile_decide(uuid,boolean,text)', 'pa_is_khatib(a.civil)'), ('private.permit_revoked_push()', 'أُلغي التصريح رقم'),
    ('private.act_edit_match(public.requests)', 'النشاط موقوف، أعد'), ('public.rec_del_decide(bigint,boolean,text)', 'حُذف تسجيل')) x(f, t) loop
    if position(r.t in pg_get_functiondef(r.f::regprocedure)) = 0 then raise exception 'v735a: لم يصل الترقيع إلى %', r.f; end if;
  end loop; end $chk$;
