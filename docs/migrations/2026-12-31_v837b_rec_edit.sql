-- v837b (مراجعة مستقلة لـv837a): تغيير الشخص يسقط رقم السابق، والربط بالمسجد يُحسب من جديد في كل تعديل، والخطبة يوم جمعة
create or replace function public.rec_edit(p_rec uuid, p jsonb) returns jsonb
 language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare r public.sermon_recs; o public.sermon_recs; kh text := left(btrim(coalesce(p ->> 'khatib', '')), 120); ms text := left(btrim(coalesce(p ->> 'mosque', '')), 160); cm text := btrim(coalesce(p ->> 'comm', '')); kd text := p ->> 'kind'; f date; same boolean;
begin
  select * into o from public.sermon_recs where id = p_rec for update;
  if o.id is null or o.dept is distinct from public.cur_dept() then raise exception 'التسجيل غير موجود' using errcode = 'P0002'; end if;
  if not public.is_dept_head(o.dept) then raise exception 'تعديل بيانات التسجيل لرئيس القسم' using errcode = '42501'; end if;
  if kh = '' or ms = '' then raise exception 'اكتب اسم الخطيب والمسجد' using errcode = '22023'; end if;
  if coalesce(kd, '') not in ('sermon', 'lesson') then raise exception 'اختر خطبة أو درسًا' using errcode = '22023'; end if;
  if coalesce(p ->> 'fri', '') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'اختر التاريخ' using errcode = '22023'; end if;
  f := (p ->> 'fri')::date;
  if f > (now() at time zone 'Asia/Kuwait')::date then raise exception 'التاريخ لم يحن بعد' using errcode = '22023'; end if;
  -- خطبة بغير يوم الجمعة لا تظهر في أي خانة. القديم المحفوظ كذلك يُعدَّل اسمه بلا منع
  if kd = 'sermon' and extract(dow from f) <> 5 and (f, kd) is distinct from (o.fri, o.kind) then raise exception 'تاريخ خطبة الجمعة يجب أن يكون يوم جمعة' using errcode = '22023'; end if;
  if cm is distinct from o.comm and not exists (select 1 from public.refs x, jsonb_array_elements(x.data -> 'list') c where x.id = public.jl_ref('comms') and x.dept = o.dept and c ->> 'name' = cm) then
    raise exception 'الجالية غير متاحة في هذا القسم' using errcode = '22023'; end if;
  -- شخص آخر: الرقم المدني لصاحب الحساب السابق لا يبقى دليلًا عليه، وإلا اعتُمدت الخطبة لغير صاحبها. يبقى إن كان الاسم نفسه أو اسم صاحب الرقم في كشف الخطباء
  same := coalesce(private.fs_name(o.khatib) = private.fs_name(kh), false) or exists (select 1 from public.khatibs k where k.dept = o.dept and coalesce(o.proof ->> 'civil', '') <> ''
      and ((btrim(k.data ->> 'pid') = o.proof ->> 'civil' and private.fs_name(k.data ->> 'pri') = private.fs_name(kh)) or (btrim(k.data ->> 'bid') = o.proof ->> 'civil' and private.fs_name(k.data ->> 'bak') = private.fs_name(kh))));
  update public.sermon_recs set khatib = kh, kh_id = null, mosque = ms, comm = cm, kind = kd, fri = f, act_id = case when kd = 'sermon' then null else act_id end,
      proof = case when same then coalesce(proof, '{}') else coalesce(proof, '{}') - 'civil' end
        || jsonb_build_object('edited', jsonb_build_object('by', auth.uid(), 'at', now()) || case when not same and proof ? 'civil' then jsonb_build_object('civil_was', proof ->> 'civil') else '{}' end) where id = p_rec returning * into r;
  insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op, old_v, new_v) values (auth.uid(), public.my_role(), 'sermon_recs', p_rec::text, 'rec_edit',
    jsonb_build_object('khatib', o.khatib, 'mosque', o.mosque, 'comm', o.comm, 'kind', o.kind, 'fri', o.fri, 'act_id', o.act_id, 'kh_id', o.kh_id), jsonb_build_object('khatib', r.khatib, 'mosque', r.mosque, 'comm', r.comm, 'kind', r.kind, 'fri', r.fri, 'act_id', r.act_id, 'kh_id', r.kh_id));
  insert into public.audit (tbl, row_id, action, summary, dept) values ('sermon_recs', p_rec::text, 'UPDATE', concat_ws(' · ', case when r.kind = 'lesson' then 'تسجيل درس' else 'تسجيل خطبة' end, r.khatib, r.mosque), r.dept);
  return jsonb_build_object('id', r.id, 'khatib', r.khatib, 'mosque', r.mosque, 'comm', r.comm, 'kind', r.kind, 'fri', r.fri, 'kh_id', r.kh_id, 'act_id', r.act_id, 'proof', r.proof);
end $f$;
