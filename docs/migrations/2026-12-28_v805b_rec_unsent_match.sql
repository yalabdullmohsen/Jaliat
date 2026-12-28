-- v805b: ملاحظات المراجعة على v805a. خطبة رُفع ملفها ولم يضغط صاحبها «إرسال» (واقعة 25/12/2026: أربع خطب). يراها موظف القسم في «من لم يسجّل الخطبة» فيُذكَّر صاحبها قبل فوات 7 أيام.
-- قراءة فقط. ما دون خمس دقائق تجربة، والمدة من حجم الملف ونوعه ولا تزيد على الوقت الفعلي. والملف لأحدث تذكرة قبله. ونسخة ملف سبق إرساله أو تراجع عنه صاحبه لا تُذكر.
create or replace function public.staff_rec_unsent(p_since date) returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $$
begin
  if public.my_role() is null or not public.dept_ok(public.cur_dept()) then raise exception 'غير مصرح'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('fri', x.fri, 'mosque', x.mosque, 'name', x.name, 'phone', x.phone, 'at', x.at, 'secs', x.secs) order by x.fri desc, x.at), '[]') from (
    select distinct on (f.account_id, f.fri, f.mosque) f.* from (
      select distinct on (o.name) o.name file, t.account_id, t.fri, t.mosque, t.dept, a.name, a.phone, o.created_at at, o.metadata->>'size' bytes,
             least((o.metadata->>'size')::numeric / case when o.metadata->>'mimetype' ~ 'mp4' then 8396 else 2250 end, extract(epoch from o.created_at - t.started_at))::int secs
        from public.sermon_tickets t join public.portal_accounts a on a.id = t.account_id
        join storage.objects o on o.bucket_id = 'requests' and o.name like 'portal/' || t.account_id::text || '/%' and o.created_at between t.started_at and t.started_at + interval '100 minutes'
       where t.dept = public.cur_dept() and t.kind = 'sermon' and t.used_at is null and t.comm is distinct from '__test__' and t.fri >= greatest(p_since, current_date - 30)
         and o.metadata->>'mimetype' ~ '^(audio|video)' and (o.metadata->>'size')::bigint > 0
       order by o.name, t.started_at desc) f
     where f.secs >= 300
       and not exists (select 1 from public.sermon_recs r where r.path = f.file or (r.account_id = f.account_id and r.proof->>'bytes' = f.bytes))
       and not exists (select 1 from public.sermon_recs r where r.kind = 'sermon' and r.dept = f.dept and r.fri = f.fri and r.mosque = f.mosque and public.jl_rec_full(r.secs, r.proof))
     order by f.account_id, f.fri, f.mosque, f.secs desc) x);
end $$;
revoke all on function public.staff_rec_unsent(date) from public, anon;
grant execute on function public.staff_rec_unsent(date) to authenticated, service_role;
