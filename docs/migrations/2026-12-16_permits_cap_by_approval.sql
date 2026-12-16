-- قرار يوسف (16/12/2026، 6:30 م): التصريح 6 أشهر كحد أقصى، إلا إذا كانت موافقة درسه أطول فحتى نهايتها. ثم مُدّدت 20 تصريحًا (2606-4753 و2609-0816) إلى نهاية الموافقة.
create or replace function public.permits_max6() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare s date := case when coalesce(new.data->>'date', '') ~ '^\d{4}-\d{2}-\d{2}$' then (new.data->>'date')::date else (coalesce(new.issued_at, now()) at time zone 'Asia/Kuwait')::date end; e date;
begin
  if new.until is not null and new.until > (s + interval '6 months')::date then
    select max((x->>'end')::date) into e from public.acts a, public.refs r, jsonb_array_elements(r.data->'list') x
     where a.id = new.act_id and a.dept = new.dept and r.id = case when a.dept = 'com_m' then 'docs' else a.dept || ':docs' end and coalesce(a.data->>'doc', '') <> '' and x->>'no' = a.data->>'doc' and x->>'end' ~ '^\d{4}-\d{2}-\d{2}$';
    if e is null or new.until > e then raise exception 'مدة التصريح لا تتجاوز 6 أشهر، إلا إذا كانت موافقته أطول فحتى نهايتها'; end if;
  end if;
  return new;
end $f$;
revoke all on function public.permits_max6() from public, anon, authenticated;
