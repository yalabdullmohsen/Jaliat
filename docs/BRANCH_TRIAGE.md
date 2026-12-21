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
