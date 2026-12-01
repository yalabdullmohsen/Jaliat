-- تراجع JL-AUDIT-DB: يعيد الصلاحيات ويحذف الإضافات (الإصلاحات الوظيفية لا تُعاد إلى نسختها المعطوبة)
grant execute on function public.permit_check_act(text), public.permit_missing(jsonb), public.permit_epoch_day(),
  public.permit_appr_date(text), public.pa_acc_nr(text), public.pa_rec_ok(portal_accounts, text, text, text),
  public.journey_typical(), public.ev_permit_miss_acts(), public.ev_permit_miss_wq(), public.permits_portal_push_trg(),
  public.wq_hall_sync_trg(), public.wq_sync_close_from_settings()
  to anon, authenticated;
drop function if exists public.staff_tour_done(text);
drop index if exists public.sermon_reports_account_id_idx;
drop index if exists public.portal_profile_requests_decided_by_idx;
do $$ declare t text; p text; begin
  foreach t in array array['khatib_reserve','khatib_swaps'] loop
    p := case t when 'khatib_reserve' then 'kr' else 'ks' end;
    execute format('drop policy if exists %I on public.%I', p || ': editors insert', t);
    execute format('drop policy if exists %I on public.%I', p || ': editors update', t);
    execute format('drop policy if exists %I on public.%I', p || ': editors delete', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select my_role()) = any (array[''admin'',''editor''])) with check ((select my_role()) = any (array[''admin'',''editor'']))', p || ': editors write', t);
  end loop; end $$;
