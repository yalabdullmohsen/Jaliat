-- v843a (موافقة يوسف 1/1/2027): قائمة ثابتة بالنسخ الصوتية المطابقة 100%، تُزال عبر rec-dup-clean ويبقى من كل تسجيل ملف واحد على الأقل
create table private.rec_dup (path text primary key, keep text not null, bytes bigint not null, sha text, checked_at timestamptz, removed_at timestamptz, go boolean not null default false, check (path <> keep));
alter table private.rec_dup enable row level security;
revoke all on private.rec_dup from public, anon, authenticated;
insert into private.rec_dup(path, keep, bytes)
  select name, keep, s from (select name, s, ref, first_value(name) over w keep, count(*) over (partition by e, s) n
    from (select o.name, o.metadata->>'eTag' e, (o.metadata->>'size')::bigint s, o.created_at c, exists (select 1 from public.sermon_recs r where r.path = o.name) ref
      from storage.objects o where o.bucket_id = 'requests' and o.metadata->>'mimetype' like 'audio%') o
    window w as (partition by e, s order by ref desc, c desc, name)) z where n > 1 and not ref and name <> keep;
-- يعيد فحص الشروط لحظة الإزالة: النسخة غير مستعملة، والباقية موجودة بالحجم نفسه وليست هي نفسها في قائمة الإزالة
create function public.rec_dup_due(p_limit integer default 4) returns table(path text, keep text, bytes bigint, remove boolean)
 language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select d.path, d.keep, d.bytes, d.go and d.sha is not null from private.rec_dup d
    join storage.objects o on o.bucket_id = 'requests' and o.name = d.path and (o.metadata->>'size')::bigint = d.bytes
    join storage.objects k on k.bucket_id = 'requests' and k.name = d.keep and (k.metadata->>'size')::bigint = d.bytes
   where d.removed_at is null and (d.checked_at is null or (d.go and d.sha is not null))
     and not exists (select 1 from private.rec_dup z where z.path = d.keep)
     and not exists (select 1 from public.sermon_recs r where r.path = d.path)
     and not exists (select 1 from public.requests q where q.data::text like '%' || d.path || '%' or to_jsonb(q)->>'files' like '%' || d.path || '%')
   order by d.path limit least(greatest(p_limit, 1), 10) $f$;
create function public.rec_dup_mark(p_path text, p_sha text, p_removed boolean) returns void
 language sql security definer set search_path to 'pg_catalog', 'public' as $f$
  update private.rec_dup set sha = p_sha, checked_at = now(), removed_at = case when p_removed then now() else removed_at end where path = p_path $f$;
revoke all on function public.rec_dup_due(integer), public.rec_dup_mark(text, text, boolean) from public, anon, authenticated;
grant execute on function public.rec_dup_due(integer), public.rec_dup_mark(text, text, boolean) to service_role;
