# التراجع عن كل ترحيل منذ v712

ما له ملف تراجع يُعاد به، والأحدث أولًا (v721a قبل v719a). وما يسد ثغرة لا يُتراجع عنه، بل يُصلح بترحيل جديد (شرط المالك: تراجع آمن دون إعادة فتح الثغرات). يفرض اكتمال هذا الجدول `tools/tests/rollback-plan.test.js`.

| الترحيل | التراجع |
|---|---|
| v712_safe_save_perms | ملف: 2026-12-25_v712_safe_save_perms_down.sql |
| v712b_old_client_guard | للأمام فقط: يمنع النسخ القديمة من الكتابة فوق الحديثة |
| v712c_permit_mixed | ملف: 2026-12-25_v712cd_down.sql |
| v712d_permit_pdf_retry | ملف: 2026-12-25_v712cd_down.sql |
| v712e_reward_review | ملف: 2026-12-25_v712efg_down.sql |
| v712f_tx_flow | ملف: 2026-12-25_v712efg_down.sql |
| v712g_fast_refs | ملف: 2026-12-25_v712efg_down.sql |
| v712h_read_pack | ملف: 2026-12-26_v712h_v715b_down.sql |
| v714a_session_hash | للأمام فقط: التراجع يعيد رموز الجلسات نصًا مقروءًا |
| v715a_roles_registry | للأمام فقط: التراجع يعيد الصلاحية إلى اسم الدخول |
| v715b_sync_and_bookings | ملف: 2026-12-26_v712h_v715b_down.sql |
| v715c_mfa_ready | للأمام فقط: مطفأ بلا أثر |
| v715e_review_fixes | للأمام فقط: التراجع يفتح تعديل دليل الصرف للموظف |
| v715f_office_by_role | للأمام فقط: التراجع يعيد الصلاحية إلى اسم الدخول |
| v715g_kuwait_today | للأمام فقط: تصحيح توقيت لا أثر له على البيانات |
| v719a_review_fixes | ملف: 2026-12-26_v719a_down.sql |
| v720a_hall_links | ملف: 2026-12-26_v720a_down.sql |
| v721a_staff_decides | ملف: 2026-12-26_v721a_down.sql |
| v722a_calm_server | ملف: 2026-12-26_v722a_down.sql |
| v722b_flow_fixes | ملف: 2026-12-26_v722b_down.sql |
| v723a_audio_proof | ملف: 2026-12-26_v723a_down.sql |
| v724a_audio_windows | ملف: 2026-12-26_v724a_down.sql |
| v727a_admin_timeouts | ملف: 2026-12-26_v727a_down.sql |
| v731a_audio_restore | ملف: 2026-12-26_v731a_down.sql |
| v735a_flow_loops | ملف: 2026-12-27_v735a_down.sql |
| v736a_one_notice | ملف: 2026-12-27_v736a_down.sql |
| v732a_local_archive | ملف: 2026-12-26_v732a_down.sql |
| v743a_no_location | ملف: 2026-12-27_v743a_down.sql |
| v749a_hall_reason | ملف: 2026-12-27_v749a_down.sql |
| v750a_permit_match | ملف: 2026-12-27_v750a_down.sql |
| v751a_permit_push_text | ملف: 2026-12-27_v751a_down.sql |
| v752a_edit_was_now | ملف: 2026-12-27_v752a_down.sql |
| v753a_permit_seen | ملف: 2026-12-27_v753a_down.sql |
| v754a_push_hook | ملف: 2026-12-27_v754a_down.sql |
| v755a_permit_own_time | ملف: 2026-12-27_v755a_down.sql |
| v756a_note_replies | ملف: 2026-12-27_v756a_down.sql |
| v757a_req_letters | ملف: 2026-12-27_v757a_down.sql |
| v759a_mosque_kin | ملف: 2026-12-27_v759a_down.sql |
| v761a_races | ملف: 2026-12-27_v761a_down.sql |
| v768a_radar_fast | ملف: 2026-12-28_v768a_down.sql |
| v769a_tick_fast | ملف: 2026-12-28_v769a_down.sql |
| v770a_true_due | ملف: 2026-12-28_v770a_down.sql |
| v771a_appr_acts | ملف: 2026-12-28_v771a_down.sql |
| v774a_hall_busy | ملف: 2026-12-28_v774a_down.sql |
| v776a_bank_other | ملف: 2026-12-28_v776a_down.sql |
| v776b_false_reject | ملف: 2026-12-28_v776b_down.sql |
| v776c_keep_conditional | ملف: 2026-12-28_v776c_down.sql |
| v776d_duty_alerts | ملف: 2026-12-28_v776d_down.sql |
| v776e_one_waiting | ملف: 2026-12-28_v776e_down.sql |
| v776f_sent_not_replied | ملف: 2026-12-28_v776f_down.sql |
| v776g_no_reply_logged | ملف: 2026-12-28_v776g_down.sql |
| v777a_sent_overdue | ملف: 2026-12-28_v777a_down.sql |
| v778a_staff_deeds | ملف: 2026-12-28_v778a_down.sql |
| v778b_permit_mosque_text | ملف: 2026-12-28_v778b_down.sql |
| v778c_deeds_once | ملف: 2026-12-28_v778c_down.sql |
| v779a_hall_available | ملف: 2026-12-28_v779a_down.sql |
| v779b_no_objection | ملف: 2026-12-28_v779b_down.sql |
| v779c_outcome_edges | ملف: 2026-12-28_v779c_down.sql |
| v780a_deeds_no_cancelled | ملف: 2026-12-28_v780a_down.sql |
| v780b_permit_vs_act | ملف: 2026-12-28_v780b_down.sql |
| v780c_permit_act_text | ملف: 2026-12-28_v780c_down.sql |
| v780d_permit_act_taraweeh | ملف: 2026-12-28_v780d_down.sql |
| v780e_fn_costs | ملف: 2026-12-28_v780e_down.sql |
| v780f_permit_no_time_title | ملف: 2026-12-28_v780f_down.sql |
| v780g_reply_of_ours | ملف: 2026-12-28_v780g_down.sql |
| v780h_unread_replies | ملف: 2026-12-28_v780h_down.sql |
| v781a_counter_auto | ملف: 2026-12-28_v781a_down.sql |
| v785a_staff_pw_forgot | ملف: 2026-12-28_v785a_down.sql |
| v786a_reply_refs_batch | ملف: 2026-12-28_v786a_down.sql |
| v786b_reply_refs_once | ملف: 2026-12-28_v786b_down.sql |
| v788a_portal_notices | ملف: 2026-12-28_v788a_down.sql |
| v790a_permit_after_return | ملف: 2026-12-28_v790a_down.sql |
| v791a_wq_women | ملف: 2026-12-28_v791a_down.sql |
| v798_ipc_pull_off | ملف: 2026-12-28_v798_ipc_pull_off_down.sql |
| v800a_portal_my_mosques | ملف: 2026-12-28_v800a_down.sql |
| v800b_my_mosques_cover | ملف: 2026-12-28_v800b_down.sql |
| v800c_my_mosques_swap_first | ملف: 2026-12-28_v800c_down.sql |
| v805a_rec_unsent | ملف: 2026-12-28_v805a_down.sql |
| v805b_rec_unsent_match | ملف: 2026-12-28_v805b_down.sql |
| v808a_match_wait | ملف: 2026-12-29_v808a_down.sql |
| v808b_portal_fast | ملف: 2026-12-29_v808b_down.sql |
| v810a_row_read | ملف: 2026-12-29_v810a_down.sql |
| v811a_dated_letter | ملف: 2026-12-29_v811a_down.sql |
| v816a_mosque_aka | ملف: 2026-12-29_v816a_down.sql |
| v817a_reply_end | ملف: 2026-12-29_v817a_down.sql |
| v818a_written_reply | ملف: 2026-12-29_v818a_down.sql |
| v818b_usual_terms | ملف: 2026-12-29_v818b_down.sql |
| v818c_late_note | ملف: 2026-12-29_v818c_down.sql |
| v820a_note_approval | ملف: 2026-12-29_v820a_down.sql |
| v820b_ref_typo | ملف: 2026-12-29_v820b_down.sql |
| v821a_many_prayers | ملف: 2026-12-29_v821a_down.sql |
| v821b_no_hidden | ملف: 2026-12-29_v821b_down.sql |
| v822a_row_ready | ملف: 2026-12-29_v822a_down.sql |
| v823a_split_rows | ملف: 2026-12-29_v823a_down.sql |
| v823b_late_fast | ملف: 2026-12-29_v823b_down.sql |
| v824a_start_daily | ملف: 2026-12-29_v824a_down.sql |
| v825a_permit_pdf_code | ملف: 2026-12-29_v825a_down.sql |
| v825b_staff_accounts | ملف: 2026-12-29_v825b_down.sql |
| v826a_circle_row | ملف: 2026-12-29_v826a_down.sql |
| v826b_approval_rows | ملف: 2026-12-29_v826b_down.sql |
| v827a_act_coord | ملف: 2026-12-29_v827a_down.sql |
| v827b_title_not_term | ملف: 2026-12-29_v827b_down.sql |
| v828a_req_fix | ملف: 2026-12-29_v828a_down.sql |
| v829a_load | ملف: 2026-12-29_v829a_down.sql |
| v829b_light | ملف: 2026-12-29_v829b_down.sql |
| v830a_aka_match | ملف: 2026-12-29_v830a_down.sql |
| v831a_late_memo | ملف: 2026-12-29_v831a_down.sql |
| v831b_hold_dates | ملف: 2026-12-29_v831b_down.sql |
| v832a_wq_com_m_only | ملف: 2026-12-30_v832a_down.sql |
| v833a_hall_pending | ملف: 2026-12-30_v833a_down.sql |
| v834a_act_row | ملف: 2026-12-30_v834a_down.sql |
| v837a_head_rec | ملف: 2026-12-31_v837a_down.sql |
| v837b_rec_edit | ملف: 2026-12-31_v837b_down.sql |
| v838a_rec_owner | ملف: 2026-12-31_v838a_down.sql |
| v839a_owner_of_permit | ملف: 2026-12-31_v839a_down.sql |
| v839b_role_access | ملف: 2026-12-31_v839b_down.sql |
| v841a_search | ملف: 2026-12-31_v841a_down.sql |
| v843a_rec_dup | ملف: 2027-01-01_v843a_down.sql |
