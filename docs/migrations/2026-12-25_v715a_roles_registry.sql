-- v715a (أمر المالك 25/12/2026): الاختصاص بالدور المسجّل لا باسم الدخول. مالك النظام في private.system_owner، ورئيس القسم في public.dept_heads (قائم وفيه رئيس قسم الجاليات).
-- لا يتغيّر اختصاص أحد: المالك هو الحساب نفسه، ورئيس قسم الجاليات هو المسجّل نفسه.
create table if not exists private.system_owner(one boolean primary key default true check (one), user_id uuid not null references public.profiles(id), reason text not null check (length(btrim(reason)) >= 5), at timestamptz not null default now());
alter table private.system_owner enable row level security; revoke all on private.system_owner from public, anon, authenticated;
insert into private.system_owner(user_id, reason) select id, 'تسجيل المالك القائم عند الانتقال من اسم الدخول إلى الدور' from public.profiles where username = 'yousef' and role = 'admin' and active on conflict (one) do nothing;
do $m$ begin
  if (select count(*) from private.system_owner) <> 1 then raise exception 'مالك النظام غير معروف'; end if;
  if not exists (select 1 from public.dept_heads h join public.profiles p on p.id = h.user_id where h.dept = 'com_m' and h.ended_at is null and p.username = 'fayez' and p.active) then raise exception 'رئيس قسم الجاليات المسجّل لا يطابق القائم'; end if; end $m$;
create or replace function private.system_owner_guard() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
begin if not private.acct_direct() then raise exception 'تغيير مالك النظام يتم من قاعدة البيانات مباشرة' using errcode = '42501'; end if; return coalesce(new, old); end $$;
drop trigger if exists system_owner_guard on private.system_owner;
create trigger system_owner_guard before insert or update or delete on private.system_owner for each row execute function private.system_owner_guard();

create or replace function private.owner_id() returns uuid language sql stable security definer set search_path to 'pg_catalog' as $$ select user_id from private.system_owner $$;
create or replace function private.com_head_id() returns uuid language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select h.user_id from public.dept_heads h join public.profiles p on p.id = h.user_id where h.dept = 'com_m' and h.ended_at is null and p.active and p.dept = 'com_m' order by h.assigned_at desc limit 1 $$;
revoke all on function private.owner_id(), private.com_head_id(), private.system_owner_guard() from public, anon, authenticated;

create or replace function public.is_owner() returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and id = private.owner_id() and active) $$;
create or replace function public.is_section_head() returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select coalesce(auth.uid() = private.com_head_id(), false) $$;
create or replace function public.is_com_owner() returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $$ select public.is_owner() or public.is_section_head() $$;
revoke all on function public.is_owner(), public.is_section_head(), public.is_com_owner() from public, anon;
grant execute on function public.is_owner(), public.is_section_head(), public.is_com_owner() to authenticated, service_role;

select private.fn_patch('private.acct_approver(uuid,text,text)'::regprocedure, $q$id = p_by and username = 'yousef' and role$q$, $q$id = p_by and id = private.owner_id() and role$q$);
select private.fn_patch('private.acct_linked(uuid,text,text,text)'::regprocedure, $q$p.username <> 'yousef'$q$, $q$p.id is distinct from private.owner_id()$q$);
select private.fn_patch('private.acct_profile_guard()'::regprocedure, $q$if old.username = 'yousef' then$q$, $q$if old.id = private.owner_id() then$q$);
select private.fn_patch('private.acct_profile_guard()'::regprocedure, $q$w = old.id or old.username = 'yousef' or$q$, $q$w = old.id or old.id = private.owner_id() or$q$);
select private.fn_patch('public.fr_notify()'::regprocedure, $q$p.username='yousef' and$q$, $q$p.id = private.owner_id() and$q$);
select private.fn_patch('public.staff_tour_done(text)'::regprocedure, $q$username = 'yousef' and active$q$, $q$id = private.owner_id() and active$q$);
do $m$ declare f text := pg_get_functiondef('public.request_account(text,text,text,text,text)'::regprocedure); a text := $q$active and username = 'yousef'$q$; begin
  if (length(f) - length(replace(f, a, ''))) / length(a) <> 2 then raise exception 'request_account: نص غير متوقع'; end if; execute replace(f, a, 'active and id = private.owner_id()'); end $m$;

-- ما تعرضه الواجهة: من المالك ومن رئيس القسم، وهل أنا أحدهما. الحكم يبقى في الخادم عند كل إجراء
create or replace function public.my_authority() returns jsonb language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select case when public.my_role() is null then '{}'::jsonb else jsonb_build_object('owner', public.is_owner(), 'head', public.is_section_head(), 'owner_id', private.owner_id(), 'head_id', private.com_head_id()) end $$;
revoke all on function public.my_authority() from public, anon; grant execute on function public.my_authority() to authenticated;
select private.fn_patch('public.read_pack(jsonb)'::regprocedure, $q$array['comms_retired',$q$, $q$array['my_authority','comms_retired',$q$);
