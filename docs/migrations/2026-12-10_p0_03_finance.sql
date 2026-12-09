-- P0-H3/L3/L5 (v250): الكتابة المالية والمبالغ وTRUNCATE.
-- قبل: للمحرر INSERT/UPDATE مباشر على reward_history (rh: editors write/update) وللمدير DELETE (rh: admin delete)؛
--      ra_editor_insert + INSERT لـauthenticated على reward_approvals يسمح باختلاق اعتماد locked=true؛
--      reward_history.amount مقروء لكل موظف عبر API؛ TRUNCATE لـauthenticated على reward_history وkhatib_bank (وanon/authenticated على جداول أخرى).
-- بعد:
--  * لا INSERT/UPDATE/DELETE/TRUNCATE مباشر على reward_history وreward_approvals وreward_adjustments من anon/authenticated؛
--    الكتابة فقط عبر reward_approve (قفل استشاري لكل قسم وشهر قبل فحص القفل: يمنع الاعتماد المكرر المتزامن) وreward_adjust وbank_upsert (security definer).
--    الواجهة لا تكتب في reward_history مباشرة (تحقق: لا sb.from("reward_history").insert/upsert/update في src)، فلا حاجة لدالة استيراد.
--  * amount: سحب SELECT على العمود من authenticated؛ reward_amounts() تعيد (id, amount) لمن له fin_export أو iban_view أو دور admin في قسم السجل.
--  * TRUNCATE: سحبه من anon وauthenticated على كل جداول public (PostgREST لا يستعمله، ولا دالة security invoker تستعمله).

revoke insert, update, delete, truncate, references, trigger on table public.reward_history from anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on table public.reward_approvals from anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on table public.reward_adjustments from anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on table public.reward_history_versions from anon, authenticated;
drop policy if exists "rh: editors write" on public.reward_history;
drop policy if exists "rh: editors update" on public.reward_history;
drop policy if exists "rh: admin delete" on public.reward_history;
drop policy if exists ra_editor_insert on public.reward_approvals;

-- المبالغ: العمود غير مقروء مباشرة؛ الدالة للمخولين فقط.
revoke select (amount) on public.reward_history from authenticated;
revoke select (amount) on public.reward_history from anon;

create or replace function public.reward_can_amount()
returns boolean language sql stable security definer set search_path to 'public' as $$
  select my_role() is not null and dept_ok(cur_dept())
     and (my_role() = 'admin' or has_perm('fin_export') or has_perm('iban_view')) $$;

create or replace function public.reward_amounts()
returns table(id uuid, amount numeric) language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not reward_can_amount() then raise exception 'المبالغ لأصحاب صلاحية التصدير المالي أو الاطلاع على الآيبان أو مدير القسم' using errcode = '42501'; end if;
  return query select h.id, h.amount from reward_history h where h.dept = cur_dept();
end $$;
revoke all on function public.reward_can_amount() from public, anon;
revoke all on function public.reward_amounts() from public, anon;
grant execute on function public.reward_can_amount() to authenticated;
grant execute on function public.reward_amounts() to authenticated;

-- TRUNCATE من الأدوار غير اللازمة على كل جداول public.
do $$ declare t text; begin
  for t in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p') loop
    execute format('revoke truncate on table public.%I from anon, authenticated', t);
  end loop; end $$;

-- التراجع (بقرار صريح فقط؛ يعيد الثغرة):
-- grant insert, update, delete, truncate on public.reward_history to authenticated; grant insert on public.reward_approvals to authenticated;
-- grant select (amount) on public.reward_history to authenticated;
-- create policy "rh: editors write" on public.reward_history for insert to authenticated with check ((select my_role()) = any (array['admin','editor']));
-- create policy "rh: editors update" on public.reward_history for update to authenticated using ((select my_role()) = any (array['admin','editor'])) with check ((select my_role()) = any (array['admin','editor']));
-- create policy "rh: admin delete" on public.reward_history for delete to authenticated using ((select my_role()) = 'admin');
-- create policy ra_editor_insert on public.reward_approvals for insert to authenticated with check ((my_role() = any (array['admin','editor'])) and dept = cur_dept() and dept_ok(dept) and approved_by = auth.uid());
-- drop function if exists public.reward_amounts(); drop function if exists public.reward_can_amount();
-- (TRUNCATE لا يُعاد: لا يحتاجه أي مسار في التطبيق.)
