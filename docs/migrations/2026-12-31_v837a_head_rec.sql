-- v837a (أمر يوسف 31/12/2026): رئيس القسم يعدّل بيانات التسجيل ويحذفه ويمسح قيد الخطبة مباشرة، بلا طلب ينتظر نفسه. غيره كما كان: يرفع طلبًا.
-- الأصل يبقى محفوظًا: الحذف في rec_deletions وسجل التدقيق، وقيد الخطبة في sermons_cancelled، والتعديل بقيمه السابقة في sensitive_audit. وكشف الشهر المقفل يبقى مقفلًا.
create or replace function public.rec_delete_now(p_rec uuid, p_reason text default null) returns jsonb
 language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare r public.sermon_recs; n bigint; rs text := left(btrim(coalesce(p_reason, '')), 300);
begin
  select * into r from public.sermon_recs where id = p_rec for update;
  if r.id is null or r.dept is distinct from public.cur_dept() then raise exception 'التسجيل غير موجود' using errcode = 'P0002'; end if;
  if not public.is_dept_head(r.dept) then raise exception 'الحذف المباشر لرئيس القسم' using errcode = '42501'; end if;
  select d.id into n from public.rec_deletions d where d.rec_id = p_rec and d.status = 'pending' order by d.id limit 1 for update;
  if n is null then
    insert into public.rec_deletions (rec_id, dept, kind, khatib, comm, mosque, fri, path, reason, requested_by)
      values (r.id, r.dept, coalesce(r.kind, 'sermon'), r.khatib, r.comm, r.mosque, r.fri, r.path, coalesce(nullif(rs, ''), 'حذفه رئيس القسم'), auth.uid()) returning id into n;
  end if;
  return public.rec_del_decide(n, true, nullif(rs, ''));
end $f$;
revoke all on function public.rec_delete_now(uuid, text) from public, anon;
grant execute on function public.rec_delete_now(uuid, text) to authenticated;

create or replace function public.rec_edit(p_rec uuid, p jsonb) returns jsonb
 language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare r public.sermon_recs; o public.sermon_recs; kh text := left(btrim(coalesce(p ->> 'khatib', '')), 120); ms text := left(btrim(coalesce(p ->> 'mosque', '')), 160); cm text := btrim(coalesce(p ->> 'comm', '')); kd text := p ->> 'kind'; f date;
begin
  select * into o from public.sermon_recs where id = p_rec for update;
  if o.id is null or o.dept is distinct from public.cur_dept() then raise exception 'التسجيل غير موجود' using errcode = 'P0002'; end if;
  if not public.is_dept_head(o.dept) then raise exception 'تعديل بيانات التسجيل لرئيس القسم' using errcode = '42501'; end if;
  if kh = '' or ms = '' then raise exception 'اكتب اسم الخطيب والمسجد' using errcode = '22023'; end if;
  if coalesce(kd, '') not in ('sermon', 'lesson') then raise exception 'اختر خطبة أو درسًا' using errcode = '22023'; end if;
  if coalesce(p ->> 'fri', '') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'اختر التاريخ' using errcode = '22023'; end if;
  f := (p ->> 'fri')::date;
  if f > (now() at time zone 'Asia/Kuwait')::date then raise exception 'التاريخ لم يحن بعد' using errcode = '22023'; end if;
  if cm is distinct from o.comm and not exists (select 1 from public.refs x, jsonb_array_elements(x.data -> 'list') c where x.id = public.jl_ref('comms') and x.dept = o.dept and c ->> 'name' = cm) then
    raise exception 'الجالية غير متاحة في هذا القسم' using errcode = '22023'; end if;
  update public.sermon_recs set khatib = kh, mosque = ms, comm = cm, kind = kd, fri = f, act_id = case when kd = 'sermon' then null else act_id end,
      proof = coalesce(proof, '{}') || jsonb_build_object('edited', jsonb_build_object('by', auth.uid(), 'at', now())) where id = p_rec returning * into r;
  insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op, old_v, new_v) values (auth.uid(), public.my_role(), 'sermon_recs', p_rec::text, 'rec_edit',
    jsonb_build_object('khatib', o.khatib, 'mosque', o.mosque, 'comm', o.comm, 'kind', o.kind, 'fri', o.fri, 'act_id', o.act_id, 'kh_id', o.kh_id), jsonb_build_object('khatib', r.khatib, 'mosque', r.mosque, 'comm', r.comm, 'kind', r.kind, 'fri', r.fri, 'act_id', r.act_id, 'kh_id', r.kh_id));
  insert into public.audit (tbl, row_id, action, summary, dept) values ('sermon_recs', p_rec::text, 'UPDATE', concat_ws(' · ', case when r.kind = 'lesson' then 'تسجيل درس' else 'تسجيل خطبة' end, r.khatib, r.mosque), r.dept);
  return jsonb_build_object('id', r.id, 'khatib', r.khatib, 'mosque', r.mosque, 'comm', r.comm, 'kind', r.kind, 'fri', r.fri, 'kh_id', r.kh_id, 'act_id', r.act_id, 'proof', r.proof);
end $f$;
revoke all on function public.rec_edit(uuid, jsonb) from public, anon;
grant execute on function public.rec_edit(uuid, jsonb) to authenticated;

-- لا إشعار لمن قرّر بنفسه
select private.fn_patch('public.rec_del_decide(bigint,boolean,text)', $a$perform public.notify(d.requested_by, 'rec_delete',$a$, $b$perform public.notify(nullif(d.requested_by, auth.uid()), 'rec_delete',$b$);
select private.fn_patch('public.sermon_clear_now(bigint,timestamp with time zone,text)', $a$private.injaz_official_approver_role(d) is distinct from 'system_admin' then
   raise exception 'مسح قيد الخطبة مباشرة لمدير النظام ضمن قسم الخطب فقط'$a$, $b$private.injaz_can_officially_approve(d) is not true then
   raise exception 'مسح قيد الخطبة مباشرة لرئيس القسم أو مدير النظام'$b$);
do $$ begin if strpos(pg_get_functiondef('public.sermon_clear_now(bigint,timestamp with time zone,text)'::regprocedure), 'injaz_can_officially_approve') = 0 or strpos(pg_get_functiondef('public.rec_del_decide(bigint,boolean,text)'::regprocedure), 'nullif(d.requested_by, auth.uid())') = 0 then raise exception 'لم يكتمل v837a'; end if; end $$;
