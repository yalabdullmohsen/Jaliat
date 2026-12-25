# حصر الجداول الفارغة والدوال بلا مستدعٍ (25/12/2026)

لم يُحذف شيء. الحذف بموافقة المالك وحده وبعد نسخة احتياطية. الحصر آلي: `python3 tools/dep_audit.py deps.json`، والمدخل استعلام يجمع لكل جدول عدد صفوفه ومفاتيحه ومشغّلاته والدوال التي تذكره، ولكل دالة من يستدعيها (دوال، سياسات، جدولة، مشغّلات، قيم افتراضية).

## الخلاصة

- **جداول:** 50 من 201 فارغة (في العام والخاص). 46 منها قائمة لميزة تعمل ولم يُدخل فيها أحد بيانات بعد، فلا تُحذف.
- **المرشّح للحذف أربعة:** `decision_reads` و`ai_log` و`jl10_task_due_archived` و`ai_secrets`. لا كود يقرؤها ولا يكتبها، وتذكرها دالة النسخ الاحتياطي بالاسم فقط، فتُعدَّل معها.
- **دوال:** 35 من 816 بلا مستدعٍ من الواجهة أو الخادم.

## الدوال: ما يبقى وما يُرشَّح

| المجموعة | القرار المقترح | السبب |
|---|---|---|
| `dept_head_set` و`dept_head_end` و`b10_head_assign` و`acct_delegate_set` و`reward_sheet_return_resolve` | تبقى | قرارات إدارية تُنفَّذ عند الحاجة: تعيين رئيس قسم وتفويضه |
| `fn_patch` (الاثنتان) و`enjaz_patch` و`enjaz_count` و`take_rls_snapshot` | تبقى | أدوات الترحيل |
| `settings_state` و`injaz_public_stats` و`staff_topic_save` و`jl_men_only` و`wq_hall_selftest` | تبقى | تعتمد عليها الاختبارات |
| `portal_activate` و`jlp_portal_activate` و`portal_login` و`portal_register` و`jlp_portal_register` و`staff_portal_activation_code` و`jlm_staff_portal_activation_code` و`portal_coord_names` و`jlm_portal_coord_names` | مرشّحة للحذف | طريقة دخول قديمة للبوابة حلّ محلها الدخول الحالي |
| `wa_config_get` و`wa_config_set` | مرشّحة للحذف | إعداد واتساب انتقل إلى أسرار الخادم |
| `wq_hall_mosque_selftest` و`wq_hall_reply_selftest` و`wq_hall_mosque_past` | مرشّحة للحذف | فحوص ترحيل انتهى |
| `arc01_ready` و`arc01_agreement` | تبقى | تقيسان مهمة `arc01-server-jobs`، وهي تعمل في وضع المقارنة |
| `wq_sync_fail` و`counter_rows` و`injaz_head_required` و`staff_exact_section_head` | تُراجع قبل الحذف | قد يستدعيها جسر أو تكامل خارج المستودع |

## خطة الحذف (لا تُنفَّذ إلا بموافقة المالك)

يُضاف إليها بعد رفض التحقق بخطوتين (26/12/2026): دوال `mfa_*` و`private.mfa_codes` و`private.mfa_tries`، وهي مطفأة بلا مستدعٍ في الواجهة.

النطاق: 4 جداول و14 دالة من الجدولين أعلاه. الملفات يولّدها `bash tools/sql-tests/safe_save/drop_plan.sh` من القاعدة نفسها: `drop.sql` و`restore.sql`.

**الدليل**
- لا مستدعي في الواجهة أو البوابة أو الجسر أو دوال الخادم أو الجدولة أو المشغّلات أو السياسات.
- الجداول الأربعة فارغة، ولم تدخلها بيانات منذ بدء الإحصاء (18/10). الحذف نفسه يفشل إن وُجد فيها صف.
- التجربة المحلية: حذف ثم استعادة، والبصمة قبل وبعد متطابقة (كل العناصر: تعريفات وصلاحيات وسياسات وفهارس). واختبارات التصاريح والمكافآت والمراجعة والجلسات والمعاملات نجحت والعناصر محذوفة.

**ما لا يثبته الدليل:** إحصاء الخادم منذ 18/10 فيه استدعاءات بلا تاريخ لأربع دوال (`wa_config_get` و`portal_coord_names` و`portal_activate` و`portal_login`)، وسجل الشبكة يومٌ واحد. لذلك تبدأ الخطة بالسحب لا بالحذف.

**المراحل**
1. نسخة احتياطية كاملة، وحفظ `restore.sql` معها.
2. سحب صلاحية التنفيذ عن الدوال الـ14، وتصفير المقارنة بعدّاد `pg_stat_user_functions`. التراجع سطر واحد.
3. مراقبة 14 يوم عمل: خطأ صلاحية واحد عليها يوقف الخطة.
4. تعديل `take_backup` و`team_backup` (تذكران الجداول بالاسم) وإخراج `decision_reads` من نشر الـrealtime.
5. `drop.sql` في معاملة واحدة، ثم اختبارات القاعدة، ثم نسخة احتياطية جديدة.
6. الاستعادة عند الحاجة: `restore.sql` في معاملة واحدة.

## القائمة الآلية

### الدوال بلا مستدعٍ: 35 من 816

| الدالة | الوصول | ملاحظة |
|---|---|---|
| `public.portal_activate(p_civil text, p_phone text, p_pin text, p_code text)` | مفتوحة للموظفين |  |
| `private.fn_patch(p_fn regprocedure, p_from text, p_to text)` | داخلية |  |
| `private.enjaz_count(p_text text, p_needle text)` | داخلية |  |
| `private.enjaz_patch(p_sig text, p_pairs jsonb, p_sha_from text, p_sha_to text, p_reverse b)` | داخلية |  |
| `public.jlp_portal_register(p jsonb)` | داخلية |  |
| `public.jl_men_only()` | مفتوحة للموظفين | في الاختبارات أو الأدوات |
| `public.staff_topic_save(p_fri date, p_title text, p_points text)` | مفتوحة للموظفين | في الاختبارات أو الأدوات |
| `public.wa_config_get()` | داخلية |  |
| `public.wa_config_set(p_token text, p_phone_id text, p_waba_id text, p_app_secret text, p_di)` | داخلية |  |
| `public.injaz_public_stats()` | مفتوحة للموظفين | في الاختبارات أو الأدوات |
| `public.wq_hall_selftest()` | مفتوحة للموظفين | في الاختبارات أو الأدوات |
| `public.wq_hall_mosque_selftest()` | مفتوحة للموظفين |  |
| `public.portal_register(p jsonb)` | داخلية |  |
| `public.staff_portal_activation_code(p_id uuid)` | مفتوحة للموظفين |  |
| `public.jlm_staff_portal_activation_code(p_id uuid)` | داخلية |  |
| `private.arc01_agreement(p_days integer)` | داخلية |  |
| `private.arc01_ready(p_days integer, p_min integer)` | داخلية |  |
| `public.counter_rows()` | مفتوحة للموظفين |  |
| `public.wq_hall_reply_selftest()` | مفتوحة للموظفين |  |
| `public.wq_sync_fail(p_key text, p_error text)` | داخلية |  |
| `public.wq_hall_mosque_past(p_subj text, p_body text, p_doc_date text, p jsonb)` | مفتوحة للموظفين |  |
| `public.jlp_portal_activate(p_civil text, p_phone text, p_pin text, p_code text)` | داخلية |  |
| `public.jlm_portal_coord_names()` | داخلية |  |
| `private.take_rls_snapshot(p_phase text, p_tables text[], p_personas text[])` | داخلية |  |
| `public.settings_state()` | مفتوحة للموظفين | في الاختبارات أو الأدوات |
| `public.portal_coord_names()` | مفتوحة للموظفين |  |
| `public.portal_login(p_phone text)` | داخلية |  |
| `private.b10_head_assign(p_uid uuid, p_dept text, p_by uuid, p_via text, p_reason text)` | داخلية |  |
| `public.dept_head_set(p_uid uuid, p_dept text, p_reason text)` | مفتوحة للموظفين |  |
| `public.dept_head_end(p_dept text, p_reason text)` | مفتوحة للموظفين |  |
| `public.reward_sheet_return_resolve(p_id bigint, p_note text)` | مفتوحة للموظفين |  |
| `public.acct_delegate_set(p_delegate uuid, p_expires timestamp with time zone, p_enabled boolean)` | مفتوحة للموظفين |  |
| `private.injaz_head_required(p_dept text)` | داخلية |  |
| `private.staff_exact_section_head(p_dept text)` | داخلية |  |
| `private.fn_patch(p_fn text, p_a text, p_b text)` | داخلية |  |

### الجداول الفارغة: 50 من 201

| الجدول | الحكم | إدخالات سابقة | مفاتيح تشير إليه | يستعمله |
|---|---|---|---|---|
| `private.substitution_expiry_notices` | قائم بلا بيانات بعد | 0 | 0 | portal_me_substitution_expiry، substitution_expiry_sweep |
| `private.wq_link_audit` | قائم بلا بيانات بعد | 1 | 0 | wq_link_confirm |
| `public.rec_requests` | قائم بلا بيانات بعد | 1 | 0 | jlm_portal_me_recreqs، jlm_portal_me_sermon، jlm_staff_comm_rename |
| `public.recommendations` | قائم بلا بيانات بعد | 2 | 1 | ev_decision |
| `public.perm_grants` | قائم بلا بيانات بعد | 0 | 0 | b10_deleg_sync، b10_effective، dept_head_dashboard |
| `public.feature_requests` | قائم بلا بيانات بعد | 0 | 0 | jln_section_daily_alert، take_dept_backups_cron |
| `private.enjaz_fin_switches` | قائم بلا بيانات بعد | 0 | 0 | reward_adjust |
| `public.ai_cache` | قائم بلا بيانات بعد | 11 | 0 |  |
| `private.sermon_ref_version` | قائم بلا بيانات بعد | 0 | 1 | sermon_ref_attachment، sermon_ref_get، sermon_ref_review_save |
| `public.my_notes` | قائم بلا بيانات بعد | 0 | 0 |  |
| `public.edge_client_tokens` | قائم بلا بيانات بعد | 1 | 0 | edge_client_key، edge_token_check، issue_edge_token |
| `public.reward_adjustments` | قائم بلا بيانات بعد | 1 | 0 | reward_adjust |
| `public.reward_history_versions` | قائم بلا بيانات بعد | 4 | 0 | reward_history_keep |
| `public.wa_sends` | قائم بلا بيانات بعد | 0 | 0 | jlm_staff_comm_rename |
| `public.sla_rules_log` | قائم بلا بيانات بعد | 0 | 0 | epoch_set، sla_log_list، sla_set |
| `public.comments` | قائم بلا بيانات بعد | 0 | 0 |  |
| `public.perm_delegations` | قائم بلا بيانات بعد | 0 | 1 | b10_deleg_sync، dept_head_dashboard، dept_staff_perms |
| `private.backup_bak_20261216` | قائم بلا بيانات بعد | 3 | 0 | q_apply |
| `public.circ_drafts` | قائم بلا بيانات بعد | 3 | 0 | circ_decide، circ_propose، circ_withdraw |
| `private.sec_watch_log` | قائم بلا بيانات بعد | 0 | 0 | sec_watch |
| `private.sermon_ref_review` | قائم بلا بيانات بعد | 0 | 0 | sermon_ref_get، sermon_ref_review_save |
| `public.khatib_temp` | قائم بلا بيانات بعد | 0 | 0 | exec_dashboard، kh_civil_check، kh_civil_target |
| `public.khatib_links` | قائم بلا بيانات بعد | 29 | 0 | sermon_confirm، sermon_info |
| `public.mosque_geo` | قائم بلا بيانات بعد | 2 | 0 | kh_sync، mosque_geo_list، mosque_geo_set |
| `public.reward_sheet_returns` | قائم بلا بيانات بعد | 0 | 0 | dept_head_dashboard، reward_sheet_return |
| `private.acct_delegate` | قائم بلا بيانات بعد | 0 | 0 | acct_approver، acct_delegate_guard، acct_is_delegate |
| `public.copilot_identity` | قائم بلا بيانات بعد | 0 | 0 | copilot_resolve |
| `public.wa_messages` | قائم بلا بيانات بعد | 0 | 0 | req_file_ok |
| `public.perm_limits` | قائم بلا بيانات بعد | 0 | 0 | dept_perm_limit، dept_perm_limits، perm_area_can |
| `public.perm_templates` | قائم بلا بيانات بعد | 0 | 0 | dept_staff_perms، perm_template_apply، perm_template_archive |
| `private.enjaz_fin_ctx` | قائم بلا بيانات بعد | 0 | 0 | reward_approvals_guard، reward_approve، reward_approve_ctx_ok |
| `public.reward_approvals` | قائم بلا بيانات بعد | 2 | 0 | exec_dashboard، obligations_list، reward_adjust |
| `public.visits` | قائم بلا بيانات بعد | 0 | 0 | req_file_ok |
| `public.portal_profile_requests` | قائم بلا بيانات بعد | 4 | 0 | approval_preview، exec_dashboard، jlm_staff_portal_inbox |
| `public.attendance` | قائم بلا بيانات بعد | 0 | 0 |  |
| `public.awards` | قائم بلا بيانات بعد | 0 | 0 | jlm_staff_comm_rename، portal_me_awards |
| `public.iban_review_log` | قائم بلا بيانات بعد | 1 | 0 | iban_review، iban_review_mark |
| `public.kb_items` | قائم بلا بيانات بعد | 1 | 0 |  |
| `private.wq_dir_audit` | قائم بلا بيانات بعد | 8 | 0 | wq_dir_audit_add، wq_dir_review |
| `public.booking_reviews` | قائم بلا بيانات بعد | 1 | 0 | booking_board، booking_review_close، booking_review_reopen |
| `public.perm_delegation_tasks` | قائم بلا بيانات بعد | 0 | 0 | b10_deleg_sync، perm_delegation_cancel |
| `public.coord_reports` | قائم بلا بيانات بعد | 1 | 0 | exec_dashboard، jlm_staff_comm_rename، jlm_staff_portal_inbox |
| `private.portal_circular_alerts` | قائم بلا بيانات بعد | 0 | 0 | portal_circular_alert_read، portal_circular_enqueue، portal_me_circular_alerts |
| `public.tx_admin_close` | قائم بلا بيانات بعد | 2 | 0 | tx_admin_close، tx_admin_reopen، tx_list_cls |
| `public.permit_checkins` | قائم بلا بيانات بعد | 5 | 0 | act_exec، jlm_req_journey، jln_weekly_digest |
| `public.dept_items` | قائم بلا بيانات بعد | 0 | 0 | dept_items_log، take_dept_backups_cron |
| `public.decision_reads` | مرشّح للحذف | 0 | 0 |  |
| `public.ai_secrets` | مرشّح للحذف | 0 | 0 |  |
| `public.ai_log` | مرشّح للحذف | 0 | 0 |  |
| `public.jl10_task_due_archived` | مرشّح للحذف | 0 | 0 |  |
