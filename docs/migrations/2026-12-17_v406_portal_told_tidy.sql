-- v406 (17/12/2026): إعادة كتابة staff_portal_told نصًا واحدًا واضحًا بدل الرقعة فوق v405، بلا تغيير سلوك. مطبّق على القاعدة الحية.
create or replace function public.staff_portal_told(p_kind text, p_id uuid) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare d text := public.cur_dept(); t text; c text; n int;
begin
  if my_role() is null or not dept_ok('com_m') then raise exception 'غير مصرح' using errcode = '42501'; end if;
  if p_kind = 'pin' then t := 'portal_pin_requests'; update portal_pin_requests set sent_at = now(), sent_by = auth.uid() where id = p_id and dept = d and status = 'done' and sent_at is null returning comm into c;
  elsif p_kind = 'signup' then t := 'portal_signups'; update portal_signups set sent_at = now(), sent_by = auth.uid() where id = p_id and dept = d and status in ('approved', 'rejected') and sent_at is null returning coalesce(comm, comm_new) into c;
  elsif p_kind = 'profile' then t := 'portal_profile_requests'; update portal_profile_requests set sent_at = now(), sent_by = auth.uid() where id = p_id and dept = d and status in ('approved', 'rejected') and sent_at is null returning comm into c;
  else raise exception 'نوع غير معروف'; end if;
  get diagnostics n = row_count; if n = 0 then return jsonb_build_object('ok', false, 'msg', 'عُلِّم من قبل، أو لم يُتخذ فيه قرار بعد'); end if;
  -- طلب آخر للشخص نفسه عُيّن رقمه معه: الإرسال واحد
  if p_kind = 'pin' then update portal_pin_requests r set sent_at = now(), sent_by = auth.uid() from portal_accounts a where a.id = r.account_id and r.dept = d and r.status = 'done' and r.sent_at is null
    and a.civil = (select z.civil from portal_pin_requests y join portal_accounts z on z.id = y.account_id where y.id = p_id); end if;
  insert into audit(tbl, row_id, action, summary, dept) values (t, p_id::text, 'SENT',
    case p_kind when 'pin' then 'أُرسل الرقم السري الجديد لصاحبه' when 'signup' then 'أُبلغ صاحب طلب الحساب بالقرار' else 'أُبلغ صاحب تحديث البيانات بالقرار' end || ' · ' || coalesce(c, ''), d);
  return jsonb_build_object('ok', true);
end $f$;
revoke all on function public.staff_portal_told(text, uuid) from public, anon; grant execute on function public.staff_portal_told(text, uuid) to authenticated;
