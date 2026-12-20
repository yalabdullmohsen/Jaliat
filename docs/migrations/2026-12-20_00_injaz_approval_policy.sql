-- Registry-backed formal-approval policy. No status changes, approvals, issuance or account access.
begin;
set local lock_timeout='3s';
create or replace function private.injaz_head_required(p_dept text)
returns boolean language sql stable security definer set search_path=pg_catalog,public as $f$
 select case when p_dept is null or not coalesce(p_dept=any(public.jl_secs()),false) then true
         else exists(select 1 from public.dept_heads h where h.dept=p_dept and h.ended_at is null) end
$f$;
revoke all on function private.injaz_head_required(text) from public,anon,authenticated;

create or replace function private.injaz_assigned_head(p_dept text)
returns boolean language sql stable security definer set search_path=pg_catalog,public as $f$
 select coalesce(auth.uid() is not null and p_dept is not null and p_dept=public.cur_dept_strict()
    and public.dept_ok(p_dept) and p_dept=any(public.jl_secs()) and exists(
      select 1 from public.dept_heads h join public.profiles p on p.id=h.user_id
      where h.user_id=auth.uid() and h.dept=p_dept and h.ended_at is null
        and p.active and p.dept=p_dept and p.role in ('editor','admin')),false)
$f$;
revoke all on function private.injaz_assigned_head(text) from public,anon,authenticated;

create or replace function public.injaz_approval_policy()
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public as $f$
declare d text:=public.cur_dept_strict();
begin
 if auth.uid() is null or public.my_role() is null or d is null or not coalesce(public.dept_ok(d),false)
 then raise exception 'اختر قسمًا متاحًا لحسابك.' using errcode='42501'; end if;
 return jsonb_build_object('dept',d,'required',private.injaz_head_required(d),
   'can_approve',private.injaz_assigned_head(d),'head_available',exists(
     select 1 from public.dept_heads h join public.profiles p on p.id=h.user_id
      where h.dept=d and h.ended_at is null and p.dept=d and p.active and p.role in ('editor','admin')));
end
$f$;
revoke all on function public.injaz_approval_policy() from public,anon,authenticated;
grant execute on function public.injaz_approval_policy() to authenticated;
commit;
