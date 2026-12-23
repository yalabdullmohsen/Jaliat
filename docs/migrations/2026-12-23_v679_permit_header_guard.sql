-- 23/12/2026: صدر تصريح باسم رأس جدول ملتصق الكلمات («البرنامجالمسجدالمنطقة…»). المنع في الخادم أيضًا، للإصدار والتعديل.
create or replace function private.permit_header_guard() returns trigger language plpgsql set search_path to 'pg_catalog', 'public' as $$
begin
  if coalesce(new.revoked, false) or (tg_op = 'UPDATE' and new.data->>'sheikh' is not distinct from old.data->>'sheikh' and new.data->>'mosque' is not distinct from old.data->>'mosque') then return new; end if;
  if concat_ws(' | ', new.data->>'sheikh', new.data->>'mosque') ~ '(البرنامج|المنطق[ةه]\s*المحافظ|المحافظ[ةه]\s*اليوم|المنطق[ةه]\s*اليوم|اليوم\s*(الوقت|التوقيت|والتاريخ)|اسم الشيخ|الشيخ\s*المسجد)' then
    raise exception 'اسم الشيخ أو المسجد رأس جدول وليس اسمًا، صحّحه قبل الإصدار' using errcode = '22023'; end if;
  return new; end $$;
revoke all on function private.permit_header_guard() from public, anon, authenticated;
drop trigger if exists permit_header_guard on public.permits;
create trigger permit_header_guard before insert or update of data on public.permits for each row execute function private.permit_header_guard();
