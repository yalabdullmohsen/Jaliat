-- مطبّق على الإنتاج 23/12/2026 (wq_att_verify).
-- 23/12/2026: جزء «التحقق من الأصل في وثيقة» من B26 وحده. الجسر 3.1+ عند الموظفين يستدعي wq_att_verify_claim وكانت القاعدة ترد 404.
-- قراءة ومطابقة بصمة فقط: لا حذف ولا تغيير في wq_att_purge_next (المكرر فقط). حذف الأصول المتحقق منها قرار منفصل ليوسف.
create or replace function public.wq_att_verify_claim(p_limit integer default 5) returns table(doc_id text) language plpgsql security definer set search_path = pg_catalog, public as $$
#variable_conflict use_column
declare dp text := public.cur_dept();
begin
  if auth.uid() is null or coalesce(public.my_role(), '') not in ('admin', 'editor') or not public.dept_ok(dp) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  with pick as (select f.doc_id from private.wq_att_files f join public.watheqa_docs d on d.id = f.doc_id
     where d.dept = dp and f.purged_at is null and f.dup_of is null and f.origin_verified_at is null and f.verify_next <= now()
       and coalesce(d.att_text, '') <> '' and public.wq_is_jaliyat(d.subj, d.body)
     group by f.doc_id order by max(f.size) desc limit least(greatest(coalesce(p_limit, 5), 1), 10)),
  upd as (update private.wq_att_files f set verify_next = now() + interval '30 minutes' from pick where f.doc_id = pick.doc_id and f.purged_at is null returning f.doc_id)
  select distinct upd.doc_id from upd;
end $$;

create or replace function public.wq_att_verify_report(p_doc text, p_files jsonb, p_note text default null) returns int language plpgsql security definer set search_path = pg_catalog, public as $$
declare n int;
begin
  if auth.uid() is null or coalesce(public.my_role(), '') not in ('admin', 'editor') or not exists (select 1 from public.watheqa_docs d where d.id = p_doc and d.dept = public.cur_dept() and public.dept_ok(d.dept)) then
    raise exception 'forbidden' using errcode = '42501'; end if;
  update private.wq_att_files f set origin_verified_at = now(), verify_note = null, origin_ref = coalesce(case when a ->> 'ref' ~ '^\d{1,12}$' then a ->> 'ref' end, f.origin_ref)
    from jsonb_array_elements(case when jsonb_typeof(p_files) = 'array' then p_files else '[]' end) a
   where f.doc_id = p_doc and f.purged_at is null and lower(a ->> 'md5') = f.md5 and a ->> 'size' = f.size::text;
  get diagnostics n = row_count;
  -- ما لم يُطابَق يبقى محفوظًا ويُعاد فحصه بعد ثلاثة أيام
  update private.wq_att_files set verify_note = left(coalesce(p_note, 'not_matched'), 40), verify_next = now() + interval '3 days'
    where doc_id = p_doc and purged_at is null and origin_verified_at is null;
  return n;
end $$;
revoke all on function public.wq_att_verify_claim(integer), public.wq_att_verify_report(text, jsonb, text) from public, anon;
grant execute on function public.wq_att_verify_claim(integer), public.wq_att_verify_report(text, jsonb, text) to authenticated, service_role;
