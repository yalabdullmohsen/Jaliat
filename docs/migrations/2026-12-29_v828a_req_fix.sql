-- v828a (أمر يوسف 29/12/2026): الموظف يصحّح ما أخطأ فيه المنسق في طلبه. الخانات المسموحة وحدها، وما تغيّر يُسجَّل في الطلب والتدقيق، ولا إشعار ولا تغيير للحالة
create or replace function private.req_fix_val(k text, v jsonb) returns text language sql immutable set search_path to 'pg_catalog', 'public' as $f$
  select coalesce(nullif(case when jsonb_typeof(v) = 'array' then (select string_agg(case when k = 'days' then (array['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'])[x::int + 1] when x ~ '^\d{4}-\d\d-\d\d$' then to_char(x::date, 'DD/MM/YYYY') else x end, '، ' order by o) from jsonb_array_elements_text(v) with ordinality t(x, o))
    when v #>> '{}' ~ '^\d{4}-\d\d-\d\d$' then to_char((v #>> '{}')::date, 'DD/MM/YYYY') else v #>> '{}' end, ''), 'فارغ') $f$;
create or replace function private.req_fix_diff(p_old jsonb, p_new jsonb, p_pre text) returns text[] language sql immutable set search_path to 'pg_catalog', 'public' as $f$
  select coalesce(array_agg(p_pre || t.l || ': ' || left(private.req_fix_val(t.k, p_old->t.k), 90) || ' ← ' || left(private.req_fix_val(t.k, p_new->t.k), 90) order by t.o), '{}')
  from (values (1,'type','النوع'),(2,'title','العنوان'),(3,'mosRaw','المسجد'),(4,'mosque','المسجد'),(5,'area','المنطقة'),(6,'gov','المحافظة'),(7,'days','الأيام'),(8,'day','التاريخ'),(9,'time','الوقت'),(10,'from','من الساعة'),(11,'to','إلى الساعة'),(12,'lect','المحاضر'),(13,'people','الحضور'),
    (14,'start','البداية'),(15,'end','النهاية'),(16,'docNo','رقم الموافقة'),(17,'summary','النبذة'),(18,'sub','البديل'),(22,'khatib','الخطيب الأساسي'),(19,'subPhone','هاتف البديل'),(20,'reason','السبب'),(21,'fridays','الجمع')) t(o, k, l)
  where coalesce(nullif(p_old->t.k, 'null'), '""') is distinct from coalesce(nullif(p_new->t.k, 'null'), '""') and private.req_fix_val(t.k, p_old->t.k) <> private.req_fix_val(t.k, p_new->t.k)
    and not (t.k = 'mosque' and (coalesce(p_new->>'type', '') <> 'استبدال خطيب' and p_new ? 'mosRaw')) $f$;
create or replace function public.req_fix(p_id uuid, p jsonb) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare r public.requests; b public.bookings; d jsonb; k text; v jsonb; w jsonb; o jsonb; i int; L text[] := '{}'; kd text; ok_ text[]; nm text; hold text; t date := (now() at time zone 'Asia/Kuwait')::date; z text; kid text; knm text;
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') or not coalesce(public.perm_area_can('requests', 'edit'), false) then raise exception 'لا تملك صلاحية تعديل الطلبات' using errcode = '42501'; end if;
  if jsonb_typeof(p) is distinct from 'object' or p = '{}' or p - '{acts,hall,edit,notes}'::text[] <> '{}' then raise exception 'صيغة غير صالحة' using errcode = '22023'; end if;
  select * into r from public.requests where id = p_id and dept = public.cur_dept() and coalesce(public.dept_ok(dept), false) for update;
  if r.id is null then raise exception 'الطلب غير موجود' using errcode = '42501'; end if;
  kd := coalesce(r.data->>'kind', 'جديد'); d := r.data;
  if r.status in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') then raise exception 'انتهى هذا الطلب، ولا تُعدَّل بياناته'; end if;
  if r.data->>'src' is distinct from 'portal' or not kd = any (array['جديد', 'تجديد', 'نشاط غير مسجل', 'حجز قاعة', 'استبدال خطيب', 'تعديل']) then raise exception 'هذا النوع من الطلبات لا تُعدَّل بياناته'; end if;
  for k, v in select * from jsonb_each(p) loop
    if jsonb_typeof(v) is distinct from 'object' or not v ? 'was' or not v ? 'now' then raise exception 'صيغة غير صالحة' using errcode = '22023'; end if;
    if (k = 'hall') <> (kd = 'حجز قاعة') and k in ('hall', 'acts') or k = 'edit' and (kd <> 'تعديل' or d->'edit'->>'ed' is distinct from 'edit') or k = 'acts' and kd = 'تعديل' then raise exception 'خانة لا تخص هذا الطلب' using errcode = '22023'; end if;
    if coalesce(d->k, 'null') is distinct from coalesce(v->'was', 'null') then raise exception 'تغيّر الطلب قبل حفظك، افتحه من جديد'; end if;
    w := v->'now';
    if k = 'notes' then
      if jsonb_typeof(w) <> 'string' or length(w #>> '{}') > 4000 then raise exception 'صيغة غير صالحة' using errcode = '22023'; end if;
      if w is distinct from coalesce(d->k, '""') then d := d || jsonb_build_object(k, w); L := L || 'الملاحظات'::text; end if; continue; end if;
    if k = 'acts' then
      if jsonb_typeof(w) <> 'array' or jsonb_typeof(d->k) is distinct from 'array' or jsonb_array_length(w) <> jsonb_array_length(d->k) then raise exception 'صيغة غير صالحة' using errcode = '22023'; end if;
      ok_ := case when kd = 'استبدال خطيب' then '{mosque,kh_id,khatib,sub,subPhone,reason,fridays}'::text[] else '{type,title,mosque,mosRaw,area,gov,days,time,lect,people,start,end,docNo,summary}'::text[] end;
    else ok_ := case k when 'hall' then '{title,type,day,from,to,people}'::text[] else '{lect,mosque,time,days}'::text[] end; w := jsonb_build_array(w); end if;
    for i in 0 .. jsonb_array_length(w) - 1 loop
      o := case when k = 'acts' then d->k->i else d->k end; v := w->i;
      if jsonb_typeof(v) <> 'object' or v - ok_ is distinct from o - ok_ then raise exception 'خانة غير مسموحة' using errcode = '22023'; end if;
      if exists (select 1 from jsonb_each(v) x where x.key = any (ok_) and (length(x.value #>> '{}') > 1500 or case when x.key = 'days' then jsonb_typeof(x.value) <> 'array' or exists (select 1 from jsonb_array_elements(x.value) q where q::text !~ '^[0-6]$')
          when x.key = 'fridays' then jsonb_typeof(x.value) <> 'array' or exists (select 1 from jsonb_array_elements(x.value) q where q::text !~ '^"\d{4}-\d\d-\d\d"$') when x.key in ('start', 'end', 'day') then coalesce(x.value #>> '{}', '') !~ '^(\d{4}-\d\d-\d\d)?$'
          when x.key in ('from', 'to') then coalesce(x.value #>> '{}', '') !~ '^([01]\d|2[0-3]):[0-5]\d$' when x.key = 'people' then jsonb_typeof(x.value) not in ('string', 'number', 'null') else jsonb_typeof(x.value) not in ('string', 'null') end)) then raise exception 'قيمة غير صالحة' using errcode = '22023'; end if;
      if v->>'start' <> '' and v->>'end' <> '' and v->>'end' < v->>'start' then raise exception 'تاريخ النهاية قبل البداية'; end if;
      L := L || private.req_fix_diff(o, v, case when k = 'acts' and jsonb_array_length(w) > 1 then 'النشاط ' || (i + 1) || '، ' else '' end);
      kid := case kd when 'استبدال خطيب' then 'kh_id' else 'mosque' end; knm := case kd when 'استبدال خطيب' then 'mosque' else 'mosRaw' end;
      if k = 'acts' and v->>kid is distinct from o->>kid and v->>knm is not distinct from o->>knm then L := L || 'المسجد: رُبط بالسجل'::text; end if;
      if kd = 'استبدال خطيب' and btrim(coalesce(v->>'sub', '')) is distinct from btrim(coalesce(o->>'sub', '')) then delete from private.subst_civil s where s.req_id = r.id; end if;   /* الرقم المدني المحفوظ لصاحب الاسم السابق */
    end loop;
    d := d || jsonb_build_object(k, case when k = 'acts' then w else w->0 end);
  end loop;
  if L = '{}' then return jsonb_build_object('ok', true, 'same', true, 'row', to_jsonb(r)); end if;
  if p ? 'hall' then
    o := r.data->'hall'; v := d->'hall';
    if v->>'to' <= v->>'from' then raise exception 'وقت النهاية قبل البداية'; end if;
    if v->>'day' is distinct from o->>'day' and (coalesce(v->>'day', '') = '' or (v->>'day')::date < t) then raise exception 'اختر تاريخًا قادمًا'; end if;
    if coalesce(btrim(v->>'title'), '') = '' then raise exception 'اكتب عنوان النشاط'; end if;
    select * into b from public.bookings x where x.dept = r.dept and x.data->>'src' = 'portal' and x.data->>'req' = r.no::text order by x.created_at desc limit 1 for update;
    if b.id is not null then
      if not coalesce(public.perm_area_can('bookings', 'edit'), false) then raise exception 'لا تملك صلاحية تعديل الحجوزات' using errcode = '42501'; end if;
      if b.status <> 'طلب بلا موافقة' then raise exception 'بُتّ في هذا الحجز، عدّله من سجل القاعة'; end if;
      update public.bookings set day = (v->>'day')::date, t_from = (v->>'from')::time, t_to = (v->>'to')::time, data = data || jsonb_build_object('title', v->'title', 'type', v->'type', 'people', v->'people'), updated_at = now() where id = b.id;
    end if;
    /* الأسطر التي تكتبها البوابة في الملاحظات والموضوع تتبع الموعد الجديد */
    z := coalesce(d->>'notes', '');
    if z like (o->>'title') || ' (' || (o->>'type') || ')%' then z := (v->>'title') || ' (' || (v->>'type') || ')' || substr(z, length((o->>'title') || ' (' || (o->>'type') || ')') + 1); end if;
    z := replace(z, (o->>'day') || ' من ' || (o->>'from') || ' إلى ' || (o->>'to'), (v->>'day') || ' من ' || (v->>'from') || ' إلى ' || (v->>'to'));
    z := replace(z, 'الحضور المتوقع: ' || coalesce(o->>'people', ''), 'الحضور المتوقع: ' || coalesce(v->>'people', ''));
    d := d || jsonb_build_object('notes', z, 'subj', replace(coalesce(d->>'subj', ''), o->>'day', v->>'day'));
  elsif p ? 'acts' and jsonb_array_length(d->'acts') = 1 and coalesce(r.data->'acts'->0->>'type', '') <> '' and d->>'subj' = 'طلب ' || (r.data->'acts'->0->>'type') then
    d := d || jsonb_build_object('subj', 'طلب ' || (d->'acts'->0->>'type')); end if;
  select name into nm from public.profiles where id = auth.uid();
  d := d || jsonb_build_object('fixes', (select jsonb_agg(x order by n) from (select x, n from jsonb_array_elements(coalesce(d->'fixes', '[]') || jsonb_build_object('at', now(), 'by', auth.uid(), 'name', nm, 'l', to_jsonb(L))) with ordinality q(x, n) order by n desc limit 20) q));
  update public.requests set data = d, updated_at = now() where id = r.id returning * into r;
  insert into public.audit(user_id, tbl, row_id, action, summary, dept) values (auth.uid(), 'requests', r.id::text, 'UPDATE', left('تعديل طلب المنسق ط-' || r.no || '، ' || array_to_string(L, '، '), 500), r.dept);
  return jsonb_build_object('ok', true, 'row', to_jsonb(r), 'l', to_jsonb(L));
end $f$;
revoke all on function private.req_fix_val(text, jsonb), private.req_fix_diff(jsonb, jsonb, text) from public, anon, authenticated;
revoke all on function public.req_fix(uuid, jsonb) from public, anon; grant execute on function public.req_fix(uuid, jsonb) to authenticated;
