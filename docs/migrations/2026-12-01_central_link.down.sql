-- تراجع JL-LINK: يحذف المحفّزين والدوال الجديدة، ويعيد staff_profile_decide إلى نسخة JL-PROFILE-ALL (تنسخ إلى khatibs وkhatib_bank بنفسها).
-- لا يمس أي بيانات: ما زامنه المحفّز قبل التراجع يبقى كما هو.

begin;
drop trigger if exists pa_person_sync on public.portal_accounts;
drop trigger if exists sr_notify on public.sermon_reports;
drop function if exists public.pa_person_sync();
drop function if exists public.sr_notify();
drop function if exists public.staff_portal_inbox();
drop function if exists public.portal_me_requests(text);
drop function if exists public.pa_renew_req(text);
create or replace function public.staff_profile_decide(p_id uuid, p_ok boolean, p_reason text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare q portal_profile_requests; a portal_accounts; n jsonb; m text; c0 text; c1 text; kh boolean;
begin
  if my_role() is null or not dept_ok('com_m') then raise exception 'غير مصرح'; end if;
  select * into q from portal_profile_requests where id = p_id and status = 'pending' for update;
  if not found then raise exception 'الطلب غير موجود أو تمت معالجته'; end if;
  if not p_ok then
    if coalesce(trim(p_reason), '') = '' then raise exception 'اكتب سبب الرفض'; end if;
    update portal_profile_requests set status = 'rejected', reason = left(trim(p_reason), 300), decided_by = auth.uid(), decided_at = now() where id = p_id;
    return jsonb_build_object('ok', true);
  end if;
  select * into a from portal_accounts where id = q.account_id;
  if not found or not a.active or a.role <> 'شيخ' then raise exception 'الحساب غير مفعّل'; end if;
  n := q.new_data; c0 := a.civil; c1 := coalesce(n->>'civil', c0); kh := pa_is_khatib(c0);
  m := pa_profile_check(n, kh); if m is not null then raise exception '%', m; end if;
  if c1 <> c0 then
    if exists (select 1 from portal_accounts x where x.civil = c1 and x.comm in (select y.comm from portal_accounts y where y.civil = c0)) then raise exception 'الرقم المدني الجديد مسجّل لحساب آخر في الجالية نفسها'; end if;
    if kh and exists (select 1 from khatib_bank where cid = c1) then raise exception 'الرقم المدني الجديد له سجل آيبان آخر، راجع سجل الآيبان'; end if;
  end if;
  update portal_accounts set name = coalesce(n->>'name', name), phone = coalesce(n->>'phone', phone), civil = c1 where civil = c0 and role = 'شيخ';
  if kh then
    if c1 <> c0 then
      update khatib_bank set cid = c1, updated_at = now(), updated_by = auth.uid() where cid = c0;
      update khatibs set data = data || jsonb_build_object('pid', c1) where data->>'pid' = c0;
      update khatibs set data = data || jsonb_build_object('bid', c1) where data->>'bid' = c0;
    end if;
    if n ? 'phone' then
      update khatibs set data = data || jsonb_build_object('pph', n->>'phone') where data->>'pid' = c1;
      update khatibs set data = data || jsonb_build_object('bph', n->>'phone') where data->>'bid' = c1;
    end if;
    if n ? 'name' then update khatib_bank set name = n->>'name', updated_at = now(), updated_by = auth.uid() where cid = c1; end if;
    if n ? 'iban' then
      insert into khatib_bank(cid, name, iban, bank, updated_at, updated_by, issue)
      values (c1, coalesce(n->>'name', a.name), n->>'iban', case substr(n->>'iban', 5, 4) when 'KFHO' then 'بيت التمويل الكويتي' when 'COMB' then 'البنك التجاري' when 'NBOK' then 'بنك الكويت الوطني' when 'GULB' then 'بنك الخليج' when 'KWIB' then 'بنك الكويت الدولي' when 'BRGN' then 'بنك برقان' when 'BBYN' then 'بنك بوبيان' when 'WRBA' then 'بنك وربة' when 'ABKK' then 'البنك الأهلي' end, now(), auth.uid(), null)
      on conflict (cid) do update set iban = excluded.iban, bank = coalesce(excluded.bank, khatib_bank.bank), issue = null, updated_at = now(), updated_by = auth.uid();
    end if;
  end if;
  update portal_profile_requests set status = 'approved', decided_by = auth.uid(), decided_at = now() where id = p_id;
  return jsonb_build_object('ok', true, 'phone', coalesce(n->>'phone', a.phone), 'name', coalesce(n->>'name', a.name));
end $f$;

revoke all on function public.staff_profile_decide(uuid, boolean, text) from public, anon;
grant execute on function public.staff_profile_decide(uuid, boolean, text) to authenticated;

commit;
