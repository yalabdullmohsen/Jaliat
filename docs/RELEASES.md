# سجل الإصدارات (مولَّد آليًا — tools/release_manifest.py)

الإصدار الموحد = رقم كاش sw.js. أرقام vNNN أرقام ميزات محجوزة لكل مسار.

## الإصدار 445 — 2026-12-10 (80e8b12)
- v261 — الكتابة على sermons تُعاد مرة واحدة بلا amount عند رفض العمود (بعد 09b) دون ابتلاع أخطاء أخرى
- v261 — كتابة الخطب تتكيف مع 09b بإعادة واحدة بلا المبلغ — كاش v445

## الإصدار 444 — 2026-12-10 (11a70ba)
- v260 — قراءة sermons لا تعتمد على توقيت pkgProbe (قراءة مؤجلة تصحّح أعمدتها بعد 09b مع الرجوع عند غياب عمود)
- v260 — قراءة الخطب آمنة قبل فحص الحزمة وبعد 09b — كاش v444

## الإصدار 443 — 2026-12-10 (50f5253)
- v259 — تنزيل نسخة القسم الفارغة ملف Excel صالح بورقة «لا بيانات لهذا القسم»، ونقل nextFri بيوم الكويت إلى add44
- v259 — نسخة القسم الفارغة تُنزَّل ملفًا صالحًا، والجمعة القادمة بيوم الكويت في المصدر — كاش v443

## الإصدار 442 — 2026-12-10 (9108ca9)
- v252 — المراجعة الوظيفية (توقيت الكويت مركزيًا، ترتيب وتصدير التواريخ بقيمتها، لا هواتف في تخزين المتصفح، تنظيف المفاتيح القديم
- v252 — نشر المراجعة الوظيفية (توقيت الكويت مركزيًا، إصلاحات الشاشات، تنظيف التخزين المحلي) — كاش v442

## الإصدار 441 — 2026-12-10 (09f1c3b)
- v258 — إيقاف صور الخرائط الخارجية في النظام والبوابة إلى حين الاستضافة المحلية — كاش v441

## الإصدار 440 — 2026-12-10 (448e159)
- v257a — خريطة OSM بلا عنوان مُحيل وبنطاق واحد ثابت
- v257 — توافق الواجهة مع الحزمة الأمنية النهائية (المبالغ بصلاحية مستقلة، الخطب بلا عمود المبلغ بعد 09b، تنزيل نسخ القسم عبر دال
- v257 — توافق الواجهة مع الحزمة الأمنية (09b، نسخ القسم، حجب المبالغ) + خريطة بلا مُحيل — كاش v440

## الإصدار 439 — 2026-12-10 (96ae9a6)
- v256 — إغلاق بنود سجل التنفيذ المتبقية (استضافة المكتبات محليًا، اختبار المتصفح في CI، أطلس الشاشات، سجل hooks، مرفقات الطلبات 
- v256b — نشر استضافة المكتبات محليًا واختبارات المتصفح في CI وبقية بنود السجل

## الإصدار 438 — 2026-12-10 (280fe63)
- v255 — «وكيل إنجاز» (Microsoft 365 Copilot Agent Builder) مسارًا افتراضيًا بلا موافقة مسؤول، رابط الوكيل، وحزمة معرفة OneDrive
- v255b — نشر وكيل إنجاز (Agent Builder) مع التزام بوابات الجودة الجديدة (uiConfirm، logErr، قائمة الإدراج)

## الإصدار 437 — 2026-12-10 (95c98ac)
- v253 — تحصين الجودة (DATA-05 فحص قبل تصدير كشف المكافآت، SEC-08 فحص XSS لقوالب HTML، ARC-03 لا catch صامت في مسارات الحفظ والجل
- v253b — نشر تحصين الجودة (فحص قبل التصدير المالي، فحص حقن HTML، إنهاء الأخطاء الصامتة، نافذة تأكيد موحدة، بصمات المكتبات، قائمة 

## الإصدار 436 — 2026-12-10 (ee5655e)
- v254 — مساعد إنجاز الذكي مدعوم من Microsoft 365 Copilot عبر طبقة وسيطة محروسة
- v254b — نشر مساعد إنجاز الذكي المدعوم من Microsoft 365 Copilot (مفتاح البيانات مغلق افتراضيًا) وإغلاق مسار الإرسال القديم الكامل

## الإصدار 435 — 2026-12-10 (85f9f5f)
- v251 — نقلة بصرية هادئة: رئيسية مركّزة بلا تكرار (دمج أولويات اليوم الفريدة في «تحتاج تدخلي» وزر «كل الأولويات»، مواعيد الرادار
- v251b — نشر النقلة البصرية (الرئيسية بلا تكرار، القائمة، الشاشات الكبيرة، الأدراج، البوابة)

## الإصدار 434 — 2026-12-10 (b4de576)
- v246c — قواعد المتابعة الأولية والدورية وتأكيد الاكتمال، وتنبيه «تصريح قائم لنشاط ملغى» في الرادار، واستثناء private-backups
- v246d — نشر واجهة قواعد المهل الإضافية وتنبيه التصريح القائم لنشاط ملغى

## الإصدار 433 — 2026-12-10 (41f3a05)
- v250 — security hardening P0, sensitive data and finance access narrowed with guarded server functions
- v250b — نشر واجهة التحصين الأمني (متوافقة قبل تطبيق ترحيلات الخادم وبعده)

## الإصدار 432 — 2026-12-10 (0fc8afd)
- v247 — تدقيق لغوي مركزي شامل: صياغة كل الأعداد مع المعدود عبر arCount (والقاموس الموسّع)، ودالة واحدة للمدد النسبية arAgo/arAgo
- v247b — نشر التدقيق اللغوي المركزي وإزالة آخر الصياغات اليدوية (add234، add238) وتضييق قوائم الاستثناء

## الإصدار 431 — 2026-12-10 (96e753e)
- v246 — إعدادات المهل المركزية (sla_rules) وحدود بدء تتبع مستقلة لكل نوع وتصنيف موحد بسبع حالات
- v246b — نشر واجهة إعدادات المهل المركزية والتصنيف الموحد (بقيم احتياطية حتى تطبيق ترحيل الخادم)

## الإصدار 430 — 2026-12-10 (f494678)
- v248b — نشر سياسة التخزين المحلي (عزل المسودات والإعدادات، حظر الحقول الحساسة، المسح عند الخروج وتبديل الحساب)
- v249 — إصلاحات المراجعة المستقلة (M3 حد finance_gaps الأعلى حتى الشهر السابق بتوقيت الكويت مع «لم يُستورد بعد: يحتاج مراجعة»، M
- v249b — نشر إصلاحات المراجعة (فجوات المكافآت، الجلب الكامل للقوائم، الإخفاء المركزي، وثيقة الاسترجاع، النسخة الخارجية)

## الإصدار 429 — 2026-12-10 (180f05e)
- v248 — سياسة موحّدة للتخزين المحلي (عزل المستخدم والقسم، لا حقول حساسة في المسودات، مسح عند الخروج وتبديل الحساب)

## الإصدار 428 — 2026-12-10 (caf7fe1)
- v243 — design system foundation reapplied on main, shared component layer, home "more" fold
- v243b — نشر نظام التصميم والنقلة البصرية وتركيز الرئيسية

## الإصدار 427 — 2026-12-10 (11d388c)
- v244 — منظومة تنبيهات واحدة (alertKey) بلا تكرار بين الرئيسية وصندوق عملي والالتزامات والرادار مع وسم المصادر واحترام تأجيل/إغل
- v244b — نشر توحيد التنبيهات والإغلاق الإداري

## الإصدار 426 — 2026-12-10 (93c3ca5)
- v240 — طبقة الجداول والنماذج المشتركة لكل الشاشات (رأس ثابت، ترتيب، أعمدة وكثافة، بطاقات الجوال، حالات موحدة، تحقق عربي، حماية 
- v240b — نشر طبقة الجداول والنماذج المشتركة

## الإصدار 425 — 2026-12-10 (865839f)
- v245 — تعليق إرسال بيانات إنجاز إلى Microsoft 365 Copilot (كل الإرسال عبر cpSuspended) واختبار يمنع العودة

## الإصدار 424 — 2026-12-10 (ec1520a)
- v238c — إعادة بناء الملفات المنشورة
- v241 — صياغة الأعداد مع المعدود بقاعدة مركزية arCount بدل «9 يوم» و«10 بند»
- v239 — بوابة المنسقين: «ما ينتظرك» في الرئيسية، و«طلب جديد» بمسودة آمنة ونسخ من نشاط سابق وتحقق فوري، والمرحلة الحالية مفتوحة ف
- v239b — نشر البوابة وصياغة الأعداد

## الإصدار 423 — 2026-12-10 (dadcad8)
- v242 — إيقاف إرسال البيانات إلى Gemini (الدوال ai وdoc-read وsermon-transcribe ترفض 410) وضابط الاتصالات الخارجية
- v238 — محرك إجراءات بتعريفات بيانات، ومساعد إكمال المعاملة في الأدراج، وربط الرادار والإحاطة بموضع الخطوة
- v236 — الأداء (المسار I) — derive بلا حساب مهدر، وصفوف القوائم الطويلة المخفية لا تُرسم، ولا msal بلا جلسة Microsoft، وطلب ملف 
- v238b — نشر محرك الإجراءات والأداء وإيقاف Gemini

## الإصدار 422 — 2026-12-10 (2691457)
- v224c — إزالة علامات تعارض من بيانات الاختبار واختبار يمنع تكرارها

## الإصدار 421 — 2026-12-10 (48d79df)
- v224 — executive dashboard for the manager and section head, every number opens its records
- v224b — نشر لوحة القيادة التنفيذية

## الإصدار 420 — 2026-12-10 (b4f926c)
- v230 — الرئيسية مساحة عمل ذكية حسب الدور والقائمة في ست مجموعات
- v237 — مركز مراجعة البيانات البنكية لأصحاب iban_view
- v230b — نشر الرئيسية الجديدة والقائمة ومركز مراجعة البيانات البنكية

## الإصدار 419 — 2026-12-10 (17935e6)
- v232 — الملف الشامل 360 ومستكشف العلاقات ومركز المعرفة والحالات المشابهة
- v232b — إصلاح بوابة النشر (اختبار مطابقة لا يصح في CI) وقيم اختبار وهمية؛ نشر الملف الشامل

## الإصدار 418 — 2026-12-10 (887a25c)
- v231 — صندوق عملي ومركز الالتزامات والاستحقاقات
- v235 — البحث المؤسسي (فهرس مخزّن، تطبيع عربي، إبراز، إخفاء الرقم المدني والآيبان، كل المهام والحجوزات) ومنشئ التقارير (مصادر وف
- v231b — نشر صندوق العمل والالتزامات والبحث والتقارير

## الإصدار 417 — 2026-12-10 (58b02a7)
- v225 — unified transactions center (phase one, read-only)
- v234 — «المساعد» العائم المحلي، محرك قواعد حتمي بلا إرسال خارجي
- v225b — نشر مركز المعاملات والمساعد المحلي

## الإصدار 416 — 2026-12-10 (ee9a83c)
- v233 — غرفة التحكم للمدير فوق صحة النظام (اتجاهات المهام، الحوادث المجمعة، النسخ، التكاملات، حجوم الجداول)
- v233b — نشر غرفة التحكم وتحديث سجل الإصدارات

## الإصدار 415 — 2026-12-10 (c50bdcb)
- v228 — سجل إصدارات آلي واختبار سلامة الدمج

## الإصدار 414 — 2026-12-10 (f490e5d)
- v223 — عرض الأنشطة بحسب حالتها المشتقة: الحالية والقادمة افتراضيًا، وفلاتر المنتهية والملغاة والمؤجلة، والمنتهية تبقى في التقوي
- v223b — شارة «قادم» للقادم في البوابة من الحالة المشتقة، وعدد «أنشطتي» من مصدر «الكل» بصيغة عربية، وخلية «الموافقة والتصريح» تمت
- v223c — رفع رقم الكاش لنشر عرض الأنشطة

## الإصدار 413 — 2026-12-10 (5c3c2d2)
- v227 — ضم الوحدات الجديدة تلقائيًا في البناء لمنع تعارض الفروع
- v222 — دورة حياة تنبيهات الرادار ومراجعة الحجوزات

## الإصدار 412 — 2026-12-10 (9c6773a)
- v226 — فصل صلاحيات الآيبان (اطلاع/تعديل/تصدير) وتسجيل التصدير المالي

## الإصدار 411 — 2026-12-10 (a7652f7)
- v220 — management radar and daily briefing on the home page

## الإصدار 410 — 2026-12-10 (06604c9)
- v219 — حالة النشاط المشتقة في الخادم (act_effective) تطابق effAct، فلا تعرض البوابة وتقويمها المنتهي كأنه مستمر (DATA-10)

## الإصدار 409 — 2026-12-10 (323c848)
- v218b — manager adjustment entry for approved locked reward months

## الإصدار 408 — 2026-12-10 (705a141)
- v218 — system health center for the manager with hourly checks and alerts

## الإصدار 407 — 2026-12-10 (bf167bf)
- v217 — missing reward months are flagged with their review status, and cancelled sermons are archived instead of deleted

## الإصدار 406 — 2026-12-10 (3dad413)
- v216 — (prepared, not deployed): IBAN least privilege in UI (masked last four, full via authorised RPC, guarded financial expor

## الإصدار 405 — 2026-12-09 (44f2480)
- v215 — sermon records are cancelled by a reasoned request approved by the manager instead of direct deletion

## الإصدار 404 — 2026-12-09 (8385be0)
- v214 — reward sheet approval is verified and recorded on the server and the approved month is locked

## الإصدار 403 — 2026-12-09 (d4fd2d3)
- v213 — (local, not deployed): paginated complete fetch sbAll replaces fixed limits; financial guard blocks totals/approval/expo
- v213 — complete paginated data loading (all reward months shown) and financial guard against incomplete data

## الإصدار 402 — 2026-12-09 (05203f6)
- v212 — background linking jobs run from one browser at a time with server lock and run log; error reports are sanitized

## الإصدار 401 — 2026-12-09 (87d6a22)
- v211b — personal key for the Sahl script, sensitive-data scan and verified release path

## الإصدار 400 — 2026-12-09 (04aafc4)
- v211 — temporary khatib Fridays are no longer recorded as delivered automatically; staff confirm them with the fill button

## الإصدار 399 — 2026-12-09 (66babad)
- v210c — removed per-language reserve section from khatibs page and tidied the page header

## الإصدار 398 — 2026-12-09 (0242b72)
- v207d — stronger temporary khatib search (diacritics, hamza, Arabic digits, words in any order) and non-eligible matches shown w

## الإصدار 397 — 2026-12-09 (0cadb57)
- v210b — actions column moved to the left end of the khatibs table

## الإصدار 396 — 2026-12-09 (9ce52bf)
- v207c — temporary khatib pickers show the full eligible list grouped (community backups, community approved, approved without co

## الإصدار 395 — 2026-12-09 (8b3d71a)
- v209b — temporary khatib and notes button inside the Friday cell window in records and rewards

## الإصدار 394 — 2026-12-09 (d15ac7b)
- v210 — softer khatibs table separators and title accent

## الإصدار 393 — 2026-12-09 (88201f1)
- v209 — larger, clearer Friday cell window with notes, temporary khatib and swap details

## الإصدار 391 — 2026-12-09 (5cc1d4c)
- v208 — temporary khatib for a period per mosque, auto-ends, Fridays recorded to rewards automatically

## الإصدار 390 — 2026-12-09 (c908380)
- v207b — approved khatibs without mosque or community appear in temporary khatib search and bind to the mosque community

## الإصدار 389 — 2026-12-09 (45c7ca3)
- v207 — khatib database tab (primary, backup, approved without mosque), temporary khatib chosen by search with eligibility rules

## الإصدار 387 — 2026-12-09 (7ae747d)
- v206 — password minimum 12 in all account and password forms, Arabic auth errors, forgot-password help, session-expiry notice

## الإصدار 385 — 2026-12-08 (7b46db0)
- v205 — seminar activity type held in halls, auto hall booking

## الإصدار 384 — 2026-12-08 (a0d5494)
- v204h — delete icon per row in khatibs table with choices (primary, backup, whole mosque) and confirmation

## الإصدار 383 — 2026-12-08 (d354624)
- v204g — kh_delete permission lets Ibrahim delete khatib mosques
