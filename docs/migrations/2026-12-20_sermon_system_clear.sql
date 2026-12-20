-- Direct, explicit cancellation of ONE sermon register entry by the active system administrator.
-- Existing corrections, archival mechanism, scope and financial locks are preserved.
begin;
set local lock_timeout='3s';
do $$ begin
 if md5(pg_get_functiondef('public.sermon_correction_decide(bigint[],boolean,text)'::regprocedure))<>'b899ea65b351808f0a246437e6a56a3d' then
   raise exception 'The correction policy changed; re-review before deployment.';
 end if;
end $$;
create function public.sermon_clear_now(p_id bigint,p_expected_updated_at timestamptz,p_reason text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $f$
declare
 d text:=public.cur_dept_strict(); me uuid:=auth.uid(); rowv public.sermons;
 c_id bigint; cnt int; applied int; why text:=btrim(coalesce(p_reason,''));
begin
 if me is null or d is distinct from 'com_m' or private.injaz_official_approver_role(d) is distinct from 'system_admin' then
   raise exception 'مسح قيد الخطبة مباشرة لمدير النظام ضمن قسم الخطب فقط' using errcode='42501';
 end if;
 if p_id is null or length(why) not between 3 and 600 then
   raise exception 'اكتب سبب المسح من 3 إلى 600 حرف' using errcode='22023';
 end if;
 -- Lock any existing review first, in the same order as sermon_correction_decide.
 select count(*),min(c.id) into cnt,c_id from (
   select id from public.sermon_corrections
   where dept=d and sermon_id=p_id and status='pending' order by id for update
 ) c;
 if cnt>1 then raise exception 'لهذا القيد أكثر من طلب إلغاء معلّق؛ راجع الطلبات أولًا' using errcode='55000'; end if;
 select * into rowv from public.sermons s where s.id=p_id and s.dept=d for update;
 if not found then
   if exists(select 1 from public.sermons_cancelled a where a.id=p_id and a.dept=d) then
     return jsonb_build_object('cleared',true,'already',true);
   end if;
   raise exception 'قيد الخطبة غير موجود في قسمك' using errcode='P0002';
 end if;
 if rowv.updated_at is distinct from p_expected_updated_at then
   raise exception 'تغيّر سجل الخطبة؛ حدّثه قبل المسح' using errcode='40001';
 end if;
 if public.reward_month_locked(to_char(rowv.fri,'YYYY-MM'),d) is distinct from false then
   raise exception 'كشف الشهر مقفل؛ يصحّح القيد بتسوية بدل المسح' using errcode='55000';
 end if;
 if c_id is null then
   insert into public.sermon_corrections(sermon_id,reason,snapshot,dept,requested_by)
   values(rowv.id,why,to_jsonb(rowv),d,me) returning id into c_id;
 end if;
 -- Existing decision function archives the entry, enforces financial lock again
 -- and attributes the decision to the authenticated actor. No pending approval remains.
 applied:=public.sermon_correction_decide(array[c_id],true,why);
 if applied<>1 then raise exception 'لم يكتمل المسح؛ حدّث السجل وحاول من جديد' using errcode='40001'; end if;
 return jsonb_build_object('cleared',true,'already',false);
end
$f$;
revoke all on function public.sermon_clear_now(bigint,timestamptz,text) from public,anon,authenticated;
grant execute on function public.sermon_clear_now(bigint,timestamptz,text) to authenticated;
commit;
