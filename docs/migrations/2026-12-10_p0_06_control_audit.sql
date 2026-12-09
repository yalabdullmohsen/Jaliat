-- P0-M2 (v250): غرفة التحكم وصحة النظام وسجل الاطلاع الحساس.
-- قبل: control_room() وhealth_summary() وسياسة sa_admin_read تعمل لأي admin من أي قسم.
-- بعد: الرؤية الشاملة لمديري الإدارة العامة (admin + my_dept()='all')؛ مدير القسم يرى مؤشرات عامة فقط
--      (آخر نسخة وعددها، وآخر نسخة لقسمه) بعلامة scope='dept'؛ sensitive_audit قراءة لمديري الإدارة العامة فقط،
--      ولا INSERT/UPDATE/DELETE/TRUNCATE مباشر لأي دور تطبيق (anon/authenticated/jl_portal يُسحب منه UPDATE/DELETE/TRUNCATE)،
--      ومشغّل يمنع التعديل والحذف والتفريغ (للإلحاق فقط). reward_adjustments كذلك للإلحاق فقط.

do $$ declare src text; guard text := 'if coalesce(my_role(), '''') <> ''admin'' then raise exception ''للمدير فقط'' using errcode = ''42501''; end if;'; begin
  select pg_get_functiondef('public.control_room()'::regprocedure) into src;
  if position('scope' in src) = 0 then
    src := replace(src, guard, guard || E'\n' ||
      '  if coalesce(my_dept(), '''') <> ''all'' then' || E'\n' ||
      '    return jsonb_build_object(''scope'', ''dept'', ''dept'', cur_dept(),' || E'\n' ||
      '      ''backup'', jsonb_build_object(''last_ok'', (select max(at) from backups), ''count_7d'', (select count(*) from backups where at > now() - interval ''7 days''), ''kept'', (select count(*) from backups),' || E'\n' ||
      '        ''dept_last_ok'', (select max(at) from dept_backups where dept = cur_dept())),' || E'\n' ||
      '      ''checked_at'', now());' || E'\n' ||
      '  end if;');
    if position('scope' in src) = 0 then raise exception 'control_room: لم يُعثر على سطر الحارس'; end if;
    execute src;
  end if;
  select pg_get_functiondef('public.health_summary()'::regprocedure) into src;
  if position('scope' in src) = 0 then
    src := replace(src, 'if coalesce(my_role(),'''') <> ''admin'' then raise exception ''للمدير فقط'' using errcode = ''42501''; end if;',
      'if coalesce(my_role(),'''') <> ''admin'' then raise exception ''للمدير فقط'' using errcode = ''42501''; end if;' || E'\n' ||
      '  if coalesce(my_dept(), '''') <> ''all'' then return jsonb_build_object(''scope'', ''dept'', ''jobs'', ''[]''::jsonb, ''events'', ''[]''::jsonb, ''leases'', ''[]''::jsonb, ''checked_at'', now()); end if;');
    if position('scope' in src) = 0 then raise exception 'health_summary: لم يُعثر على سطر الحارس'; end if;
    execute src;
  end if;
end $$;

drop policy if exists sa_admin_read on public.sensitive_audit;
create policy sa_admin_read on public.sensitive_audit for select to authenticated
  using ((select my_role()) = 'admin' and (select my_dept()) = 'all');
revoke insert, update, delete, truncate, references, trigger on table public.sensitive_audit from anon, authenticated;
revoke update, delete, truncate on table public.sensitive_audit from jl_portal;
revoke update, delete, truncate on table public.reward_adjustments from jl_portal;

drop trigger if exists sa_append_only on public.sensitive_audit;
create trigger sa_append_only before update or delete on public.sensitive_audit for each row execute function public.p0_append_only();
drop trigger if exists sa_no_truncate on public.sensitive_audit;
create trigger sa_no_truncate before truncate on public.sensitive_audit for each statement execute function public.p0_append_only();
drop trigger if exists radj_append_only on public.reward_adjustments;
create trigger radj_append_only before update or delete on public.reward_adjustments for each row execute function public.p0_append_only();

-- التراجع (بقرار صريح فقط):
-- drop policy sa_admin_read on public.sensitive_audit; create policy sa_admin_read on public.sensitive_audit for select to authenticated using (my_role() = 'admin');
-- وإعادة control_room/health_summary بحذف فرع scope='dept' (تعريفاتهما السابقة في 2026-12-10_p0_00_snapshot.sql).
-- المشغّلات sa_append_only/radj_append_only تبقى (لا سبب لحذفها).
