# تنظيف كود «إنجاز»

آخر جرد: 17/12/2026 (v406).

## القاعدة الدائمة
- `node tools/deadcode.js` يعرض الدوال والثوابت بلا مستدعٍ وقواعد التنسيق بلا عنصر، و`--fix` يحذف التنسيق الميت. اختبار `tools/tests/deadcode.test.js` يُسقط النشر إن عاد شيء منها.
- `node tools/deadlayers.js` يشمل الآن الملف الأساسي والدوال المصرّح بها مرتين. بعد أي تنظيف: `OLD=<بناء منشور> node tools/e2e/same-views.e2e.js` يقارن كل الشاشات حرفيًا (القديم بنفسه يكشف ضجيج التوقيت).
- وحدات 250 و257 و262 و316 مكتفية بنفسها عمدًا (تُختبر وتُقيَّم وحدها)، فتكرار مساعداتها الصغيرة مقصود.
- الأصناف الجديدة ببادئة لا تستعملها وحدة أخرى: `grep -rn "\.بادئة-" src/modules/*.css` قبل اختيارها. (كانت `rx-` مشتركة بين لوحة «نتيجة الرد» وإدارة الطلبات فأثّرت إحداهما على الأخرى؛ صارت الطلبات `rk-`.)
- كل ما يُستبدل يُحذف في التعديل نفسه.

## الطبقات
لا طبقات متبقية (v705): لا دالة يُعاد تعريفها في وحدة لاحقة، واختبار `no-wrappers` يمنع عودتها. الإضافة إلى دالة قائمة بـ`hookOn`، أو بتعديل مرحلتها.
مراحل الدوال الكبيرة: `vMosques` (mosTable ← mosKind ← mosTabs)، `permitView` (permitSheet ← permitPc ← permitPage ← permitOpen)، `reqForm` (reqDrawer0 ← reqDrawer ← reqFormPc ← reqOpen330)، `iaAnswer` (iaAnswerRules ← iaAnswerFind ← iaAnswerSem)، `vRewards` (vRewardsAll ← vRewardsApr).

## لا يُحذف آليًا
مفاتيح ترجمة البوابة: حُذف 34 مفتاحًا لا ذكر لها في الواجهة ولا الدوال الخادمية ولا القاعدة (v406). الباقي خارج الكود نصه من الخادم أو من صيغ الجمع، فيبقى.

## القاعدة: دوال بلا مستدعٍ (جرد 17/12/2026)
تحليل 706 دوال مقابل الواجهة والبوابة والجسر والدوال الخادمية والسياسات والمشغّلات والجدولة: 48 بلا مستدعٍ.
- **حُذفت (19) في 17/12/2026:** `migrations/2026-12-17_v404_dead_functions.sql` ومعه ملف استرجاع، بموافقة يوسف.
- **تبقى، حسابات الموظفين والبوابة (مالكتها ن3):** portal_activate، portal_register، portal_login، staff_portal_activation_code، portal_coord_names (ونسخها الداخلية)، dept_head_set، dept_head_end، b10_head_assign.
- **تبقى، أدوات صيانة واسترجاع وفحص:** fn_patch، enjaz_patch، enjaz_count، take_rls_snapshot، arc01_ready، arc01_agreement، person_sync، person_hmac، settings_state، jl_men_only.
- **تبقى، مزايا مالية أو وثيقة لها بيانات ولا شاشة تستدعيها:** finance_totals، reward_month_sha، reward_sheet_return_resolve، person_lookup، wqx_drafts، wqx_review_list، wq_kind_review.

## إعادة الجرد (22/12/2026)
كل دوال public بلا مستدعٍ داخل القاعدة أو الجدولة أو السياسات فُحصت مقابل الواجهة والبوابة والجسر ودوال Edge. بقيت 8 بلا مستدعٍ ظاهر، وقرار كل واحدة:
- `counter_rows`: تستدعيها أداة العدّاد خارج المستودع. تبقى.
- `injaz_public_stats`: أرقام عامة لصفحة تعريفية خارج المستودع. تبقى.
- `settings_state`، `jl_men_only`: فحص وصيانة. تبقى.
- `wq_hall_mosque_selftest`، `wq_hall_reply_selftest`: اختبارات ذاتية لقواعد القاعات، تستدعيها الاختبارات. تبقى.
- `sermon_rate_apply` و`si_tok` وجدولا `backup_prison_20261216` و`backup_fix_20261216`: حُذفت بموافقة المالك 22/12/2026.
- الجدولان `_si_payload` و`sig_tmp`: حُذفا بموافقة المالك 23/12/2026.
`private.backup_bak_20261216` فارغ ويبقى: الدالة `private.q_apply` تكتب فيه.
الفهارس غير المستعملة (33) صغيرة وأثرها لا يُذكر، والإحصاء حديث؛ لا حذف الآن.

## v675 (23/12/2026)
- حُذف مسار «Copilot داخل إطار» والجسر القديم له: لم يكن يُرسم منذ add290، وكان «استقبال طلب» ينتظر منه ردًّا لا يصل. الوحدات add7 وadd8 وadd13 وadd72 وadd80 وadd245، وما بقي من `cpData`/`cpAsk`/`msSend` في غيرها.
- دالتا `wa-send` و`wa-webhook` بلا مستعمل، ومقفلتان بمفتاح `disabled`. تبقيان حتى يقرر المالك.
- `_si_payload` و`sig_tmp`: حُذفا بموافقة المالك 23/12/2026، ونسختهما في `private.dropped_20261223`.

## v704 (24/12/2026)
- الإثبات: `same-views` (264 شاشة ونافذة متطابقة حرفيًا مع v703)، وكل اختبارات المتصفح، و`functional`.
- قبل دمج أي غلاف: هل سُلّمت الدالة مرجعًا وقت التحميل (`addEventListener("click", f)` أو داخل مصفوفة)؟ المرجع القديم كان يشير إلى الأساس وحده.
- حُذفت دوال لا تفعل شيئًا مع نداءاتها: ftCard وbridgeCard وdailyDigest وdevNotify وloadAtt، ونافذة كلمة المرور القديمة (passForm الأساسية وsavePass)، وfixActs وfixComms وfixCoords.

## v705 (24/12/2026)
- دُمجت الأغلفة الـ32 الباقية، وغلافا `vSerm` و`draw` داخل `portal.html`. يبقى في البوابة تركيب `draw` في `portal-geo.js` و`portal-nav.js` لأنهما ملفان يُحمَّلان بعد الصفحة.
- حُذف add314 (محرك الرد القديم) واختباره: كل حالاته في `reply-engine.test.js` على المحرك الساري.
- درس: تسليم الأساس (`wsActions0`) لغلاف يتجاوز `hookPipe`، فتسقط الإضافات المسجلة بصمت (خلل الرئيسية من v696). اختباره في `home-workspace.test.js`.

## v706 (25/12/2026)
- `node tools/csslayers.js` يعرض التصريحات التي تلغيها قاعدة لاحقة بالمحدد نفسه والسياق نفسه، و`--fix` يحذفها، واختبار `csslayers` يمنع عودتها. ترتيب الملفات يُقرأ من `src/build.py` لأنه ليس رقميًا (add94 بعد add102، وadd191 بعد add196).
- الإثبات: `same-layout` على 116 شاشة قبل توحيد المسافات (اختلف سجل النسخ وخريطة واحدة بعنصر، وهو ضجيج معروف).
- وثائق منتهية نُقلت إلى `docs/archive`: DB_PERF_D13 وDEBT_STATUS وFN_REVIEW_D16 وPERF_D01.
