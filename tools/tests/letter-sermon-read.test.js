// قراءة جدول الكتاب المدموج (WT) وقراءة الخطبة (SK): نصوص مصطنعة لا بيانات حقيقية
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const load = (f, n) => new Function("module", fs.readFileSync(path.join(__dirname, "../../src/modules", f), "utf8") + ";return " + n)({});
const WT = load("add447.js", "WT"), SK = load("add448.js", "SK");
const S = "خطبة الجمعة\nحفظ الأمانة\nالخطبة الأولى\nالحمد لله رب العالمين. أما بعد: فاتقوا الله عباد الله.\nإن الأمانة من أعظم الأخلاق التي أمر الله بحفظها، قال تعالى: ﴿إن الله يأمركم أن تؤدوا الأمانات إلى أهلها﴾ [النساء: 58].\nومن الأمانة حفظ أموال الناس وأداء الودائع إلى أصحابها في وقتها. ومن الأمانة إتقان العمل وعدم إضاعة وقت الدوام.\nوقال النبي صلى الله عليه وسلم: «آية المنافق ثلاث: إذا حدث كذب، وإذا وعد أخلف، وإذا اؤتمن خان» متفق عليه.\nالخطبة الثانية\nالحمد لله. إن تضييع الأمانة سبب لضياع الحقوق وفساد المجتمع.";
test("الخطبة: العنوان والمحاور والآية والحديث", () => { const r = SK.read(S); assert.equal(r.title, "حفظ الأمانة"); assert.equal(r.ayat.length, 1); assert.equal(r.hadith.length, 1); assert.ok(JSON.stringify(r.terms).includes("الأمانة")); assert.ok(r.points.length >= 3); });
test("الخطبة: الأقواس المعكوسة من PDF تعود، والسليمة لا تُمس", () => { assert.equal(SK.pairs("قال »نص« ]النساء: 58["), "قال «نص» [النساء: 58]"); assert.equal(SK.pairs("قال «نص» (1)"), "قال «نص» (1)"); });
test("الخطبة: نص فارغ أو غير خطبة لا يكسر القراءة", () => { for (const x of ["", "مرحبا", null]) assert.doesNotThrow(() => SK.read(x)); });
test("الكتاب: نص بلا جدول يُعرض فقرات ولا يُخترع له جدول", () => { assert.ok(!WT.parse("السلام عليكم ورحمة الله وبركاته، نفيدكم بالموافقة على الطلب. وتفضلوا بقبول التحية", [], [])); assert.ok(WT.loose("نص عادي").includes("نص عادي")); });
