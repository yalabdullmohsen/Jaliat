# إنشاء «وكيل إنجاز» من حساب الوزارة (خطوات قصيرة)

لا يحتاج طلبًا لمسؤول تقنية المعلومات ولا شراء: إنشاء الوكلاء في Agent Builder قدرة أساسية في Copilot متى كانت الوكلاء مفعّلة في المستأجر، والوكيل الجديد خاص بصاحبه حتى يشاركه ([المصدر](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/agent-builder-share-manage-agents)). Agent Builder متاح على الويب وفي Teams لسطح المكتب، وليس على الجوال ([المصدر](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/agent-builder)).

## أ) جهّز المعرفة (دقيقة واحدة)
1. في إنجاز: لوحة الأوامر ← **حالة تكامل Copilot**.
2. اضغط **تحديث حزمة معرفة الوكيل** (يطلب تسجيل الدخول بحساب الوزارة إن لم تكن مسجلًا).
3. بعد «رُفعت الحزمة» اضغط **نسخ رابط المجلد**.

## ب) أنشئ الوكيل
4. افتح `m365.cloud.microsoft/chat` من الكمبيوتر بحساب الوزارة.
5. اضغط **New agent** ثم **Skip to configure**.
6. **Name**: `وكيل إنجاز`.
7. **Description**: الصق الوصف من `AGENT-INSTRUCTIONS.md`.
8. **Instructions**: الصق كتلة التعليمات كاملة من `AGENT-INSTRUCTIONS.md`.
9. **Knowledge**: الصق رابط مجلد OneDrive الذي نسخته في الخطوة 3 (أو اختر الملفات من OneDrive). اترك Web search مغلقًا.
10. **Starter prompts**: أضف الأسئلة من `STARTER-PROMPTS.md`.
11. جرّبه في **Try it** بسؤال: «ما خطوات معاملة نشاط جالية؟».
12. اضغط **Create**.

## ج) اربطه بإنجاز
13. بعد الإنشاء: **Share** ثم **Copy chat link** (أو من قائمة الوكيل «...» ← Share). صيغة الرابط الرسمية: `https://m365.cloud.microsoft/chat/?titleId=...` ([المصدر](https://learn.microsoft.com/en-us/microsoft-365/copilot/employee-self-service/agent-handoff)).
14. في إنجاز: **حالة تكامل Copilot** ← خانة **رابط وكيل إنجاز** ← الصق ← **حفظ الرابط** (مدير الإدارة العامة فقط).
15. انتهى. من أي شاشة: لوحة المساعد ← Copilot ← **افتح في وكيل إنجاز**: ينسخ إنجاز السؤال مع السياق المصرّح، ويفتح الوكيل، فتلصق (Ctrl+V أو ⌘V) وترسل.

## د) المشاركة مع الزملاء (اختياري)
16. **Share** ← أضف أسماء الزملاء بدور **Can chat**. المشاركة مع أشخاص محددين متاحة دائمًا حتى لو أوقف المسؤول المشاركة على مستوى المؤسسة؛ ومشاركة المؤسسة كلها مفعّلة افتراضيًا للجميع ما لم يغيّرها المسؤول ([المصدر](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/agent-builder-share-manage-agents)).
17. شارك مجلد `Injaz-Agent-Knowledge` في OneDrive مع الزملاء أنفسهم (عرض فقط)، لأن مشاركة الوكيل لا تمنح الوصول إلى ملفات المعرفة.
18. كل زميل يحتاج ترخيص Microsoft 365 Copilot ليستخدم وكيلًا مبنيًا على ملفات OneDrive/SharePoint ([المصدر](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/agent-builder-share-manage-agents)).

## تحديث المعرفة لاحقًا
- بعد تعديل المهل أو مركز المعرفة: اضغط **تحديث حزمة معرفة الوكيل** مرة أخرى؛ الملفات تُستبدل بالأسماء نفسها فيقرأها الوكيل دون تعديله.

## ما لم يثبت رسميًا (يُختبر من حسابك)
- لا توجد معلمة رسمية موثقة لملء السؤال مسبقًا في رابط الوكيل؛ لذلك ينسخ إنجاز النص للحافظة وتلصقه أنت.
- قبول Agent Builder لرابط **مجلد** OneDrive موثق نصًا («shareable link to a file or folder»)، لكن سلوك التحديث التلقائي للملفات المستبدلة لم يُختبر بحساب الوزارة.
- ظهور زر الرفع (Upload files) قد يختلف حسب المستأجر والترخيص (تقارير في Microsoft Q&A بلا تفسير رسمي).
