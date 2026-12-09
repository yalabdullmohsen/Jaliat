# طلب إلى مسؤول Microsoft Entra / Microsoft 365 في الوزارة: تمكين «مساعد إنجاز الذكي — مدعوم من Microsoft 365 Copilot»

> المرجع: قرار المالك 10/12/2026 (2:07 ص) باعتماد Microsoft 365 Copilot خدمةَ الذكاء الاصطناعي المؤسسية لمنصة إنجاز (injazkwt.com)، مع استمرار إيقاف Gemini وOpenAI.
> هذا الطلب لا يتضمن شراء أي اشتراك جديد. لا تستطيع منصة إنجاز منح الموافقة بنفسها؛ الموافقة من صلاحية مسؤول المستأجر فقط.

## 1) التطبيق المطلوب (تسجيل قائم، لا تسجيل جديد)

| البند | القيمة |
|---|---|
| معرّف التطبيق (Application / client ID) | `217623bd-10f8-4c6d-8bcf-98d9c01f6842` |
| معرّف المستأجر (Tenant ID) | `9cf4a75d-773e-479d-8dce-6ba02350810d` |
| نوع العميل | تطبيق صفحة واحدة (SPA) عام، MSAL.js 3 (تدفق Authorization Code + PKCE)، بلا سر عميل |
| عنوان إعادة التوجيه (منصة SPA) | `https://injazkwt.com/auth.html` (ومعه للاختبار عند الحاجة: `https://www.injazkwt.com/auth.html`) |
| الحسابات المدعومة | هذا المستأجر فقط (Single tenant) |
| أذونات التطبيق (Application permissions) | **لا شيء** — كل الأذونات مفوّضة (Delegated) وتعمل بهوية الموظف المسجّل فقط |

التسجيل نفسه مستخدم حاليًا لربط OneDrive (`User.Read`, `Files.Read`, `Files.ReadWrite`).

## 2) أذونات Microsoft Graph المفوّضة المطلوبة وسبب كل منها

تشترط Microsoft أن تُمنح **كلها** لاستدعاء Microsoft 365 Copilot Chat API (`POST /beta/copilot/conversations` و`/chat` و`/chatOverStream`):

| الإذن (Delegated) | السبب | موافقة مسؤول |
|---|---|---|
| `Sites.Read.All` | تأريض Copilot بمحتوى SharePoint الذي يملك الموظف صلاحيته | نعم |
| `Mail.Read` | تأريض Copilot ببريد الموظف نفسه | لا (للمستخدم)، ويُفضّل منحها إداريًا |
| `People.Read.All` | معرفة الأشخاص في المؤسسة عند الإجابة | نعم |
| `OnlineMeetingTranscript.Read.All` | محاضر اجتماعات Teams المتاحة للموظف | نعم |
| `Chat.Read` | محادثات Teams للموظف | لا (للمستخدم)، ويُفضّل منحها إداريًا |
| `ChannelMessage.Read.All` | رسائل قنوات Teams المتاحة للموظف | نعم |
| `ExternalItem.Read.All` | محتوى Copilot connectors (إن وُجدت) | نعم |

ملاحظات:
- النتائج دائمًا مقيّدة بصلاحيات الموظف في Microsoft 365 (security trimming). لا يحصل التطبيق على أي صلاحية أوسع من صلاحية الموظف، ولا يوجد حساب مشترك.
- لا يُطلب `Files.Read.All` إلا إذا قررت الوزارة لاحقًا تفعيل Copilot Retrieval API (اختياري، غير مستخدم حاليًا).
- لا يُطلب أي إذن من Work IQ (`api://workiq.svc.cloud.microsoft`) لأن Work IQ يُحتسب بـ Copilot Credits مدفوعة الاستخدام.

## 3) الترخيص المطلوب

- **ترخيص Microsoft 365 Copilot (الإضافة) لكل موظف** يستخدم المساعد. وثيقة Microsoft: «The Chat API is available at no extra cost to users with a Microsoft 365 Copilot add-on license. Support for users without a Microsoft 365 Copilot add-on license isn't currently available.»
- اشتراك Microsoft 365 E3/E5 أو ما يعادله أساسًا للترخيص.
- الموظف بلا ترخيص Copilot: تظهر له في «حالة تكامل Copilot» رسالة «لا ترخيص» ويعمل له المساعد المحلي فقط. **لا شراء ضمن هذا الطلب.**
- واجهة Chat API في مرحلة **معاينة (Preview)** على المسار `/beta` («Use of these APIs in production applications isn't supported»). يُرجى من الوزارة إقرار استعمالها ضمن شروط Microsoft 365 Copilot APIs Terms of Use (preview)، أو إبقاء المفتاح مغلقًا حتى إتاحتها عامة.

## 4) خطوات الموافقة الإدارية (مسؤول Entra: Cloud Application Administrator أو Privileged Role Administrator أو Global Administrator)

1. افتح https://entra.microsoft.com ← Identity ← Applications ← App registrations ← All applications ← ابحث عن المعرّف `217623bd-10f8-4c6d-8bcf-98d9c01f6842`.
2. Authentication: تأكد أن منصة **Single-page application** تحتوي `https://injazkwt.com/auth.html`.
3. API permissions ← Add a permission ← Microsoft Graph ← Delegated permissions ← أضف الأذونات السبعة في الجدول أعلاه.
4. اضغط **Grant admin consent for <الوزارة>** وتأكد أن الحالة «Granted».
   - بديل: رابط الموافقة الإدارية (يولّده النظام في «حالة تكامل Copilot» ← «نسخ رابط موافقة المسؤول»):
     `https://login.microsoftonline.com/9cf4a75d-773e-479d-8dce-6ba02350810d/v2.0/adminconsent?client_id=217623bd-10f8-4c6d-8bcf-98d9c01f6842&scope=https://graph.microsoft.com/Sites.Read.All https://graph.microsoft.com/Mail.Read https://graph.microsoft.com/People.Read.All https://graph.microsoft.com/OnlineMeetingTranscript.Read.All https://graph.microsoft.com/Chat.Read https://graph.microsoft.com/ChannelMessage.Read.All https://graph.microsoft.com/ExternalItem.Read.All&redirect_uri=https://injazkwt.com/auth.html`
5. (اختياري ومستحسن) Enterprise applications ← التطبيق ← Properties ← **Assignment required = Yes** ثم أسند الموظفين المعنيين فقط (أو مجموعة أمنية لموظفي إنجاز).
6. (اختياري) Conditional Access: اشتراط MFA/جهاز متوافق لهذا التطبيق.
7. Microsoft 365 admin center ← Billing ← Licenses: تأكد من إسناد ترخيص Microsoft 365 Copilot للموظفين المعنيين.

## 5) ما يبقى على المالك بعد موافقة المسؤول

1. تسجيل الدخول بحساب الوزارة من «مساعد إنجاز الذكي» ← «تسجيل الدخول بحساب الوزارة».
2. «حالة تكامل Copilot» ← «فحص الآن»: يجب أن تظهر المصادقة متصلة، والترخيص «مؤكد»، والأذونات السبعة ✓.
3. بعد التحقق من الترخيص والأذونات ونطاق اعتماد الوزارة وتصنيف البيانات: يفعّل **مدير الإدارة العامة** (دور admin وقسم «all») مفتاح «إرسال البيانات المصرّحة» (`copilot_data_enabled`). التغيير يُسجّل في `sensitive_audit` (المنفّذ ودوره والوقت).

## 6) الضوابط المطبّقة في إنجاز (add254)

- **الطبقة الوسيطة `copilotContext`**: لا تُرسل نسخة من قاعدة البيانات؛ تختار المصادر المرتبطة بالسؤال فقط (السجل المفتوح، الخط الزمني، tx_list، obligations_list، radar_items، exec_dashboard للمدير، الأنشطة المحمّلة للموظف) وكلها دوال قراءة security invoker تحت RLS بصلاحيات الموظف. حد 6000 حرف.
- **التصنيف**: الرقم المدني والآيبان (maskPII)، والهاتف والبريد، والمبالغ المالية، وكل حقل مصنّف بالاسم أو التسمية — تُحجب أو تُسقط، في السؤال وفي البيانات وفي الأسئلة السابقة (كل سؤال يُقنَّع قبل إرساله، وسجل المحادثة لدى Microsoft لا يحوي إلا ما أُرسل مقنّعًا). يُنبَّه الموظف عند الحجب.
- **المفتاح مغلق (الافتراضي)**: يُرسل السؤال المقنّع وسياق وصفي (اسم الشاشة، نوع السجل، أسماء الحقول غير المصنّفة) بلا قيم ولا مرفقات.
- **المرفقات**: روابط OneDrive/SharePoint فقط وبعد التفعيل فقط؛ يقرؤها Copilot داخل Microsoft 365 بصلاحية الموظف.
- **حقن التعليمات**: البيانات محاطة بعلامات `⟦بيانات-إنجاز … ⟧ … ⟦/بيانات-إنجاز⟧` مع تعليمات صريحة بأنها ليست أوامر، وتُحذف العلامات المزيفة وتُستبدل الأسطر التي تشبه أوامر للنموذج.
- **البحث على الويب (Bing) مغلق دائمًا** (`isWebEnabled:false`)، لأن استعلامات الويب خارج حماية بيانات المؤسسة (Microsoft متحكم مستقل فيها).
- **لا إجراءات**: لا إرسال مراسلات ولا اعتماد ولا تعديل صلاحيات؛ الرد نص ومسودات للنسخ (وواجهة Chat API نفسها لا تنفّذ إجراءات).
- **سجل استخدام** محلي مختصر بلا محتوى (الوقت، الشاشة، المصادر، عدد الأحرف، النمط، النجاح).
- **حماية بيانات المؤسسة (EDP)**: وفق Microsoft، Copilot للمؤسسات خاضع لملحق حماية البيانات (DPA) وشروط المنتجات، وMicrosoft معالج بيانات، ولا تُستخدم الأسئلة والردود والبيانات المسترجعة عبر Graph لتدريب النماذج الأساسية.

## 7) المخاطر

| الخطر | الضابط |
|---|---|
| الواجهة في المعاينة وقد تتغير | المساعد المحلي يعمل دائمًا؛ رسائل سبب واضحة؛ المفتاح يُغلق بضغطة |
| تسريب بيانات مصنّفة | التصنيف والإقناع قبل الإرسال + المفتاح المغلق افتراضيًا + حد الحجم |
| تعليمات خبيثة داخل مستند | علامات الحدود وتحييد الأسطر |
| أذونات قراءة واسعة الاسم (`*.Read.All`) | مفوّضة فقط ومقيّدة بصلاحية الموظف؛ Assignment required ومجموعة أمنية |
| عدم دعم المتصفح (CORS) لواجهة Copilot | لم يُتحقق منه هنا (لا اتصال حقيقي ببيئة الاختبار)؛ عند التعذّر يظهر سبب «تعذّر الاتصال» ويعمل البديل اليدوي (نسخ السياق المصرّح وفتح Copilot) والمساعد المحلي |

## 8) المصادر الرسمية

- Copilot APIs overview: https://learn.microsoft.com/microsoft-365-copilot/extensibility/copilot-apis-overview
- Chat API overview (Preview): https://learn.microsoft.com/microsoft-365/copilot/extensibility/api/ai-services/chat/overview
- chat (Graph beta) والأذونات: https://learn.microsoft.com/microsoft-365/copilot/extensibility/api/ai-services/chat/copilotconversation-chat
- chatOverStream: https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/api/ai-services/chat/copilotconversation-chatoverstream
- Work IQ (مدفوع بـ Copilot Credits): https://learn.microsoft.com/microsoft-365/copilot/extensibility/work-iq-api-overview
- Retrieval API: https://learn.microsoft.com/en-us/microsoft-365-copilot/extensibility/api-reference/retrieval-api-overview
- Copilot Studio billing: https://learn.microsoft.com/en-us/microsoft-copilot-studio/billing-licensing
- Enterprise data protection: https://learn.microsoft.com/en-us/copilot/microsoft-365/enterprise-data-protection
