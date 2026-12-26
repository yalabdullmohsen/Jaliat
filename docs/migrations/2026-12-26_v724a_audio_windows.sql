-- v724a (قرار يوسف 26/12/2026، يعدّل v723a): أرشيف الصوت على جهاز الويندوز لا الماك.
-- الإثبات يكتبه المالك وحده من «الحفظ في OneDrive» في كروم: الملف كُتب على القرص ثم قُرئ منه وطابق الأصل. ولا حذف إلا بمطابقة من آخر 24 ساعة.
drop function if exists private.audio_archive_note(jsonb);
alter table private.audio_archive drop column if exists enc_sha256, drop column if exists offsite, add column if not exists file text not null default '', add column if not exists by_user uuid;

create or replace function public.rec_audio_list() returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
begin
  if not coalesce(public.is_owner(), false) then raise exception 'أرشيف الصوت لمدير النظام' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('path', o.name, 'etag', btrim(o.metadata->>'eTag', '"'), 'size', (o.metadata->>'size')::bigint, 'khatib', r.khatib, 'mosque', r.mosque,
      'day', to_char(coalesce(r.recorded_at, o.created_at) at time zone 'Asia/Kuwait', 'YYYY-MM-DD'), 'saved', a.path is not null, 'sha256', a.sha256, 'file', a.file) order by o.created_at), '[]')
    from storage.objects o left join lateral (select x.khatib, x.mosque, x.recorded_at from sermon_recs x where x.path = o.name limit 1) r on true
    left join private.audio_archive a on a.path = o.name and a.etag = btrim(o.metadata->>'eTag', '"') and a.bytes = (o.metadata->>'size')::bigint
   where o.bucket_id = 'requests' and o.name ~ '^portal/[a-z0-9-]{36}/[a-z0-9-]{36}\.(m4a|webm|ogg|aac|mp3|wav)$'); end $f$;

create or replace function public.rec_audio_saved(p jsonb) returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin
  if not coalesce(public.is_owner(), false) then raise exception 'أرشيف الصوت لمدير النظام' using errcode = '42501'; end if;
  insert into private.audio_archive as a (path, etag, bytes, sha256, file, by_user)
  select distinct on (x.path) x.path, x.etag, x.size, lower(x.sha256), left(x.file, 300), auth.uid()
    from jsonb_to_recordset(p) x(path text, etag text, size bigint, sha256 text, file text)
    join storage.objects o on o.bucket_id = 'requests' and o.name = x.path and btrim(o.metadata->>'eTag', '"') = x.etag and (o.metadata->>'size')::bigint = x.size
   where x.path like 'portal/%' and x.sha256 ~* '^[0-9a-f]{64}$' and coalesce(x.file, '') <> ''
  on conflict (path) do update set etag = excluded.etag, bytes = excluded.bytes, sha256 = excluded.sha256, file = excluded.file, by_user = excluded.by_user, verified_at = now(),
    first_at = case when a.etag = excluded.etag then a.first_at else now() end;
  get diagnostics n = row_count; return n; end $f$;

-- ما ثبت حفظه على الويندوز لا يُنسخ إلى الماك
create or replace function public.rec_audio_kept() returns setof text language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select a.path from private.audio_archive a join storage.objects o on o.bucket_id = 'requests' and o.name = a.path and btrim(o.metadata->>'eTag', '"') = a.etag and (o.metadata->>'size')::bigint = a.bytes $f$;
revoke all on function public.rec_audio_list(), public.rec_audio_saved(jsonb), public.rec_audio_kept() from public, anon, authenticated;
grant execute on function public.rec_audio_list(), public.rec_audio_saved(jsonb) to authenticated;
grant execute on function public.rec_audio_kept() to service_role;

create or replace function public.rec_audio_due(p_limit int default 100) returns table(path text) language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select r.path from sermon_recs r join storage.objects o on o.bucket_id = 'requests' and o.name = r.path
    join private.audio_archive a on a.path = r.path and a.verified_at > now() - interval '24 hours' and a.etag = btrim(o.metadata->>'eTag', '"') and a.bytes = (o.metadata->>'size')::bigint
   where r.path like 'portal/%' and greatest(r.recorded_at, r.created_at, o.updated_at) < now() - interval '14 days' and r.status = 'done'
     and not coalesce(r.proof ? 'audio_gone', false) and not (coalesce(r.proof ? 'ref', false) and not coalesce(r.proof ? 'ref_dec', false))
   order by r.created_at limit least(greatest(p_limit, 1), 200) $f$;
create or replace function public.rec_audio_done(p_paths text[]) returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin
  update sermon_recs r set proof = coalesce(r.proof, '{}') || jsonb_build_object('audio_gone', now())
   where r.path = any(p_paths) and exists (select 1 from private.audio_archive a where a.path = r.path) and not exists (select 1 from storage.objects o where o.bucket_id = 'requests' and o.name = r.path);
  get diagnostics n = row_count; return n; end $f$;
