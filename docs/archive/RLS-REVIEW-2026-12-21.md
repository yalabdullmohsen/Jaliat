# مراجعة سياسات RLS (21/12/2026، قراءة فقط)

- السياسات في public وstorage: 544.
- **21 سياسة بدور public: 18 RESTRICTIVE (حراسة تضيّق) و3 PERMISSIVE** (account_requests «dept admin reads…» وrefs «update refs» وrenew_answers «ra: writers del»). تصحيح: ذكرت سابقًا أنها كلها RESTRICTIVE خطأً. الثلاث غير مستغلة لأن anon بلا صلاحيات جداول، ويقصرها ترحيل 2026-12-21_policies_initplan_and_roles.sql على authenticated (مجهّز ولم يُطبَّق).
- **anon بلا أي صلاحية جدول في public**، فلا أثر لأي سياسة بدور public على الزائر.
- `jl_portal_all` (using true) مقصور على الدور jl_portal: دور بلا تسجيل دخول، عضويته postgres فقط، تستعمله دوال البوابة SECURITY DEFINER؛ تقابله سياسات RESTRICTIVE تمنع الحذف/الإدراج حيث يلزم. لا وصول من واجهة API.
- عزل الأقسام: سياسة dept_jl RESTRICTIVE على جداول الأنشطة (مثل khatibs وkhatib_bank) تقيّد بـcur_dept() وdept_ok؛ مصفوفة الأدوار الآلية (tools/e2e/role-matrix) تؤكد العزل في الواجهة.
- initplan: الفحص الدقيق يجد 4 سياسات فقط تستدعي auth.uid() غير مغلّف (edge_client_tokens وsermon_corrections وfinance_month_review وaccount_requests)؛ مصحَّحة في الترحيل المجهّز نفسه.
- فهارس لم تُستعمل (idx_scan=0): أكبرها wqx_text_trgm بحجم 7MB وبقيتها أقل من 200KB؛ لا أثر يستدعي الحذف، ولا حذف بلا قرار.
- لم يُطبّق أي تغيير في هذه المراجعة.
