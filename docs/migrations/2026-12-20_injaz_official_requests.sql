
-- Internal official decisions only. Existing approved records, incoming official
-- documents and independently authorized permit operations are not rewritten.
create or replace function private.injaz_requests_approval_guard()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  old_kind text;
  new_kind text := new.data->>'kind';
  old_hall boolean := false;
  new_hall boolean := coalesce(new_kind = 'حجز قاعة' and new.data->>'src' = 'portal', false);
begin
  if new.status is distinct from 'معتمد' then return new; end if;
  if tg_op = 'UPDATE' then
    old_kind := old.data->>'kind';
    old_hall := coalesce(old_kind = 'حجز قاعة' and old.data->>'src' = 'portal', false);
    if old.status = 'معتمد' and new.dept is not distinct from old.dept
       and new_kind is not distinct from old_kind and old_hall = new_hall then return new; end if;
    if new.dept is distinct from old.dept or old_hall <> new_hall or (new_kind is distinct from old_kind
      and (new_kind in ('حجز قاعة','استبدال خطيب','تعديل','إيقاف','تحديث بيانات')
        or old_kind in ('حجز قاعة','استبدال خطيب','تعديل','إيقاف','تحديث بيانات'))) then
      raise exception 'احفظ نوع الطلب وقسمه أولًا قبل تسجيل القرار' using errcode = '42501';
    end if;
  end if;
  -- Booking owns both sides of its confirmation/synchronization policy.
  if new_hall then return new; end if;
  if not coalesce(private.injaz_can_officially_approve(new.dept), false) then
    raise exception 'الاعتماد الرسمي لرئيس القسم المكلّف أو مدير النظام فقط' using errcode = '42501';
  end if;
  if new_kind in ('تعديل','إيقاف') and
     (not coalesce(public.perm_area_can('requests','edit'), false)
      or not coalesce(public.perm_area_can('acts','edit'), false)) then
    raise exception 'لا تملك صلاحية تعديل الأنشطة' using errcode = '42501';
  end if;
  if new_kind = 'استبدال خطيب' and
     (not coalesce(public.perm_area_can('requests','edit'), false)
      or not coalesce(public.perm_area_can('sermons','add'), false)) then
    raise exception 'لا تملك صلاحية اعتماد الاستبدال' using errcode = '42501';
  end if;
  return new;
end
$function$;

revoke all on function private.injaz_requests_approval_guard() from public, anon, authenticated;
drop trigger if exists z00_injaz_requests_approval_gate on public.requests;
create trigger z00_injaz_requests_approval_gate before insert or update on public.requests
  for each row execute function private.injaz_requests_approval_guard();

CREATE OR REPLACE FUNCTION public.act_edit_approve(p_req uuid, p_mosque text DEFAULT NULL::text, p_comm text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.requests := private.req_staff(p_req, array['تعديل', 'إيقاف']); d jsonb; ed text;
begin
  if not coalesce(public.perm_area_can('requests', 'edit'), false) or not coalesce(public.perm_area_can('acts', 'edit'), false) then raise exception 'لا تملك صلاحية تعديل الأنشطة' using errcode = '42501'; end if;
  select * into r from public.requests where id = p_req for update;
  if not found or r.dept is distinct from public.cur_dept() or not coalesce(public.dept_ok(r.dept), false)
     or not coalesce(r.data->>'kind' in ('تعديل','إيقاف'), false) then
    raise exception 'الطلب غير موجود' using errcode = '42501';
  end if;
  if r.status in ('معتمد','مكتمل','مرفوض','ملغى') then raise exception 'الطلب مُغلق من قبل'; end if;
  if not coalesce(private.injaz_can_officially_approve(r.dept), false) then
    raise exception 'الاعتماد الرسمي لرئيس القسم المكلّف أو مدير النظام فقط' using errcode = '42501';
  end if;
  d := r.data;
  if nullif(p_mosque, '') is not null then d := jsonb_set(d, '{edit,mosque_id}', to_jsonb(p_mosque)); end if;
  if nullif(p_comm, '') is not null then d := jsonb_set(d, '{edit,to_comm}', to_jsonb(p_comm)); end if;
  ed := case when d->>'kind' = 'إيقاف' then 'stop' else d->'edit'->>'ed' end;
  d := d || jsonb_build_object('reply', case ed when 'stop' then 'تم إيقاف النشاط في النظام.' when 'notmine' then 'تم تصحيح النشاط، ولم يعد مسجلًا ضمن أنشطتكم.' when 'mine' then 'تم تسجيل النشاط ضمن أنشطتكم.' else 'تم تعديل النشاط بالبيانات المطلوبة.' end, 'done', jsonb_build_object('at', now(), 'by', auth.uid()));
  if jsonb_typeof(d->'ack') is distinct from 'object' then d := d || jsonb_build_object('ack', jsonb_build_object('at', now(), 'by', auth.uid(), 'via', 'done')); end if;
  update public.requests set data = d, status = 'معتمد', updated_at = now() where id = r.id returning * into r;
  return jsonb_build_object('req', (select to_jsonb(q) from public.requests q where q.id = r.id), 'act', (select to_jsonb(a) from public.acts a where a.id = r.data->>'act_ref' and a.dept = r.dept));
end $function$;

CREATE OR REPLACE FUNCTION public.subst_approve(p_req uuid, p_kh text DEFAULT NULL::text, p_cid text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.requests := private.subst_staff(p_req); d jsonb; c text := nullif(regexp_replace(coalesce(p_cid, ''), '\s', '', 'g'), '');
begin
  if not coalesce(public.perm_area_can('requests', 'edit'), false) or not coalesce(public.perm_area_can('sermons', 'add'), false) then raise exception 'لا تملك صلاحية اعتماد الاستبدال' using errcode = '42501'; end if;
  if not coalesce(private.injaz_can_officially_approve(r.dept), false) then
    raise exception 'الاعتماد الرسمي لرئيس القسم المكلّف أو مدير النظام فقط' using errcode = '42501';
  end if;
  if r.status = 'معتمد' then raise exception 'الطلب معتمد من قبل'; end if;
  if c is not null then if c !~ '^\d{12}$' then raise exception 'الرقم المدني 12 رقمًا'; end if;
    insert into private.subst_civil (req_id, cid, by_staff) values (r.id, c, true) on conflict (req_id) do update set cid = excluded.cid, by_staff = true, at = now(); end if;
  d := r.data; if nullif(p_kh, '') is not null then d := jsonb_set(d, '{acts,0,kh_id}', to_jsonb(p_kh)); end if;
  d := d || jsonb_build_object('reply', 'تم اعتماد استبدال الخطيب للجمع المطلوبة.', 'done', jsonb_build_object('at', now(), 'by', auth.uid()));
  if coalesce(d->'ack', 'null') = 'null' then d := d || jsonb_build_object('ack', jsonb_build_object('at', now(), 'by', auth.uid(), 'via', 'done')); end if;
  update public.requests set data = d, status = 'معتمد', updated_at = now() where id = r.id;
  return (select to_jsonb(q) from public.requests q where q.id = r.id);
end $function$;
