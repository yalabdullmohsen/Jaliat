// v795: رسائل الخادم التي يراها المنسق لها ترجمة في كل لغة، بأي صورة كُتب بها التنوين، والمتغيرة تُترجم ببياناتها
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const root = path.join(__dirname, "../.."), html = fs.readFileSync(path.join(root, "portal.html"), "utf8"), dir = path.join(root, "portal-i18n");
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i > 0 && j > i, a); return html.slice(i, j); };
const code = 'const DAYS=["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];' + "const SEP=()=>\", \";" + cut("const TNW=", "const SEP=") + cut("async function langLoad", "function langApply");
const load = async c => { const f = new Function("fetch", "ARN", "RN_WHY", "let LG='ar',DICT={};" + code + "return async c=>{await langLoad(c);LG=c;return Object.assign(_t,{commTx})}")(async () => ({ ok:true, json:async () => JSON.parse(fs.readFileSync(path.join(dir, c + ".json"), "utf8")) }), x => x, "موافقتك سارية حتى {0}. يفتح التجديد في {1}، قبل انتهائها بأسبوعين."); return f(c); };
const MSG = ["أوقف القسم هذا الحساب، تواصل معه للاستفسار", "تعذّرت إضافة هذا الرقم المدني، تواصل مع القسم", "طلب هذا النائب قيد المراجعة لدى القسم", "وصل طلبك إلى القسم، ويُضاف النائب بعد الموافقة", "هذا الدرس ملغى", "حسم القسم جواب هذه الموافقة. راسل القسم لتغييره.", "هذا جواب جالية أخرى في الموافقة نفسها. سجّل جوابك إن كان مختلفًا.", "التسجيل غير موجود", "أعاد القسم تعيين رمزك، اختر رمزًا جديدًا", "وصل طلبك إلى القسم. بعد الموافقة ادخل برقم هاتفك ورمزك السري", "اختر جمعة واحدة على الأقل (حتى 30 جمعة)", "غير متاح",
  // التنوين كما يكتبه الخادم
  "أضف نشاطاً واحداً على الأقل", "الرقم المدني 12 رقماً", "اكتب رقم الهاتف كاملاً", "اكتب الاسم كاملاً بحروف عربية أو لاتينية", "طلبات كثيرة، حاول غداً", "لديك طلب تحديث قيد المراجعة، ألغه أولاً لتقديم طلب جديد"];
for (const f of fs.readdirSync(dir)) { const c = f.slice(0, -5); test("رسائل الخادم مترجمة: " + c, async () => { const t = await load(c);
  for (const m of MSG) assert.notEqual(t(m), m, m);
  const x = t("درس الحمد تصريحه 900-12 ساري حتى 05/03/2027، فلا يحتاج تجديدًا الآن. احذفه من الطلب ثم أرسل الباقي.");
  for (const v of ["الحمد", "900-12", "05/03/2027"]) assert.ok(x.includes(v), x); assert.ok(!/احذفه|\{\d\}/.test(x), x); }); }
test("الأوقات المركبة والجاليات الفعلية تُترجم، والاسم يبقى، والعربية كما هي", async () => { const en = await load("en"), ar = await load("ar");
  assert.equal(en("بعد صلاة الجمعة"), "After Friday prayer"); for (const x of ["بعد صلاة الفجر وبعد العصر", "بعد صلاة الجمعة وبعد صلاة المغرب", "بعد صلاة الفجر والجمعة والعصر والمغرب"]) { assert.ok(!/[\u0600-\u06FF]/.test(en(x)), en(x)); assert.equal(ar(x), x); }
  assert.equal(en("بعد المغرب وتنتهي قبل العشاء"), "بعد المغرب وتنتهي قبل العشاء"); 
  assert.equal(en.commTx("المليبارية - عبد العزيز"), "Malayalam - عبد العزيز"); assert.equal(en.commTx("الهندية، الأوردية"), "Indian, Urdu"); assert.equal(ar.commTx("المليبارية - فلان"), "المليبارية - فلان"); 
  for (const [x, y] of [["كل سبت وجمعة، من 8:00 ص إلى 11:00 ص", "Saturday, Friday, 8:00 AM to 11:00 AM"], ["كل ثلاثاء، من 5:00 م إلى 7:30 م", "Tuesday, 5:00 PM to 7:30 PM"], ["من 8 إلى 10 صباحًا", "8 AM to 10 AM"], ["من 8 الى 11 صباحا", "8 AM to 11 AM"], ["من 10:00 صباحًا إلى 1:00 ظهرًا", "10:00 AM to 1:00 PM"], ["من 7:00 إلى 8:00 م", "7:00 PM to 8:00 PM"], ["من 12:00 إلى 1:00 م", "12:00 PM to 1:00 PM"]]) { assert.equal(en(x), y); assert.equal(ar(x), x); }
  /* عبور الظهر بلا فترة للبداية، وكلمة غير معروفة: يبقى النص كما كُتب ولا يُعرض وقت خاطئ */
  for (const x of ["من 11 إلى 1 ظهرا", "من 10:00 إلى 12:00 ظهرًا", "من 9:00 إلى 12:00 م", "كل يوم، من 8:00 ص إلى 9:00 ص", "من 8 معلم إلى 9 محمد", "من 8 إلى 11 ظهرا", "من 10 صباحا إلى 11 ظهرا", "من 12:30 إلى 11 ظهرا", "من 10 م إلى 12 مساء", "من 10 م إلى 12 م", "من 14:00 م إلى 3:00 م", "من 8:00 م إلى 10:00"]) assert.equal(en(x), x); });
