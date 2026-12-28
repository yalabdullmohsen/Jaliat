-- تراجع v805b: عودة إلى نص v805a
create or replace function public.staff_rec_unsent(p_since date) returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $$
begin
  if public.my_role() is null or not public.dept_ok(public.cur_dept()) then raise exception 'غير مصرح'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('fri', x.fri, 'mosque', x.mosque, 'name', x.name, 'phone', x.phone, 'at', x.at, 'secs', x.secs) order by x.fri desc, x.at), '[]') from (
    select distinct on (t.account_id, t.fri, t.mosque) t.fri, t.mosque, a.name, a.phone, o.created_at at, round(coalesce((o.metadata->>'size')::numeric, 0) / 8396)::int secs
      from public.sermon_tickets t join public.portal_accounts a on a.id = t.account_id
      join storage.objects o on o.bucket_id = 'requests' and o.name like 'portal/' || t.account_id::text || '/%' and o.created_at between t.started_at and t.started_at + interval '100 minutes'
     where t.dept = public.cur_dept() and t.kind = 'sermon' and t.used_at is null and t.fri >= greatest(p_since, current_date - 30)
       and o.metadata->>'mimetype' ~ '^(audio|video)' and (o.metadata->>'size')::bigint >= 2500000
       and not exists (select 1 from public.sermon_recs r where r.path = o.name or (r.account_id = t.account_id and r.proof->>'bytes' = o.metadata->>'size'))
       and not exists (select 1 from public.sermon_recs r where r.kind = 'sermon' and r.dept = t.dept and r.fri = t.fri and r.mosque = t.mosque and public.jl_rec_full(r.secs, r.proof))
     order by t.account_id, t.fri, t.mosque, (o.metadata->>'size')::bigint desc) x);
end $$;
