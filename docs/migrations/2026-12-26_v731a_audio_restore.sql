-- v731a (قرار يوسف 26/12/2026): استعادة تسجيل حُذف من النظام بعد حفظه، من أي جهاز ويندوز فيه مجلد الأرشيف. للمالك وحده.
-- لا يُرفع إلا إلى مسار ثبت حفظه ثم غاب، ولا يُعاد ربط السجل إلا بعد وصول ملف بالحجم المثبت نفسه. والبصمة تطابقها الواجهة قبل الرفع وبعد الوصول.
create or replace function public.rec_audio_gone() returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
begin
  if not coalesce(public.is_owner(), false) then raise exception 'أرشيف الصوت لمدير النظام' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('path', a.path, 'file', a.file, 'size', a.bytes, 'sha256', a.sha256, 'khatib', r.khatib, 'mosque', r.mosque,
      'day', to_char(coalesce(r.recorded_at, r.created_at) at time zone 'Asia/Kuwait', 'YYYY-MM-DD')) order by coalesce(r.recorded_at, r.created_at) desc), '[]')
    from sermon_recs r join private.audio_archive a on a.path = r.path where r.proof ? 'audio_gone'); end $f$;

create or replace function public.rec_audio_back_ok(p_name text) returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select coalesce(public.is_owner(), false) and exists (select 1 from private.audio_archive a join sermon_recs r on r.path = a.path where a.path = p_name and r.proof ? 'audio_gone') $f$;
drop policy if exists "owner restores audio" on storage.objects;
create policy "owner restores audio" on storage.objects for insert to authenticated with check (bucket_id = 'requests' and name like 'portal/%' and public.rec_audio_back_ok(name));

create or replace function public.rec_audio_back(p_path text) returns boolean language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin
  if not coalesce(public.is_owner(), false) then raise exception 'أرشيف الصوت لمدير النظام' using errcode = '42501'; end if;
  update sermon_recs r set proof = (r.proof - 'audio_gone') || jsonb_build_object('audio_back', now())
   where r.path = p_path and r.proof ? 'audio_gone' and exists (select 1 from private.audio_archive a join storage.objects o on o.bucket_id = 'requests' and o.name = a.path and (o.metadata->>'size')::bigint = a.bytes where a.path = r.path);
  get diagnostics n = row_count; return n > 0; end $f$;
revoke all on function public.rec_audio_gone(), public.rec_audio_back_ok(text), public.rec_audio_back(text) from public, anon, authenticated;
grant execute on function public.rec_audio_gone(), public.rec_audio_back_ok(text), public.rec_audio_back(text) to authenticated;
