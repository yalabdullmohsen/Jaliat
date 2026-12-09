-- P0-L1/L2 (v250).
-- L1 قبل: cur_dept() يقبل app.dept إن كان قسمًا من jl_secs() دون التحقق من dept_ok للمستخدم.
--    بعد: يُقبل app.dept فقط إن لم يوجد auth.uid() (مهام مجدولة/دوال البوابة) أو كان dept_ok(app.dept) للمستخدم.
-- L2 قبل: profiles مقروء لكل موظف عبر كل الأقسام (role/dept/username/title...).
--    بعد: القراءة الكاملة لصف المستخدم نفسه، ولمديري الإدارة العامة، ولموظفي القسم نفسه (dept_ok(dept))؛
--         profile_names() تعيد (id, name, active) فقط لكل الحسابات لعرض «من عدّل» والمحادثة وإسناد المهام.

create or replace function public.cur_dept()
returns text language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select g from (select nullif(current_setting('app.dept', true), '') g) x
      where g = any(public.jl_secs()) and (auth.uid() is null or public.dept_ok(g))),
    (select case when p.dept = any(public.jl_secs()) then p.dept
                 when p.view_dept = any(public.jl_secs()) and public.dept_ok(p.view_dept) then p.view_dept
                 else 'com_m' end
       from (select 1) z left join public.profiles p on p.id = auth.uid() and p.active))
$$;

drop policy if exists "members read profiles" on public.profiles;
create policy "members read profiles" on public.profiles for select to authenticated
  using ((select my_role()) is not null and (id = (select auth.uid()) or (select my_dept()) = 'all' or dept_ok(dept)));
revoke truncate, references, trigger on table public.profiles from anon, authenticated;

create or replace function public.profile_names()
returns table(id uuid, name text, active boolean) language sql stable security definer set search_path to 'public' as $$
  select p.id, coalesce(nullif(p.name, ''), p.username), p.active from profiles p where my_role() is not null order by p.created_at $$;
revoke all on function public.profile_names() from public, anon;
grant execute on function public.profile_names() to authenticated;

-- التراجع (بقرار صريح فقط):
-- drop policy "members read profiles" on public.profiles;
-- create policy "members read profiles" on public.profiles for select to authenticated using ((select my_role()) is not null);
-- cur_dept: التعريف السابق في 2026-12-10_p0_00_snapshot.sql.
