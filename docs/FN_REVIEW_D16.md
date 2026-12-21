# مراجعة الدوال غير المرجعة (D-16، 21/12/2026) — بلا حذف

الطريقة: لكل دالة في public وprivate (919): بحث في أجسام الدوال الأخرى والسياسات والمشغّلات ومهام cron والقيم الافتراضية والقيود، ثم في كود المستودع (واجهة وبوابة وجسر ودوال طرفية). النتيجة: 436 بلا مرجع في القاعدة، منها 220 بلا مرجع في المستودع. يُستبعد منها 190 دالة تملكها إضافة btree_gist (`gbt_*` و`*_dist` و`gbtreekey*`) فيبقى **32 دالة**.

تنبيه: `track_functions=none`، فلا إحصاء تشغيل للدوال. وأعداد pg_stat_statements تشمل نص تعريفات الترحيل نفسها فلا تُعدّ استعمالًا، عدا counter_rows (1027 استدعاءً فعليًا من سكربت العدّاد الخارجي).

## تبقى (استعمال مباشر أو خارجي محتمل)
- `counter_rows`، `portal_coord_names`، `portal_login`، `portal_activate`، `portal_register`: متاحة لـanon وتستدعيها واجهات/سكربتات خارج المستودع (العدّاد، بوابة قديمة). لا تُمسّ.
- `take_rls_snapshot`، `enjaz_patch`/`fn_patch`: أدوات صيانة تُستدعى يدويًا.
- `*_selftest` (wq_hall_mosque_selftest، wq_hall_reply_selftest): فحوص ذاتية يدوية.

## القرار النهائي (22/12/2026، بموافقة يوسف)
القائمة السابقة (22) كان فيها خطأ: `acct_can_approve` و`acct_is_delegate` تستعملهما manage-users الحية. أُعيد الفحص على القاعدة والمستودع والدوال الطرفية الحية وpg_stat_statements منذ 18/10.
- **حُذفت (10):** `name_tok`، `finance_totals`، `jl_rec_min`، `person_lookup`، `radar_sla`، `reward_month_sha`، `si_nameok`، `wq_kind_review`، `wqx_drafts`، `wqx_review_list`.
- **تبقى (12):** `acct_can_approve` و`acct_is_delegate` و`acct_delegate_set` (إدارة الحسابات والتفويض)، `dept_head_set` و`dept_head_end` (الطريق الوحيد لتعيين رئيس القسم)، `person_sync` و`arc01_ready` (صيانة يدوية)، `wq_sync_fail` (مسار فشل المزامنة الخارجي)، `injaz_head_required` و`staff_exact_section_head` (يحتاجهما تراجع ترحيلات 20/12)، `reward_sheet_return_resolve` (إقفال نواقص الكشف، بلا زر في الواجهة)، `staff_portal_activation_code` (غلاف لدالة بوابة).
