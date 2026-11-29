-- JL-PORTAL-NAV (طلب يوسف 2026-11-29): قسم «التصاريح» في بوابة الجاليات، وتفاصيل الموافقة الكاملة (الجهة ونص الكتاب والكتب المرتبطة).
-- إضافية فقط: دالتان جديدتان للقراءة، بلا مساس بأي جدول أو دالة قائمة. التراجع: 2026-11-30_portal_permits_approval.rollback.sql
-- الأمان: security definer وجلسة البوابة pa_acc، وجالية الحساب فقط، وبلا أرقام مدنية ولا رمز التحقق (code) ولا ملاحظات القسم الداخلية.

-- تصاريح الجالية: بالشرط نفسه في portal_me (تصريح نشاط من أنشطة الجالية، وللخطيب تصاريحه باسمه)، آخر سنة، مع النوع والمدة والحالة
create or replace function public.portal_me_permits(p_s text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a portal_accounts := pa_acc(p_s, true); me jsonb := portal_me(p_s); ids text[]; td date := (now() at time zone 'Asia/Kuwait')::date;
begin
  select coalesce(array_agg(x->>'id'), '{}') into ids from jsonb_array_elements(coalesce(me->'acts', '[]')) x;
  return jsonb_build_object('ok', true, 'permits', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'no', p.no, 'act', p.act_id,
      'kind', coalesce(nullif(p.data->>'kind', ''), (select ac.data->>'type' from acts ac where ac.id = p.act_id), 'درس ديني'),
      'place', p.data->>'mosque', 'topic', p.data->>'topic', 'sheikh', p.data->>'sheikh', 'lang', p.data->>'lang',
      'date', p.data->>'date', 'days', p.data->'days', 'time', p.data->>'time', 'dur', p.data->>'dur', 'book', p.data->>'book',
      'issued', (p.issued_at at time zone 'Asia/Kuwait')::date, 'until', p.until,
      'status', case when coalesce(p.revoked, false) then 'ملغى' when p.until < td then 'منتهٍ' else 'ساري' end) order by p.until desc), '[]')
    from permits p where p.until >= td - 365
      and (p.act_id = any(ids) or (a.role = 'شيخ' and coalesce(p.act_id, '') = '' and pa_lect_match(p.data->>'sheikh', a.name)))));
end $f$;

-- تفاصيل موافقة واحدة من موافقات جالية الحساب: بيانات القسم (refs.docs) ونص الكتاب من وثيقة (watheqa_docs) إن وُجد.
-- الأرقام من 12 خانة في نص الكتاب (أرقام مدنية غالبًا) تُخفى. المرفقات الأصلية لكتب وثيقة غير محفوظة في النظام؛ تُعاد الكتب المرتبطة بأرقامها.
create or replace function public.portal_me_approval(p_s text, p_no text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a portal_accounts := pa_acc(p_s); d jsonb; w watheqa_docs; td text := to_char((now() at time zone 'Asia/Kuwait')::date, 'YYYY-MM-DD');
begin
  select x into d from refs r, jsonb_array_elements(r.data->'list') x where r.id = 'docs' and x->>'no' = p_no and x->>'comm' = a.comm limit 1;
  if d is null then raise exception 'الموافقة غير موجودة'; end if;
  select * into w from watheqa_docs where no = p_no order by synced_at desc nulls last limit 1;
  return jsonb_build_object('ok', true, 'no', d->>'no', 'subj', coalesce(nullif(d->>'subj', ''), w.subj), 'start', coalesce(d->>'start', d->>'date'), 'end', d->>'end',
    'status', case when d->>'end' < td then 'منتهية' else 'سارية' end,
    'answer', (select ra.answer from renew_answers ra where ra.doc_no = p_no limit 1),
    'from', w.sender, 'to', w.to_whom, 'date', coalesce(w.doc_date, d->>'date'), 'signer', w.signer, 'kind', w.kind,
    'body', left(regexp_replace(coalesce(w.body, ''), '[0-9٠-٩]{12}', '••••••••••••', 'g'), 6000),
    'related', (select coalesce(jsonb_agg(distinct v), '[]') from unnest(array_remove(array[d->>'orig', d->>'appr'] || coalesce(w.refs, '{}'), null)) v where v <> '' and v <> p_no));
end $f$;

revoke all on function public.portal_me_permits(text), public.portal_me_approval(text, text) from public;
grant execute on function public.portal_me_permits(text), public.portal_me_approval(text, text) to anon, authenticated;
