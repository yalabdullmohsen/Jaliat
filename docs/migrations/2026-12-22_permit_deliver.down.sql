-- الرجوع: أعد تطبيق permit_auto_reply من 2026-12-22_permit_partial.sql، ثم مستلمو الإشعار حسب الإعداد وحده
create or replace function public.permits_portal_push_trg() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare c text;
begin
  if coalesce(new.act_id, '') = '' then return new; end if;
  select a.data->>'comm' into c from acts a where a.id = new.act_id;
  if coalesce(c, '') <> '' then perform portal_notify(c, 'صدر تصريح نشاطكم', 'التصريح ' || coalesce(new.no, '')); end if;
  return new; end $$;
create or replace function public.permit_notify_recipients() returns setof uuid language sql stable security definer set search_path to 'public' as $$
  select p.id from profiles p where p.active and p.id::text in (select jsonb_array_elements_text(coalesce((select value->'ids' from settings where key = 'permit_notify_users'), '[]'::jsonb))) $$;
