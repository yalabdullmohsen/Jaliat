-- v800b: ملاحظات المراجعة المستقلة على v800a
-- اعتذار بلا بديل مسمّى لا يُقال عنه «يخطب عنك بديل»، والخطيب المؤقت لفترة (khatib_temp) محسوب، والمسجد لا يتكرر للشخص، والرقم المدني يُقارن بلا مسافات.
create or replace function public.portal_me_mymosques(p_s text) returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $$
declare a public.portal_accounts := public.pa_acc(p_s, true); td date := (now() at time zone 'Asia/Kuwait')::date; c text := btrim(coalesce(a.civil, ''));
begin
  if a.dept <> 'com_m' or a.role <> 'شيخ' or length(c) <> 12 then return jsonb_build_object('ok', true, 'items', '[]'::jsonb); end if;
  return jsonb_build_object('ok', true, 'items', (
    with cov as (
      select s.kh_id, s.fri, btrim(coalesce(s.sub_cid, '')) cid from public.khatib_swaps s where s.dept = a.dept and s.fri >= td and btrim(coalesce(s.sub_name, '')) <> ''
      union select t.kh_id, d::date, btrim(coalesce(t.cid, '')) from public.khatib_temp t, generate_series(greatest(t.d_from, td), least(t.d_to, td + 60), interval '1 day') d where t.dept = a.dept and extract(dow from d) = 5 and btrim(coalesce(t.name, '')) <> ''),
    k as (select x.id::text id, x.data, case when btrim(coalesce(x.data->>'pid', '')) = c then 'pri' when btrim(coalesce(x.data->>'bid', '')) = c then 'bak' else 'sub' end who from public.khatibs x
      where x.dept = a.dept and (c in (btrim(coalesce(x.data->>'pid', '')), btrim(coalesce(x.data->>'bid', ''))) or exists (select 1 from cov where cov.kh_id = x.id::text and cov.cid = c)))
    select coalesce(jsonb_agg(jsonb_build_object('mosque', k.data->>'mosque', 'area', coalesce(k.data->>'area', ''), 'who', k.who,
      'dates', (select coalesce(jsonb_agg(z.fri order by z.fri), '[]') from (select distinct cov.fri from cov where cov.kh_id = k.id and (cov.cid = c) = (k.who <> 'pri')) z)) order by array_position(array['pri', 'bak', 'sub'], k.who), k.data->>'mosque'), '[]') from k));
end $$;
