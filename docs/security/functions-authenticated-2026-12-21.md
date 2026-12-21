# تصنيف الدوال الـ242 المتاحة للمسجّلين (21/12/2026)

الأعمدة: الدالة | الوسائط | مفتوحة للزائر | التصنيف | ملاحظة | search_path مثبت

| الدالة | الوسائط | مفتوحة للزائر | التصنيف | ملاحظة | search_path مثبت |
|---|---|---|---|---|---|
| account_request_status | p_id uuid, p_username text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| acct_can_approve |  | لا | غلاف/منطقي (فُحص يدويًا) | يحسب صلاحية المستدعي نفسه عبر private.acct_who (auth.uid)؛ منطق منطقي لا يكشف بيانات | نعم |
| acct_delegate_set | p_delegate uuid, p_expires timestamp with time zone, p_enabled boolean, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| act_edit_approve | p_req uuid, p_mosque text, p_comm text | لا | حارس صلاحية فعلي |  | نعم |
| act_edit_preview | p_req uuid | لا | غلاف/منطقي (فُحص يدويًا) | private.req_staff يشترط admin/editor (فُحص نصيًا) | نعم |
| act_ext_set | p_acts text[], p_until date, p_note text | لا | حارس صلاحية فعلي |  | نعم |
| approval_preview | p_kind text, p_id uuid, p_comm text | لا | حارس صلاحية فعلي |  | نعم |
| approval_undo | p_id bigint | لا | حارس صلاحية فعلي |  | نعم |
| assign_comm | p_kind text, p_key text, p_comm text | لا | غلاف/منطقي (فُحص يدويًا) | غلاف لـjlm_assign_comm الذي يشترط admin/editor | نعم |
| assistant_log | p_route text, p_intent text | لا | حارس صلاحية فعلي |  | نعم |
| backup_get | p_id bigint | لا | حارس صلاحية فعلي |  | نعم |
| backup_now |  | لا | حارس صلاحية فعلي |  | نعم |
| backup_status |  | لا | حارس صلاحية فعلي |  | نعم |
| bank_iban_full |  | لا | حارس صلاحية فعلي |  | نعم |
| bank_upsert | p_rows jsonb | لا | حارس صلاحية فعلي |  | نعم |
| circ_add | p_title text, p_body text, p_aud text | لا | حارس صلاحية فعلي |  | نعم |
| circ_cancel | p_id uuid | لا | حارس صلاحية فعلي |  | نعم |
| circ_decide | p_id uuid, p_ok boolean, p_reason text, p_title text, p_body text, p_aud text | لا | حارس صلاحية فعلي |  | نعم |
| circ_propose | p_title text, p_body text, p_aud text | لا | حارس صلاحية فعلي |  | نعم |
| circ_withdraw | p_id uuid | لا | حارس صلاحية فعلي |  | نعم |
| comms_retired |  | لا | حارس صلاحية فعلي |  | نعم |
| control_room |  | لا | حارس صلاحية فعلي |  | نعم |
| coord_suggest |  | لا | حارس صلاحية فعلي |  | نعم |
| counter_rows |  | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| cur_dept |  | لا | حارس صلاحية فعلي |  | نعم |
| cur_dept_strict |  | لا | حارس صلاحية فعلي |  | نعم |
| dept_backup_get | p_id bigint | لا | حارس صلاحية فعلي |  | نعم |
| dept_head_end | p_dept text, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| dept_head_set | p_uid uuid, p_dept text, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| dept_ok | d text | لا | غلاف/منطقي (فُحص يدويًا) | مساعد منطقي لسياسات RLS: نطاق قسم المستدعي عبر my_dept()، يعيد false بلا جلسة | نعم |
| dept_perm_preview | p_uid uuid, p_changes jsonb | لا | حارس صلاحية فعلي |  | نعم |
| dept_perm_set | p_uid uuid, p_perm text, p_on boolean, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| dept_perm_temp | p_uid uuid, p_perm text, p_expires timestamp with time zone, p_reason text, p_starts timestamp with time zone | لا | حارس صلاحية فعلي |  | نعم |
| dept_perm_temp_revoke | p_id bigint, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| dept_scope |  | لا | غلاف/منطقي (فُحص يدويًا) | مساعد منطقي: أقسام نطاق المستدعي عبر my_dept() | نعم |
| dept_staff_perms | p_dept text | لا | حارس صلاحية فعلي |  | نعم |
| epoch_set | p_kind text, p_since date, p_evidence text, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| fin_export_log | p_scope text, p_rows integer | لا | حارس صلاحية فعلي |  | نعم |
| finance_gaps |  | لا | حارس صلاحية فعلي |  | نعم |
| finance_totals | p_from text, p_to text | لا | حارس صلاحية فعلي |  | نعم |
| has_perm | p text | لا | حارس صلاحية فعلي |  | نعم |
| health_summary |  | لا | حارس صلاحية فعلي |  | نعم |
| iban_can_view |  | لا | حارس صلاحية فعلي |  | نعم |
| iban_review |  | لا | حارس صلاحية فعلي |  | نعم |
| iban_review_mark | p_cid text, p_status text, p_note text | لا | حارس صلاحية فعلي |  | نعم |
| injaz_approval_policy |  | لا | حارس صلاحية فعلي |  | نعم |
| injaz_public_stats |  | لا | غلاف/منطقي (فُحص يدويًا) | أعداد مجمّعة فقط لأقسام المستدعي، ضمن القائمة العامة بالتصميم | نعم |
| is_dept_head | p_dept text | لا | غلاف/منطقي (فُحص يدويًا) | مساعد منطقي: يعتمد my_head_dept() للمستدعي | نعم |
| is_observer |  | لا | حارس صلاحية فعلي |  | نعم |
| is_owner |  | لا | حارس صلاحية فعلي |  | نعم |
| is_section_head |  | لا | حارس صلاحية فعلي |  | نعم |
| issue_edge_token |  | لا | حارس صلاحية فعلي |  | نعم |
| jl_men_only |  | لا | حارس صلاحية فعلي |  | نعم |
| job_done | p_name text, p_n integer, p_err text | لا | حارس صلاحية فعلي |  | نعم |
| job_lease | p_name text, p_ttl integer | لا | حارس صلاحية فعلي |  | نعم |
| mosque_comm_list |  | لا | حارس صلاحية فعلي |  | نعم |
| mosque_comm_set | p_mosque text, p_expected uuid, p_comm text | لا | حارس صلاحية فعلي |  | نعم |
| mosque_geo_list |  | لا | حارس صلاحية فعلي |  | نعم |
| mosque_geo_set | p_rec uuid | لا | حارس صلاحية فعلي |  | نعم |
| my_can_permit |  | لا | حارس صلاحية فعلي |  | نعم |
| my_dept |  | لا | حارس صلاحية فعلي |  | نعم |
| my_head_dept |  | لا | حارس صلاحية فعلي |  | نعم |
| my_perms |  | لا | حارس صلاحية فعلي |  | نعم |
| my_role |  | لا | حارس صلاحية فعلي |  | نعم |
| notify_me_test |  | لا | حارس صلاحية فعلي |  | نعم |
| perm_admin_cap |  | لا | حارس صلاحية فعلي |  | نعم |
| perm_area_can | p_area text, p_op text | لا | حارس صلاحية فعلي |  | نعم |
| perm_delegation_cancel | p_id bigint, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| perm_delegation_create | p_from uuid, p_to uuid, p_perms text[], p_task_ids uuid[], p_starts timestamp with time zone, p_ends timestamp with time zone, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| perm_maint |  | لا | حارس صلاحية فعلي |  | نعم |
| perm_template_apply | p_tpl bigint, p_uid uuid, p_reason text, p_expires timestamp with time zone | لا | حارس صلاحية فعلي |  | نعم |
| perm_template_archive | p_id bigint, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| perm_template_save | p_id bigint, p_name text, p_perms text[], p_note text, p_dept text | لا | حارس صلاحية فعلي |  | نعم |
| permit_assets_get |  | لا | حارس صلاحية فعلي |  | نعم |
| permit_attach | p_act text, p_path text, p_no text, p_from date, p_until date, p_url text | لا | حارس صلاحية فعلي |  | نعم |
| permit_checkin | p_id uuid, p_code text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| permit_checkin | p_id uuid, p_code text, p_imam text, p_phone text, p_held boolean, p_attend integer, p_note text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| person_lookup | p_cid text | لا | حارس صلاحية فعلي |  | نعم |
| person_sync |  | لا | حارس صلاحية فعلي |  | نعم |
| portal_activate | p_civil text, p_phone text, p_pin text, p_code text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_circular_alert_read | p_s text, p_id uuid | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_comms | p_sec text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_coord_names |  | لا | حارس صلاحية فعلي |  | نعم |
| portal_coord_signup | p jsonb | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_lesson_start | p_s text, p jsonb | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_logout | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_approval | p_s text, p_no text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_awards | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_calendar | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_circular_alerts | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_deputy | p_s text, p_name text, p_civil text, p_phone text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_deputy_off | p_s text, p_id uuid | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_email | p_s text, p_email text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_hall | p_s text, p jsonb | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_hall_busy | p_s text, p_day date | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_journey | p_s text, p_no bigint | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_khatibs | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_lesson_rec | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_mosque_affiliations | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_permits | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_pin | p_s text, p_old text, p_new text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_profile | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_profile_cancel | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_profile_request | p_s text, p jsonb | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_rec_ask | p_s text, p_act text, p_day date, p_reason text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_rec_ctx | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_reclink | p_s text, p jsonb | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_reclink_off | p_s text, p_id uuid | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_reclinks | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_recreqs | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_renew | p_s text, p_doc text, p_answer text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_renew_cancel | p_s text, p_doc text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_request_cancel | p_s text, p_no bigint, p_reason text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_request_draft | p_s text, p_no bigint | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_request_update | p_s text, p_no bigint, p_rev timestamp with time zone, p jsonb | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_requests | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_sermon | p_s text, p jsonb | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_sermon_undo | p_s text, p_id uuid | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_sermons | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_submit | p_s text, p jsonb | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_substitution_expiry | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_me_topic | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_pin_forgot | p_civil text, p_phone text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_push_sub | p_s text, p_endpoint text, p_p256dh text, p_auth text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_rec_join | p jsonb | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_self_signup | p jsonb | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_sermon_start | p_s text, p jsonb | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_sermon_window | p_s text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_signin | p_civil text, p_pin text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| portal_signup_status | p_ref uuid | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| profile_names |  | لا | حارس صلاحية فعلي |  | نعم |
| rec_del_decide | p_id bigint, p_ok boolean, p_note text | لا | حارس صلاحية فعلي |  | نعم |
| rec_del_file_done | p_path text | لا | غلاف/منطقي (فُحص يدويًا) | يشترط rec_del_file_ok (حذف معتمد ومدير القسم is_dept_head) قبل أي تحديث | نعم |
| rec_del_file_ok | p_name text | لا | غلاف/منطقي (فُحص يدويًا) | يشترط حذفًا معتمدًا وأن المستدعي مدير القسم (is_dept_head) | نعم |
| rec_del_list |  | لا | حارس صلاحية فعلي |  | نعم |
| rec_del_request | p_rec uuid, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| rec_open_decide | p_id uuid, p_ok boolean, p_due date | لا | حارس صلاحية فعلي |  | نعم |
| rec_open_list |  | لا | حارس صلاحية فعلي |  | نعم |
| rec_ref_decide | p_rec uuid, p_ok boolean, p_note text | لا | حارس صلاحية فعلي |  | نعم |
| req_changes | p_id uuid | لا | حارس صلاحية فعلي |  | نعم |
| req_file_ok | p_name text, p_owner text, p_write boolean | نعم | زائر: قائمة بيضاء |  | نعم |
| req_journey | p_id uuid | لا | حارس صلاحية فعلي |  | نعم |
| req_permit_link | p_req uuid, p_permit uuid, p_on boolean | لا | حارس صلاحية فعلي |  | نعم |
| request_account | p_name text, p_username text, p_phone text, p_title text, p_password text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| reward_adjust | p_month text, p_cid text, p_count integer, p_amount numeric, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| reward_amounts |  | لا | حارس صلاحية فعلي |  | نعم |
| reward_approval_latest |  | لا | حارس صلاحية فعلي |  | نعم |
| reward_approve | p_month text, p_rows jsonb | لا | حارس صلاحية فعلي |  | نعم |
| reward_can_amount |  | لا | حارس صلاحية فعلي |  | نعم |
| reward_can_approve |  | لا | غلاف/منطقي (فُحص يدويًا) | منطقي: يعيد false بلا صلاحية اعتماد المكافأة (reward_approve_capacity) | نعم |
| reward_can_approve | p_month text | لا | غلاف/منطقي (فُحص يدويًا) | منطقي: يعيد false بلا صلاحية اعتماد المكافأة (reward_approve_capacity) | نعم |
| reward_iban_full |  | لا | حارس صلاحية فعلي |  | نعم |
| reward_month_locked | p_month text, p_dept text | لا | غلاف/منطقي (فُحص يدويًا) | منطقي: حالة قفل الشهر فقط، يفشل مغلقًا عند null | نعم |
| reward_month_review_set | p_month text, p_status text, p_note text | لا | حارس صلاحية فعلي |  | نعم |
| reward_sheet_return | p_month text, p_action text, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| reward_sheet_return_resolve | p_id bigint, p_note text | لا | حارس صلاحية فعلي |  | نعم |
| reward_sheet_review | p_month text | لا | حارس صلاحية فعلي |  | نعم |
| sermon_amounts | p_month text | لا | حارس صلاحية فعلي |  | نعم |
| sermon_clear_now | p_id bigint, p_expected_updated_at timestamp with time zone, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| sermon_confirm | p_token text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| sermon_correction_decide | p_ids bigint[], p_approve boolean, p_note text | لا | حارس صلاحية فعلي |  | نعم |
| sermon_info | p_token text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| sermon_rate_apply | p_month text, p_rate numeric | لا | حارس صلاحية فعلي |  | نعم |
| sermon_ref_attachment | p_id uuid | لا | حارس صلاحية فعلي |  | نعم |
| sermon_ref_get | p_fri date, p_rec uuid | لا | حارس صلاحية فعلي |  | نعم |
| sermon_ref_review_save | p_rec uuid, p_ref uuid, p_source text, p_ref_quote text, p_rec_quote text, p_note text | لا | حارس صلاحية فعلي |  | نعم |
| sermon_ref_save | p_fri date, p_title text, p_body text, p_mime text, p_file text | لا | حارس صلاحية فعلي |  | نعم |
| set_user_dept | p_uid uuid, p_dept text | لا | حارس صلاحية فعلي |  | نعم |
| set_view_dept | p text | لا | حارس صلاحية فعلي |  | نعم |
| settings_can_read | p_key text | لا | حارس صلاحية فعلي |  | نعم |
| settings_del | p_key text | لا | حارس صلاحية فعلي |  | نعم |
| settings_sermon_rate_readable |  | لا | حارس صلاحية فعلي |  | نعم |
| settings_set | p_key text, p_value jsonb | لا | حارس صلاحية فعلي |  | نعم |
| settings_state |  | لا | حارس صلاحية فعلي |  | نعم |
| sla_set | p_key text, p_patch jsonb, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| staff_activity | p_day date | لا | غلاف/منطقي (فُحص يدويًا) | غلاف لـjlm_staff_activity: admin فقط | نعم |
| staff_comm_rename | p_old text, p_new text | لا | غلاف/منطقي (فُحص يدويًا) | غلاف لـjlm_staff_comm_rename: admin أو مخوّل في settings | نعم |
| staff_lesson_cover |  | لا | حارس صلاحية فعلي |  | نعم |
| staff_portal_accounts |  | لا | غلاف/منطقي (فُحص يدويًا) | غلاف لـjlm_staff_portal_accounts: يشترط my_role() غير null ويقنّع الرقم المدني | نعم |
| staff_portal_activation_code | p_id uuid | لا | غلاف/منطقي (فُحص يدويًا) | غلاف: admin/editor | نعم |
| staff_portal_decide | p_id uuid, p_ok boolean, p_comm text, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| staff_portal_followup |  | لا | حارس صلاحية فعلي |  | نعم |
| staff_portal_inbox |  | لا | غلاف/منطقي (فُحص يدويًا) | غلاف: my_role غير null وdept_ok | نعم |
| staff_portal_open | p_comm text | لا | غلاف/منطقي (فُحص يدويًا) | غلاف: admin/editor | نعم |
| staff_portal_reset | p_id uuid, p_off boolean | لا | غلاف/منطقي (فُحص يدويًا) | غلاف: admin/editor | نعم |
| staff_portal_set_pin | p_id uuid, p_pin text | لا | حارس صلاحية فعلي |  | نعم |
| staff_portal_signups |  | لا | غلاف/منطقي (فُحص يدويًا) | غلاف لـjlm_staff_portal_signups: my_role غير null (يشمل viewer)، يعيد الرقم المدني كاملًا لطلبات 30 يومًا. انظر F-SEC-02 | نعم |
| staff_portal_told | p_kind text, p_id uuid | لا | حارس صلاحية فعلي |  | نعم |
| staff_profile_decide | p_id uuid, p_ok boolean, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| staff_profile_requests |  | لا | غلاف/منطقي (فُحص يدويًا) | غلاف: my_role غير null وdept_ok | نعم |
| staff_sermon_compare | p_id uuid | لا | حارس صلاحية فعلي |  | نعم |
| staff_sermon_retry | p_id uuid | لا | حارس صلاحية فعلي |  | نعم |
| staff_topic_save | p_fri date, p_title text, p_points text | لا | حارس صلاحية فعلي |  | نعم |
| staff_tour_done | p_title text | لا | حارس صلاحية فعلي |  | نعم |
| subst_approve | p_req uuid, p_kh text, p_cid text | لا | حارس صلاحية فعلي |  | نعم |
| subst_preview | p_req uuid | لا | غلاف/منطقي (فُحص يدويًا) | private.subst_staff يشترط admin/editor؛ ويقنّع الرقم المدني (آخر 4) | نعم |
| take_dept_backup | p_dept text | لا | حارس صلاحية فعلي |  | نعم |
| task_can | p_op text | لا | حارس صلاحية فعلي |  | نعم |
| tx_admin_close | p_ref text, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| tx_admin_reopen | p_ref text, p_reason text | لا | حارس صلاحية فعلي |  | نعم |
| vapid_public |  | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| verify_permit | p_id uuid, p_code text | نعم | زائر: قائمة بيضاء | ضمن القائمة البيضاء للزائر (tools/sql/anon_rpc_whitelist.sql) وتتحقق من جلسة البوابة أو الرمز داخلها | نعم |
| wq_att_claim | p_limit integer | لا | حارس صلاحية فعلي |  | نعم |
| wq_att_ok | p_name text, p_owner text, p_write boolean | لا | حارس صلاحية فعلي |  | نعم |
| wq_att_report | p_doc text, p_outcome text, p_files jsonb, p_error_code text | لا | حارس صلاحية فعلي |  | نعم |
| wq_claim | p_id uuid | لا | حارس صلاحية فعلي |  | نعم |
| wq_dir_review |  | لا | حارس صلاحية فعلي |  | نعم |
| wq_kind_review |  | لا | حارس صلاحية فعلي |  | نعم |
| wq_link_confirm | p_child text, p_parent text | لا | حارس صلاحية فعلي |  | نعم |
| wq_link_parents | p_all boolean | لا | حارس صلاحية فعلي |  | نعم |
| wq_refs_known | p text | لا | غلاف/منطقي (فُحص يدويًا) | منطقي: وجود مرجع وثيقة فقط (boolean) | نعم |
| wq_report | p_id uuid, p_status text, p_step text, p_result text, p_ref text | لا | حارس صلاحية فعلي |  | نعم |
| wq_review_list | p_dept text | لا | حارس صلاحية فعلي |  | نعم |
| wq_review_release | p_hold bigint, p_apply boolean | لا | حارس صلاحية فعلي |  | نعم |
| wq_set_att_text | p_id text, p_text text | لا | حارس صلاحية فعلي |  | نعم |
| wq_sync_auto_paused |  | لا | غلاف/منطقي (فُحص يدويًا) | منطقي: حالة إيقاف المزامنة (boolean) | نعم |
| wq_sync_claim_me | p_id bigint | لا | غلاف/منطقي (فُحص يدويًا) | الصيغة ذات الوسيطين غلاف، وذات الثلاثة تشترط غير viewer وauth.uid | نعم |
| wq_sync_claim_me | p_id bigint, p_device text | لا | حارس صلاحية فعلي |  | نعم |
| wq_sync_fail_me | p_id bigint, p_error text | لا | حارس صلاحية فعلي |  | نعم |
| wq_sync_fail_me | p_id bigint, p_error text, p_token uuid | لا | حارس صلاحية فعلي |  | نعم |
| wq_sync_health | p_dept text | لا | حارس صلاحية فعلي |  | نعم |
| wq_sync_now |  | لا | حارس صلاحية فعلي |  | نعم |
| wq_sync_renew | p_id bigint, p_token uuid | لا | حارس صلاحية فعلي |  | نعم |
| wqx_admin | p_op text, p jsonb | لا | حارس صلاحية فعلي |  | نعم |
| wqx_available |  | لا | حارس صلاحية فعلي |  | نعم |
| wqx_center | p_box text, p_q text, p_limit integer, p_offset integer | لا | حارس صلاحية فعلي |  | نعم |
| wqx_draft_mark | p_id uuid, p_what text | لا | حارس صلاحية فعلي |  | نعم |
| wqx_draft_save | p_id uuid, p jsonb | لا | حارس صلاحية فعلي |  | نعم |
| wqx_drafts |  | لا | حارس صلاحية فعلي |  | نعم |
| wqx_health_info |  | لا | حارس صلاحية فعلي |  | نعم |
| wqx_outcome_confirm | p_doc text, p_outcome text | لا | حارس صلاحية فعلي |  | نعم |
| wqx_q_act_approval | p_act text | لا | حارس صلاحية فعلي |  | نعم |
| wqx_q_conditions | p_doc text | لا | حارس صلاحية فعلي |  | نعم |
| wqx_q_expiring | p_days integer | لا | حارس صلاحية فعلي |  | نعم |
| wqx_q_needs_completion |  | لا | حارس صلاحية فعلي |  | نعم |
| wqx_q_overdue |  | لا | غلاف/منطقي (فُحص يدويًا) | غلاف لـwqx_q_unanswered المحروس بسياق wqx_ctx | نعم |
| wqx_q_today |  | لا | حارس صلاحية فعلي |  | نعم |
| wqx_q_unanswered | p_days integer | لا | حارس صلاحية فعلي |  | نعم |
| wqx_review_decide | p_id bigint, p_accept boolean, p_note text, p_outcome text | لا | حارس صلاحية فعلي |  | نعم |
| wqx_review_list | p_state text, p_limit integer | لا | حارس صلاحية فعلي |  | نعم |
| wqx_timeline | p_doc text | لا | حارس صلاحية فعلي |  | نعم |
