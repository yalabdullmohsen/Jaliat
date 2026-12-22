-- لا يُضاف درس لموافقة بلا يوم ولا وقت ولا تاريخ (نشاط 2612-5374-02 الخامس، 22/12/2026)
create or replace function public.act_whole_guard() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
begin
  if coalesce(new.data->>'doc', '') <> '' and new.data->>'type' ~ 'درس|حلق' and coalesce(new.data->>'status', '') = 'مجدول' and btrim(coalesce(new.data->>'time', '')) = '' and coalesce(new.data->>'start', '') = '' and coalesce(new.data->>'daily', '') <> 'true'
     and (jsonb_typeof(new.data->'days') is distinct from 'array' or jsonb_array_length(new.data->'days') = 0) then
    raise exception 'الدرس بلا يوم ولا وقت: أكمل بياناته من الكتاب' using errcode = '22023'; end if;
  return new;
end $$;
revoke all on function public.act_whole_guard() from public, anon, authenticated;
drop trigger if exists act_whole_guard on public.acts;
create trigger act_whole_guard before insert on public.acts for each row execute function public.act_whole_guard();
