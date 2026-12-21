# مراجعة الدوال غير المرجعة (D-16، 21/12/2026) — بلا حذف

الطريقة: لكل دالة في public وprivate (919): بحث في أجسام الدوال الأخرى والسياسات والمشغّلات ومهام cron والقيم الافتراضية والقيود، ثم في كود المستودع (واجهة وبوابة وجسر ودوال طرفية). النتيجة: 436 بلا مرجع في القاعدة، منها 220 بلا مرجع في المستودع. يُستبعد منها 190 دالة تملكها إضافة btree_gist (`gbt_*` و`*_dist` و`gbtreekey*`) فيبقى **32 دالة**.

تنبيه: `track_functions=none`، فلا إحصاء تشغيل للدوال. وأعداد pg_stat_statements تشمل نص تعريفات الترحيل نفسها فلا تُعدّ استعمالًا، عدا counter_rows (1027 استدعاءً فعليًا من سكربت العدّاد الخارجي).

## تبقى (استعمال مباشر أو خارجي محتمل)
- `counter_rows`، `portal_coord_names`، `portal_login`، `portal_activate`، `portal_register`: متاحة لـanon وتستدعيها واجهات/سكربتات خارج المستودع (العدّاد، بوابة قديمة). لا تُمسّ.
- `take_rls_snapshot`، `enjaz_patch`/`fn_patch`: أدوات صيانة تُستدعى يدويًا.
- `*_selftest` (wq_hall_mosque_selftest، wq_hall_reply_selftest): فحوص ذاتية يدوية.

## مرشحة للحذف بعد قرارك (لا مرجع في القاعدة ولا المستودع)
`arc01_ready`، `injaz_head_required`، `name_tok`، `staff_exact_section_head`، `acct_can_approve`، `acct_delegate_set`، `acct_is_delegate`، `dept_head_end`، `dept_head_set`، `finance_totals`، `jl_rec_min`، `person_lookup`، `person_sync`، `radar_sla`، `reward_month_sha`، `reward_sheet_return_resolve`، `si_nameok`، `staff_portal_activation_code`، `wq_kind_review`، `wq_sync_fail`، `wqx_drafts`، `wqx_review_list`.

الإجراء المقترح (ترحيل مختبر معزولًا ثم بموافقتك): سحب EXECUTE من authenticated لهذه الدوال لمدة أسبوع بدل حذفها، فإن لم يظهر خطأ في `client_errors` تُحذف بترحيل له ملف استرجاع (تعريفاتها محفوظة في تاريخ git وفي pg_get_functiondef). `dept_head_set/end` و`acct_*` تتعلق بصلاحيات حساسة فتُراجع واحدة واحدة.
