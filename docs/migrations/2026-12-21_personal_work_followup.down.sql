-- Roll back the app first. Preserve personal follow-up history for a future redeploy.
begin;
revoke all on public.personal_work_followup from public, anon, authenticated;
commit;
