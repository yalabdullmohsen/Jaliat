# فرز الفروع غير المدمجة (21/12/2026)

قراءة فقط: لا حذف ولا دمج. «diverged» لفروع قديمة غالبًا تعني دمجها بالضغط (squash) في main أو استبدالها بنسخة أحدث؛ الدمج الكامل لأي فرع قديم يُرجع كودًا قديمًا فوق الجديد.

- الإجمالي: 86 فرعًا غير main.
- قديمة (متأخرة 200 عملية فأكثر عن main): 67. لا تُدمج كاملة؛ تُراجع ملفاتها فقط إن ظهر نقص.
- حديثة (أقل من 200): 19، وهي التي تحتاج قرارًا:

| الفرع | متقدم | متأخر | ملفات |
|---|---|---|---|
| release | 1 | 0 | 7 |
| tts-work | behind | 0 | 9 |
| audit/injaz-20261221-p0-p1 | 0 | 10 | 0 |
| dot/injaz-inbox-notices-attachments-20261221 | 0 | 13 | 0 |
| dot/injaz-refresh-portal-on-return-20261221 | 0 | 15 | 0 |
| dot/injaz-portal-request-list-20261221 | 0 | 16 | 0 |
| dot/coordinator-request-clarity-reviewed-20261221 | 0 | 17 | 0 |
| dot/coordinator-request-clarity-20261221 | 2 | 18 | 14 |
| integration/verified-rev2-20261220 | 1 | 18 | 45 |
| dot/coordinator-self-service-verified | 0 | 42 | 0 |
| dot/coordinator-request-self-service | 1 | 43 | 19 |
| dot/portal-actions-hall-pause | 0 | 43 | 0 |
| dot/portal-recording-export | 0 | 44 | 0 |
| dot/portal-account-choice | 0 | 45 | 0 |
| dot/rewards-review-before-payment | 0 | 46 | 0 |
| chatgpt/audit-hardening-2026-12-17 | 2 | 74 | 7 |
| tools/where-map | 0 | 89 | 0 |
| dev/requests-redesign | 0 | 96 | 0 |
| fix/wq-sub-letters | 1 | 175 | 6 |

القرار المقترح: فروع dot/* وintegration/verified-rev2 وaudit/injaz-20261221-p0-p1 يتحقق الموظف/المالك من وصول محتواها إلى main (غالبًا دُمج بنسخ v610–v616) قبل أي حذف. فرع tts-work بلا سلف مشترك مع main.

## ملحق 21/12/2026 (D-18): لماذا لا يُحسم المدموج من غير المدموج بالأنساب
أقرب سلف مشترك بين `main` وأحدث الفروع (`chatgpt/audit-hardening-2026-12-17` و`tools/where-map` و`dev/requests-redesign` و`fix/wq-sub-letters`) هو تاريخ اليوم نفسه، أي أن تاريخ `main` أُعيد تشكيله (دمج بالضغط عبر `release`)، فعدّ الإيداعات (500 إلى 866 لكل فرع) وفروق الأنساب لا يدلان على شيء. الحسم الصحيح محتوى لا نسب: يُقارن كل فرع بملفاته المعدَّلة وحدها (`git diff main...branch -- <ملف>`) بعد توحيد القواعد، وهذا يحتاج قرار المالك أي الفروع يستحق المراجعة. لم يُحذف أي فرع، وتبقى الـ87 كما هي ريثما يقرر المالك.

## الفرز بسجل طلبات الدمج (22/12/2026)
معيار «مدموج»: طلب دمج MERGED رأسه نفس رأس الفرع الحالي، فلا عمل بعده. GitHub يحفظ رأس كل طلب، فالفرع المحذوف يُستعاد من صفحته.

**مدموجة بالضبط (71):** `ai-perm` (2026-11-28، #39)، `coord/suggest-label` (2026-11-26، #31)، `dev/requests-redesign` (2026-12-16، #91)، `docs/page-guides` (2026-11-26، #32)، `dot/assigned-request-tasks-and-renewal-isolation-20261221` (2026-12-21، #103)، `dot/coordinator-request-clarity-reviewed-20261221` (2026-12-21، #95)، `dot/hide-recorder-identity-public-login-20261221` (2026-12-21، #100)، `dot/injaz-inbox-notices-attachments-20261221` (2026-12-21، #98)، `dot/injaz-portal-request-list-20261221` (2026-12-21، #96)، `dot/injaz-public-identity-entry-20261221` (2026-12-21، #99)، `dot/injaz-refresh-portal-on-return-20261221` (2026-12-21، #97)، `dot/optional-standby-preacher-20261221` (2026-12-21، #102)، `dot/personal-work-followup-20261221` (2026-12-21، #104)، `dot/public-access-hub-20261221` (2026-12-21، #101)، `dot/rewards-review-before-payment` (2026-12-20، #93)، `fix/notif-filters` (2026-11-26، #30)، `halls-ui` (2026-11-29، #44)، `jl-att-wq` (2026-12-06، #82)، `jl-digits2` (2026-12-06، #86)، `jl-halls` (2026-11-28، #41)، `jl-halls-2` (2026-11-28، #42)، `jl-halls-3` (2026-11-28، #43)، `jl-halls-approvals` (2026-11-29، #46)، `jl-halls-mosque` (2026-11-29، #45)، `jl-permit-multi` (2026-12-07، #89)، `jl-portal-const` (2026-12-06، #83)، `jl-sidefoot` (2026-12-06، #88)، `jl-sync-2` (2026-11-28، #40)، `jl-sync-now` (2026-11-28، #34)، `jl/audit-fixes` (2026-12-01، #78)، `jl/audit-portal-win` (2026-12-01، #79)، `jl/central-link-1` (2026-12-01، #66)، `jl/central-link-2` (2026-12-01، #68)، `jl/khutaba-table` (2026-12-01، #75)، `jl/missing-data-clarity` (2026-12-01، #73)، `jl/mosques-ui` (2026-12-01، #77)، `jl/permit-epoch` (2026-12-01، #74)، `jl/permit-recipients` (2026-12-01، #76)، `jl/pin-forgot` (2026-12-01، #72)، `jl/pin-reset` (2026-12-01، #71)، `jl/portal-approval-details` (2026-11-29، #54)، `jl/portal-approvals-permits` (2026-11-29، #55)، `jl/portal-audit-1` (2026-12-01، #57)، `jl/portal-audit-2` (2026-12-01، #58)، `jl/portal-audit-bugs` (2026-12-01، #64)، `jl/portal-calendar` (2026-11-29، #56)، `jl/portal-cleanup` (2026-12-01، #65)، `jl/portal-comms-stale` (2026-12-01، #70)، `jl/portal-stale` (2026-12-01، #67)، `jl/portal-theme` (2026-11-29، #53)، `jl/portal-wording-ar` (2026-12-01، #59)، `jl/portal-wording-code` (2026-12-01، #60)، `jl/portal-wording-tr` (2026-12-01، #62)، `jl/profile-decide-all-staff` (2026-12-01، #63)، `jl/profile-i18n-polish` (2026-12-01، #69)، `jl/profile-update` (2026-12-01، #61)، `jl/sermon-report` (2026-11-29، #51)، `jl/sermon-report-photos` (2026-11-29، #52)، `jl/women-phase2` (2026-12-02، #81)، `jl/women-section` (2026-12-02، #80)، `n1/ai-nav` (2026-11-28، #38)، `n1/header-clock` (2026-11-28، #37)، `n1/jl10-notif` (2026-11-25، #28)، `n1/no-emoji-icons` (2026-11-28، #35)، `n1/no-emoji-icons-p2` (2026-11-28، #36)، `perf31-measure2` (2026-11-29، #50)، `perf31-preload` (2026-11-29، #48)، `perf31-split-app` (2026-11-29، #47)، `perf31-wq-cols` (2026-11-29، #49)، `permit-kind` (2026-11-25، #29)، `responsive-polish` (2026-11-27، #33).

**تبقى للمراجعة (21):** `archive/merged-branches-2026-12-09` (2026-12-09)، `audit/injaz-20261221-p0-p1` (2026-12-21)، `chatgpt/audit-hardening-2026-12-17` (2026-12-17)، `dot/coordinator-request-clarity-20261221` (2026-12-21)، `dot/coordinator-request-self-service` (2026-12-20)، `dot/coordinator-self-service-verified` (2026-12-20)، `dot/portal-account-choice` (2026-12-20)، `dot/portal-actions-hall-pause` (2026-12-20)، `dot/portal-recording-export` (2026-12-20)، `fix/wq-sub-letters` (2026-12-14)، `integration/verified-rev2-20261220` (2026-12-20)، `jl-hide-books` (2026-12-06)، `jl-sr-unauto` (2026-12-06)، `jl-sr-unauto2` (2026-12-06)، `n1/jl8-adds` (2026-11-25)، `n1/jl9-design` (2026-11-25)، `n1/jl9-font` (2026-11-25)، `restore-injazkwt-domain` (2026-11-03)، `tools/where-map` (2026-12-16)، `tts-work` (2026-10-20)، `v609-sub-replies` (2026-12-21).

## الفروع الـ21 الباقية: تصنيفها (22/12/2026)
- **لا عمل خارج main (7):** `tools/where-map`، `dot/portal-account-choice`، `dot/portal-recording-export`، `dot/portal-actions-hall-pause`، `dot/coordinator-self-service-verified`، `audit/injaz-20261221-p0-p1`، `v609-sub-replies`. كل commit فيها موجود في تاريخ main.
- **تجاوزها عمل لاحق، بدليل (5):** `fix/wq-sub-letters` (الجسر 3.1.1 يقرأ الكتب الفرعية)، `dot/coordinator-request-clarity-20261221` (دُمجت نسختها المراجعة #95)، `dot/coordinator-request-self-service` (دُمجت نسختها المتحقق منها)، `restore-injazkwt-domain` (CNAME في main)، `chatgpt/audit-hardening-2026-12-17` (#92 مفتوح: سياساته الثلاث طُبّقت 22/12، ويبقى منه تحسين صغير لفحص مرفق فارغ لا مستدعٍ له).
- **قديمة، تجاوزها مرجّح ولم يُثبت (6):** `n1/jl8-adds`، `n1/jl9-design`، `n1/jl9-font`، `jl-sr-unauto`، `jl-sr-unauto2`، `jl-hide-books`.
- **تبقى (3):** `archive/merged-branches-2026-12-09` (أرشيف دائم لرؤوس 59 فرعًا)، `tts-work` (عمل مستقل)، `integration/verified-rev2-20261220` (حُسم 22/12 بتفويض يوسف: لا يُدمج كاملًا لتعارضه في 9 ملفات. أُخذت فكرته في v645: قيمة الخطبة ثابتة 20، وتنبيه التكرار والرقم المدني والمبلغ المخالف، ومنع الكشف الناقص، والتصدير بعد تأكيد التسجيل، وإلغاء تطبيق القيمة على الشهر. لم يؤخذ منه: ملفات finance غير الموصولة، وتعديلات المرفقات وسجل الطلبات).
