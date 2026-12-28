-- v800 (أمر يوسف 28/12/2026: إكمال تحسين البوابة للخطيب والمنسق ونائبه)
-- 46 من 47 خطيبًا مربوطون بكشف الخطباء بالرقم المدني، ولم يكن مسجد خطبتهم يظهر لهم، و13 منهم يرون بوابة فارغة.
-- قراءة وحدها: مساجد صاحب الجلسة نفسه من كشف الخطباء، وجُمع الاستبدال القادمة. بلا أسماء غيره ولا أرقام.
create or replace function public.portal_me_mymosques(p_s text) returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $$
declare a public.portal_accounts := public.pa_acc(p_s, true); td date := (now() at time zone 'Asia/Kuwait')::date;
begin
  if a.dept <> 'com_m' or a.role <> 'شيخ' or length(coalesce(a.civil, '')) <> 12 then return jsonb_build_object('ok', true, 'items', '[]'::jsonb); end if;
  return jsonb_build_object('ok', true, 'items', (select coalesce(jsonb_agg(z.j order by z.o, z.j->>'mosque'), '[]') from (
    select case when k.data->>'pid' = a.civil then 1 else 2 end o, jsonb_build_object('mosque', k.data->>'mosque', 'area', coalesce(k.data->>'area', ''),
      'who', case when k.data->>'pid' = a.civil then 'pri' else 'bak' end,
      'dates', case when k.data->>'pid' = a.civil then (select coalesce(jsonb_agg(s.fri order by s.fri), '[]') from public.khatib_swaps s where s.kh_id = k.id::text and s.fri >= td and s.sub_cid is distinct from a.civil) else '[]'::jsonb end) j
      from public.khatibs k where k.dept = a.dept and a.civil in (k.data->>'pid', k.data->>'bid')
    union all
    select 3, jsonb_build_object('mosque', k.data->>'mosque', 'area', coalesce(k.data->>'area', ''), 'who', 'sub', 'dates', jsonb_agg(s.fri order by s.fri))
      from public.khatib_swaps s join public.khatibs k on k.id::text = s.kh_id where s.dept = a.dept and s.sub_cid = a.civil and s.fri >= td group by k.id, k.data) z));
end $$;
revoke all on function public.portal_me_mymosques(text) from public;
grant execute on function public.portal_me_mymosques(text) to anon, authenticated, service_role, jl_portal;
