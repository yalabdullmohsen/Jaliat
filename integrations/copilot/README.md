# ربط «مساعد إنجاز» بـ Microsoft 365 Copilot

## أولًا: كتاب الطلب إلى إدارة نظم المعلومات

الموضوع: طلب اعتماد وكيل Copilot داخلي لقسم الجاليات

تحية طيبة وبعد،

يستخدم قسم الجاليات نظام «إنجاز» لمتابعة أنشطة الجاليات وتصاريحها وكتب وثيقة. نرغب في الاستفادة من اشتراك Microsoft 365 Copilot المتاح على حسابات الوزارة بإضافة وكيل داخلي باسم «مساعد إنجاز» يجيب عن أسئلة الموظفين من بيانات النظام مباشرة.

ضوابط الوكيل:
1. للقراءة فقط، ولا ينفذ أي اعتماد أو رفض أو إلغاء أو إجراء مالي.
2. يدخل الموظف بحساب الوزارة نفسه (Microsoft Entra)، ولا يرى إلا ما تسمح به صلاحيته في إنجاز.
3. لا يعمل إلا لحسابات مستأجر الوزارة، ولكل موظف ربط صريح بحسابه في إنجاز.
4. تُحجب أرقام الهواتف والهويات والحسابات البنكية والبريد قبل وصول أي بيانات إلى Copilot.
5. كل استعلام يُسجَّل في سجل تدقيق النظام، ويمكن إيقاف الربط فورًا من جهتنا.
6. لا يترتب عليه أي اشتراك أو تكلفة إضافية.

نرجو التكرم بالموافقة على تنفيذ الخطوات الفنية المرفقة، والاطلاع على حزمة الوكيل المرفقة.

وتفضلوا بقبول فائق الاحترام والتقدير.

---

## ثانيًا: الخطوات الفنية (لمسؤول المستأجر)

1. **تسجيل تطبيق API في Entra:** App registrations ثم New، باسم `Injaz Copilot API`.
   - Expose an API: عرّف `Application ID URI` = `api://<APP_ID>`، وأضف النطاق `access_as_user`.
   - Single tenant فقط، وفي Manifest اجعل `accessTokenAcceptedVersion` = 2 (الواجهة تقبل رموز الإصدار 2 فقط).
2. **تسجيل SSO في Teams Developer Portal:** Tools ثم Microsoft Entra SSO client ID registration.
   - Base URL: `https://nybuospfwbbtejvjivhd.supabase.co/functions/v1/copilot-api`
   - Restrict usage by org: My organization only.
   - انسخ «registration ID» الناتج، ثم أضف «Application ID URI» الذي يولّده البوابة إلى تطبيق Entra في الخطوة 1 حسب تعليمات Microsoft.
3. **تعبئة الحزمة** (المجلد `appPackage`):
   - `ai-plugin.json`: استبدل `{SSO_REGISTRATION_ID}`.
   - `openapi.json`: استبدل `{TENANT_ID}` و`{API_APP_ID}`.
   - `manifest.json`: ضع GUID جديدًا مكان `{TEAMS_APP_ID}`.
   - اضغط محتويات المجلد في ملف zip.
4. **النشر:** Microsoft 365 admin center ثم Agents ثم Upload custom agent، وأتحه لموظفي قسم الجاليات فقط.
5. **أرسلوا لقسم الجاليات:** Tenant ID، والـ audience (`api://<APP_ID>`)، وقائمة حسابات الموظفين (UPN). يفعّل القسم الربط من جهته.

## ثالثًا: التفعيل من جهة إنجاز (بعد الموافقة)

```sql
update settings set value = value || '{"enabled":true,"tenant":"<TENANT_ID>","audience":"api://<APP_ID>"}' where key = 'copilot_api';
insert into copilot_identity(upn, user_id) values ('<user>@awqaf.gov.kw', '<profile id>');
```

الإيقاف الفوري: `update settings set value = value || '{"enabled":false}' where key = 'copilot_api';`

## الأدوات المتاحة للوكيل

إحصاءات الشهر، التصاريح المتأخرة، الأنشطة التي تحتاج تجديدًا، التعارضات، التوزيع حسب الجالية، ترتيب الخطباء، البيانات الناقصة، ما ينتظر رئيس القسم، وكتب وثيقة (المتأخرة، بلا رد، اليوم، القريبة الانتهاء، تحتاج استكمالًا).
