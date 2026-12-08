-- 9/12/2026 (نافذة Supabase): مطبّقة على الإنتاج ومتحقَّق منها. لا تُعِد تطبيقها.
-- سُجّلت في سجل Supabase بالأسماء: scope_public_policies_away_from_jl_portal، merge_khatibs_delete_policies،
-- revoke_anon_on_bank_table، revoke_anon_on_reward_history، khatib_bank_validation_audit_bulk_guard، khatib_bank_guard_skip_unchanged_on_upsert.

-- 1) تداخل jl_portal_all (76 تنبيهًا → 0): السياسات المتساهلة العامة على الجداول التي فيها jl_portal_all صارت لـ anon وauthenticated فقط.
--    jl_portal مغطى كاملًا بـ jl_portal_all (true)، فلا تغيير في الوصول.
do $$ declare r record; begin
  for r in select p.tablename, p.policyname from pg_policies p
    where p.schemaname='public' and p.permissive='PERMISSIVE' and p.roles='{public}'
      and exists (select 1 from pg_policies q where q.schemaname='public' and q.tablename=p.tablename and q.policyname='jl_portal_all')
  loop execute format('alter policy %I on public.%I to anon, authenticated', r.policyname, r.tablename); end loop;
end $$;

-- 2) حذف الخطباء: سياستان متداخلتان دُمجتا (نفس النتيجة).
drop policy if exists "admins delete" on public.khatibs;
drop policy if exists "kh_delete perm" on public.khatibs;
create policy "kh_delete admin or perm" on public.khatibs for delete to authenticated
  using (((select public.my_role()) = 'admin') or (select public.has_perm('kh_delete')));

-- 3) البيانات البنكية: الزائر بلا أي إذن على الجدولين (كان ممنوعًا بالسياسات، والآن بالإذن أيضًا).
revoke all on table public.khatib_bank from anon;
revoke all on table public.reward_history from anon;

-- 4) اعتماد يوسف 9/12: صلاحيات الموظفين كما هي (قراءة للموظفين، تعديل لأصحاب iban_edit)، ويُضاف في الخلفية:
--    تحقق IBAN كويتي كامل (30 خانة + رقم التحقق mod-97) عند الإضافة أو تغيير الآيبان فقط، مع تنظيف المسافات والأحرف الصغيرة.
--    منع تسجيل آيبان مسجّل لخطيب آخر (الحالات القديمة المعلّمة لا تتعطل حفظاتها).
--    سجل تدقيق في public.audit لكل إضافة/تعديل/حذف مالي: الموظف والتاريخ وآخر 4 خانات فقط.
--    منع حذف أكثر من حساب في الطلب الواحد، وتعديل أكثر من 5 حسابات في الطلب الواحد (من التطبيق؛ الخادم مستثنى).
--    التعريفات الكاملة: public.iban_is_valid، private.khatib_bank_guard، private.khatib_bank_audit، private.khatib_bank_bulk_guard
--    والمشغّلات khatib_bank_guard وkhatib_bank_audit وkhatib_bank_bulk_upd وkhatib_bank_bulk_del.
-- اختبارات (مستخدم iban_edit حقيقي، داخل معاملة ملغاة): قراءة 182 ✓، تعديل البنك ✓، آيبان خاطئ ✗، آيبان صحيح بمسافات ✓ + سجل تدقيق،
-- آيبان خطيب آخر ✗، تعديل 10 ✗، حذف 2 ✗، upsert التطبيق (سطر وسطران وسجل مكرر قديم) ✓، الزائر: رفض الإذن.
-- البيانات الحالية: 179 صحيحة، 3 غير صحيحة معلّمة مسبقًا في issue (2 ناقصة خانة، 1 خانة تحقق)، وآيبان واحد مكرر لخطيبين معلّم مسبقًا.

-- التراجع:
-- drop trigger khatib_bank_guard on public.khatib_bank; drop trigger khatib_bank_audit on public.khatib_bank;
-- drop trigger khatib_bank_bulk_upd on public.khatib_bank; drop trigger khatib_bank_bulk_del on public.khatib_bank;
