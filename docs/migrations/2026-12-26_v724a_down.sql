-- تراجع v724a: يعود شرط v723a (إثبات ومعه نسخة ثانية)، ولا إثبات منه الآن فلا يُحذف شيء
drop function if exists public.rec_audio_list(), public.rec_audio_saved(jsonb), public.rec_audio_kept();
alter table private.audio_archive add column if not exists enc_sha256 text not null default '', add column if not exists offsite boolean not null default false;
create or replace function private.audio_archive_note(p jsonb) returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin
  insert into private.audio_archive as a (path, etag, bytes, sha256, enc_sha256, offsite)
  select x.path, btrim(x.etag, '"'), x.size, lower(x.sha256), lower(x.enc_sha256), coalesce(x.offsite, false)
    from jsonb_to_recordset(p) x(path text, etag text, size bigint, sha256 text, enc_sha256 text, offsite boolean)
    join storage.objects o on o.bucket_id = 'requests' and o.name = x.path and btrim(o.metadata->>'eTag', '"') = btrim(x.etag, '"') and (o.metadata->>'size')::bigint = x.size
   where x.path like 'portal/%' and x.sha256 ~* '^[0-9a-f]{64}$' and x.enc_sha256 ~* '^[0-9a-f]{64}$'
  on conflict (path) do update set etag = excluded.etag, bytes = excluded.bytes, sha256 = excluded.sha256, enc_sha256 = excluded.enc_sha256, offsite = excluded.offsite, verified_at = now(),
    first_at = case when a.etag = excluded.etag then a.first_at else now() end;
  get diagnostics n = row_count; return n; end $f$;
revoke all on function private.audio_archive_note(jsonb) from public, anon, authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'injaz_backup') then grant execute on function private.audio_archive_note(jsonb) to injaz_backup; end if; end $$;

-- لا إثبات، أو إثبات لم يُجدد في نسخة الليلة نفسها (12 ساعة)، أو بصمة مختلفة، أو لم يصل iCloud = لا حذف. ويبقى المُحال بلا قرار وما تعذّر تفريغه
create or replace function public.rec_audio_due(p_limit int default 100) returns table(path text) language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select r.path from sermon_recs r join storage.objects o on o.bucket_id = 'requests' and o.name = r.path
    join private.audio_archive a on a.path = r.path and a.offsite and a.verified_at > now() - interval '12 hours' and a.etag = btrim(o.metadata->>'eTag', '"') and a.bytes = (o.metadata->>'size')::bigint
   where r.path like 'portal/%' and greatest(r.recorded_at, r.created_at, o.updated_at) < now() - interval '14 days' and r.status = 'done'
     and not coalesce(r.proof ? 'audio_gone', false) and not (coalesce(r.proof ? 'ref', false) and not coalesce(r.proof ? 'ref_dec', false))
   order by r.created_at limit least(greatest(p_limit, 1), 200) $f$;
create or replace function public.rec_audio_done(p_paths text[]) returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin
  update sermon_recs r set proof = coalesce(r.proof, '{}') || jsonb_build_object('audio_gone', now())
   where r.path = any(p_paths) and exists (select 1 from private.audio_archive a where a.path = r.path and a.offsite) and not exists (select 1 from storage.objects o where o.bucket_id = 'requests' and o.name = r.path);
  get diagnostics n = row_count; return n; end $f$;
