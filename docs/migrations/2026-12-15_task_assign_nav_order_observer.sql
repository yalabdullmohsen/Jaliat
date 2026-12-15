-- v379 (15/12/2026، قرار يوسف): إسناد المهام للمراقبة ورئيسة القسم، وترتيب القائمة لكل موظف، ولوحة القيادة اطلاعًا للإدارة والمراقبة.
-- 1) مفاتيح task_add/task_edit/task_del (موجودة في perm_keys) صارت فعّالة: كانت سياسات tasks تحصر الإسناد في role=admin فلا أثر للمفتاح.
create or replace function public.task_can(p_op text)
returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $function$
  select coalesce(public.my_role() = 'admin', false)
      or coalesce(public.has_perm(case p_op when 'add' then 'task_add' when 'edit' then 'task_edit' when 'delete' then 'task_del' end), false)
$function$;
revoke all on function public.task_can(text) from public, anon;
grant execute on function public.task_can(text) to authenticated;

-- المراقبة والإدارة العامة بصفة اطلاع
create or replace function public.is_observer()
returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $function$
  select exists (select 1 from public.profiles where id = auth.uid() and active and role = 'viewer' and (dept = 'all' or dept like 'ctl\_%'))
$function$;
revoke all on function public.is_observer() from public, anon;
grant execute on function public.is_observer() to authenticated;

alter policy "admins create tasks" on public.tasks to authenticated with check ((select public.task_can('add')));
alter policy "admins remove tasks" on public.tasks to authenticated using ((select public.task_can('delete')));
alter policy "assignee or admin update tasks" on public.tasks to authenticated
  using (assignee = (select auth.uid()) or (select public.task_can('edit')) or (assigner = (select auth.uid()) and (select public.task_can('add'))))
  with check (assignee = (select auth.uid()) or (select public.task_can('edit')) or (assigner = (select auth.uid()) and (select public.task_can('add'))));
alter policy "read tasks" on public.tasks
  using ((select public.my_role()) = any (array['admin', 'editor']) or assignee = (select auth.uid()) or assigner = (select auth.uid())
         or (select public.task_can('add')) or (select public.task_can('edit')));
-- من يحمل task_add وحده يبقى قادرًا على إنجاز مهامه هو ومتابعة ما أسنده
alter policy b25_cap_upd on public.tasks
  using (public.perm_area_can('tasks', 'edit') or assignee = (select auth.uid()) or assigner = (select auth.uid()))
  with check (public.perm_area_can('tasks', 'edit') or assignee = (select auth.uid()) or assigner = (select auth.uid()));

alter policy "read task replies" on public.task_replies
  using ((select public.my_role()) = any (array['admin', 'editor'])
         or exists (select 1 from public.tasks t where t.id = task_replies.task_id
                     and (t.assignee = (select auth.uid()) or t.assigner = (select auth.uid()) or (select public.task_can('add')) or (select public.task_can('edit')))));
alter policy "task parties add replies" on public.task_replies
  with check (user_id = (select auth.uid())
         and exists (select 1 from public.tasks t where t.id = task_replies.task_id
                     and (t.assignee = (select auth.uid()) or t.assigner = (select auth.uid()) or (select public.task_can('add')) or (select public.task_can('edit')))));

create or replace function public.tasks_guard()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  new.updated_at := now();
  if my_role() is distinct from 'admin' then
    if new.assigner is distinct from old.assigner or new.dept is distinct from old.dept then raise exception 'لا يُغيَّر من أسند المهمة ولا قسمها' using errcode = '42501'; end if;
    if not (task_can('edit') or (old.assigner = auth.uid() and task_can('add'))) then
      if new.title is distinct from old.title or new.details is distinct from old.details or new.assignee is distinct from old.assignee or new.due is distinct from old.due or new.prio is distinct from old.prio or new.link is distinct from old.link then
        raise exception 'only the head of section can edit the task itself';
      end if;
      if new.status not in ('جديدة','تم الاستلام','قيد التنفيذ','منجزة') then raise exception 'invalid status'; end if;
    end if;
  end if;
  if new.seen_at is null and old.seen_at is not null then new.seen_at := old.seen_at; end if;
  if new.status in ('تم الاستلام','قيد التنفيذ','منجزة') and new.ack_at is null then new.ack_at := now(); end if;
  if new.status in ('قيد التنفيذ','منجزة') and new.started_at is null then new.started_at := now(); end if;
  if new.status <> 'جديدة' and new.seen_at is null then new.seen_at := now(); end if;
  if new.status = 'منجزة' and old.status <> 'منجزة' then new.done_at := now(); end if;
  if new.status <> 'منجزة' then new.done_at := null; end if;
  return new;
end $function$;
revoke all on function public.tasks_guard() from public, anon, authenticated;

-- 2) لا تُسند مهمة لموظف قسم آخر: صفها محجوب عنه بسياسة الفصل فلن يراها
create or replace function public.tasks_assign_guard()
returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $function$
declare a public.profiles;
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' and public.my_role() is distinct from 'admin' then new.assigner := auth.uid(); end if;
  if tg_op = 'UPDATE' and new.assignee is not distinct from old.assignee then return new; end if;
  select * into a from public.profiles where id = new.assignee;
  if not found or not a.active then raise exception 'اختر موظفًا حسابه فعّال'; end if;
  if a.dept = any (public.jl_secs()) and a.dept is distinct from new.dept then
    raise exception 'هذا الموظف في قسم آخر. افتح قسمه من مبدّل الأقسام ثم أسند له المهمة'; end if;
  return new;
end $function$;
revoke all on function public.tasks_assign_guard() from public, anon, authenticated;
drop trigger if exists tasks_assign_guard on public.tasks;
create trigger tasks_assign_guard before insert or update of assignee on public.tasks for each row execute function public.tasks_assign_guard();

-- 3) ترتيب القائمة الجانبية لكل موظف (صفه هو فقط، بسياسات notif_prefs القائمة)
alter table public.notif_prefs add column if not exists nav jsonb;
alter table public.notif_prefs drop constraint if exists notif_prefs_nav_chk;
alter table public.notif_prefs add constraint notif_prefs_nav_chk check (nav is null or (jsonb_typeof(nav) = 'object' and length(nav::text) <= 6000));

-- 4) لوحة القيادة اطلاعًا للمراقبة ومدير الإدارة (أعداد مجمّعة للقسم المفتوح، بصلاحيات المستدعي)
do $do$
declare s text := pg_get_functiondef('public.exec_dashboard()'::regprocedure); n text;
begin
  n := replace(s, $q$if coalesce(my_role(), '') <> 'admin' then$q$, $q$if coalesce(my_role(), '') <> 'admin' and not public.is_observer() then$q$);
  if n = s and s not like '%is_observer()%' then raise exception 'exec_dashboard: لم يُعثر على الشرط'; end if;
  execute n;
end $do$;

-- التراجع: أعد السياسات إلى my_role() = 'admin'، واحذف trigger tasks_assign_guard، وأعد tasks_guard وexec_dashboard إلى شرط admin وحده.
