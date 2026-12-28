// v679: التصريح لا يصدر باسم رأس جدول، وجدول وثيقة ملتصق الكلمات يُقرأ صفوفًا. أسماء اصطناعية.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "../../", f), "utf8"), s73 = R("src/modules/add73.js"), s447 = R("src/modules/add447.js"), s63 = R("src/modules/add63.js");
const HDR = new Function(/const HDR_GLUE = .*;/.exec(s73)[0] + "return HDR_GLUE")(), WT = new Function(s447.slice(s447.indexOf("/*WT>*/"), s447.indexOf('if (typeof module')) + ";return WT")();
const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"], body = "وفقاً للجدول الآتي:ماسم الشيخالبرنامجالمسجدالمنطقةالمحافظةاليومالوقت1ناصر عبد الكريمدرس دينيالمثال الأولالسالميةحوليالجمعةبعد صلاة المغرب2بدر علي الاختباردرس دينيالمثال الثانيالسالميةحوليالجمعةبعد صلاة العشاءوتفضلوا بقبول فائق الاحترام";
const make = P => new Function("wtRead", "DAYS", "wqComm", "wqParent", "HDR_GLUE", "sane", "pMosId", s63.slice(s63.indexOf("const wqRowActs"), s63.indexOf("function pFillLetter")) + ";return { wqRowActs, wqLectMos }")(w => WT.parse(w?.body, [], []), DAYS, () => "", () => null, HDR, v => !!v && !HDR.test(v), () => "");
test("رأس الجدول الملتصق مرفوض، والأسماء العادية مقبولة", () => {
  for (const x of ["البرنامجالمسجدالمنطقةالمحافظةاليومالوقت1", "مسجدالمنطقةالمحافظةاليومالوقت1ناصر عبد", "المسجد المنطقة اليوم التوقيت"]) assert.ok(HDR.test(x), x);
  for (const x of ["ناصر عبد الكريم", "مسجد المثال الأول، السالمية، محافظة حولي", "مسجد المنطقة الصناعية، الشويخ"]) assert.ok(!HDR.test(x), x);
});
test("جدول بدرسين: صفوف صحيحة، ولا يُخمَّن أيهما", () => { const F = make(); const A = F.wqRowActs({ body }); assert.deepEqual(A.map(a => [a.lect, a.mosRaw, a.days, a.time]), [["ناصر عبد الكريم", "المثال الأول، السالمية", [5], "بعد صلاة المغرب"], ["بدر علي الاختبار", "المثال الثاني، السالمية", [5], "بعد صلاة العشاء"]]); assert.deepEqual(F.wqLectMos({ body }), { lect:"", mos:"" }); });
test("نص بلا جدول يُقرأ بعبارته", () => { assert.deepEqual(make().wqLectMos({ body:"بتقديم درس الشيخ / ناصر عبد الكريم، في مسجد المثال الأول، يوم الجمعة" }), { lect:"ناصر عبد الكريم", mos:"مسجد المثال الأول" }); });
test("عنوان الدرس الملتصق باسم المسجد: الاسم من السجل، وإلا لا يُقرأ الجدول (JL-20270101-005)", () => {
  const WT = require("../../src/modules/add447.js"), B = "علماً بأن:ماسم الشيخالبرنامجالمسجدالمنطقةالمحافظةاليومالوقت1محاضر تجريبي عمردرس ديني: تعليم القرآن - جزء عمبلقيس التجريبيجليب الشيوخالفروانيةالجمعةبعد صلاة الفجر وتفضلوا بقبول";
  const r = WT.parse(B, ["جليب الشيوخ"], ["بلقيس التجريبي"]); assert.equal(r.rows[0].mosque, "بلقيس التجريبي"); assert.equal(r.rows[0].title, "تعليم القرآن - جزء عم"); assert.equal(r.rows[0].area, "جليب الشيوخ");
  assert.equal(WT.parse(B, ["جليب الشيوخ"], []), null);
});
