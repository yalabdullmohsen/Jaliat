# مراجعة سياسات RLS (21/12/2026، قراءة فقط)

- السياسات في public وstorage: 544.
- **21 سياسة بدور public جميعها RESTRICTIVE** (حراسة تضيّق ولا توسّع: jl_friday_men وdept_jl وb25_cap_refs_upd وغيرها)؛ لا سياسة PERMISSIVE بدور public بعد تقييد سياسات req_file_ok الثلاث.
- **anon بلا أي صلاحية جدول في public**، فلا أثر لأي سياسة بدور public على الزائر.
- `jl_portal_all` (using true) مقصور على الدور jl_portal: دور بلا تسجيل دخول، عضويته postgres فقط، تستعمله دوال البوابة SECURITY DEFINER؛ تقابله سياسات RESTRICTIVE تمنع الحذف/الإدراج حيث يلزم. لا وصول من واجهة API.
- عزل الأقسام: سياسة dept_jl RESTRICTIVE على جداول الأنشطة (مثل khatibs وkhatib_bank) تقيّد بـcur_dept() وdept_ok؛ مصفوفة الأدوار الآلية (tools/e2e/role-matrix) تؤكد العزل في الواجهة.
- initplan: 64 سياسة يلتقطها فحص نصي تقريبي (قد تكون auth داخل select فرعي مغلّف)؛ لا تعديل قبل اختبار تكافؤ النتائج (rls_equivalence_snapshot_tool موجود في القاعدة).
- فهارس لم تُستعمل (idx_scan=0): أكبرها wqx_text_trgm بحجم 7MB وبقيتها أقل من 200KB؛ لا أثر يستدعي الحذف، ولا حذف بلا قرار.
- لم يُطبّق أي تغيير في هذه المراجعة.
