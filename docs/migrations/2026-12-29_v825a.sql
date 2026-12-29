-- v825a (أمر يوسف 29/12/2026: «اين التوقيع والختم حطه في جميع التصاريح»): صفحة الباركود تنزّل الملف الرسمي المحفوظ
-- نفسه بتوقيعه وختمه بدل نسخة تُرسم على الجوال بلا توقيع. الشرط معرّف التصريح ورمزه معًا، وساري غير ملغى.
create or replace function public.permit_pdf_code(p_id uuid, p_code text) returns jsonb
language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $$
declare p public.permits; f public.permit_files;
begin
  select * into p from public.permits where id = p_id and code = upper(p_code)
    and not coalesce(revoked, false) and until >= (now() at time zone 'Asia/Kuwait')::date;
  if not found then return '{"ok":false,"why":"denied"}'; end if;
  if coalesce(p.data->>'ext_path', '') <> '' then return '{"ok":false,"why":"none"}'; end if;
  select * into f from public.permit_files where permit_id = p_id and path is not null;
  if not found or exists (select 1 from private.permit_pdf_due() d where d.id = p_id) then return '{"ok":false,"why":"pending"}'; end if;
  return jsonb_build_object('ok', true, 'path', f.path, 'name', 'Tasreeh-' || regexp_replace(regexp_replace(p.no, '^JL-', ''), '[^A-Za-z0-9-]', '', 'g') || '.pdf');
end $$;
revoke all on function public.permit_pdf_code(uuid, text) from public, anon, authenticated;
grant execute on function public.permit_pdf_code(uuid, text) to service_role;
