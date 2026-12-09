// v241: صياغة الأعداد مع المعدود — دالة مركزية arCount (src/modules/add241.js) وقاعدة ثابتة تمنع عودة `${n} يوم`
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const src = rd("src/modules/add241.js");
const pure = src.slice(src.indexOf("/* AR-COUNT-START */"), src.indexOf("/* AR-COUNT-END */"));
const C = {}; vm.createContext(C); vm.runInContext(pure + "\nthis.arCount = arCount; this.arAgree = arAgree; this.arNouns = arNouns;", C);
const { arCount, arAgree } = C;

test("قواعد العدد: صفر، مفرد، مثنى، 3–10، 11–99، المئات", () => {
  const T = { 0:"0 أيام", 1:"يوم واحد", 2:"يومان", 3:"3 أيام", 9:"9 أيام", 10:"10 أيام", 11:"11 يومًا", 13:"13 يومًا", 99:"99 يومًا",
    100:"100 يوم", 101:"101 يوم", 102:"102 يوم", 103:"103 أيام", 110:"110 أيام", 111:"111 يومًا", 1000:"1000 يوم", 1013:"1013 يومًا" };
  for (const [n, want] of Object.entries(T)) assert.equal(arCount(+n, "يوم"), want, n);
  assert.equal(arCount(2, "يوم", { acc:1 }), "يومين");
  assert.equal(arCount(2.5, "ساعة"), "2.5 ساعة", "الكسور بالمفرد");
});

test("المؤنث وجموع التكسير والعاقل", () => {
  assert.equal(arCount(1, "مهمة"), "مهمة واحدة");
  assert.equal(arCount(2, "مهمة"), "مهمتان");
  assert.equal(arCount(2, "مهمة", { acc:1 }), "مهمتين");
  assert.equal(arCount(5, "نشاط"), "5 أنشطة");
  assert.equal(arCount(10, "بند"), "10 بنود");
  assert.equal(arCount(12, "حالة"), "12 حالة");
  assert.equal(arCount(4, "خطيب"), "4 خطباء");
  assert.equal(arCount(3, "منسق"), "3 منسقين");
  assert.equal(arCount(20, "مسجد"), "20 مسجدًا");
});

test("كل معدودات القاموس معرّفة وتصيغ كل الفئات", () => {
  const keys = "يوم ساعة دقيقة أسبوع شهر بند نشاط طلب مهمة تصريح كتاب حجز معاملة سجل خطيب منسق جالية مسجد حالة تنبيه مرفق نتيجة شاشة صف".split(" ");
  for (const k of keys) {
    assert.ok(C.arNouns()[k], k);
    for (const n of [0, 1, 2, 3, 11, 100]) { const s = arCount(n, k); assert.ok(s && !/undefined|null/.test(s), `${k}:${n} → ${s}`); }
    assert.match(arCount(1, k), / واحدة?$/);
  }
});

test("الصفة والمضاف إليه والصفر والأرقام كما هي", () => {
  assert.equal(arCount(3, "طلب", { adj:"مفتوح" }), "3 طلبات مفتوحة");
  assert.equal(arCount(11, "طلب", { adj:"مفتوح" }), "11 طلبًا مفتوحًا");
  assert.equal(arCount(2, "مهمة", { adj:"جديد" }), "مهمتان جديدتان");
  assert.equal(arCount(1, "نشاط", { adj:"جارٍ" }), "نشاط جارٍ");
  assert.equal(arCount(7, "نشاط", { adj:"جارٍ" }), "7 أنشطة جارية");
  assert.equal(arCount(14, "نشاط", { adj:"آخر" }), "14 نشاطًا آخر");
  assert.equal(arCount(5, "حجز", { tail:"قاعة", adj:"مبدئي" }), "5 حجوزات قاعة مبدئية");
  assert.equal(arCount(12, "حجز", { tail:"قاعة" }), "12 حجز قاعة");
  assert.equal(arCount(2, "طلب", { tail:"حساب" }), "طلبا حساب");
  assert.equal(arCount(0, "طلب", { zero:"لا" }), "لا طلبات");
  assert.equal(arCount(0, "طلب", { zero:"لا شيء" }), "لا شيء");
  assert.equal(arCount("1,250", "سجل"), "1,250 سجلًا");
  assert.equal(arCount("٥", "يوم"), "٥ أيام");
  assert.equal(arCount(4, "يوم", { num:v => `<b>${v}</b>` }), "<b>4</b> أيام");
  assert.equal(arCount(3, { one:"زيارة واحدة", two:"زيارتان", twoAcc:"زيارتين", few:"زيارات", many:"زيارة" }), "3 زيارات");
  assert.equal(arCount(2, { one:"زيارة واحدة", two:"زيارتان", twoAcc:"زيارتين", few:"زيارات", many:"زيارة" }, { acc:1 }), "زيارتين");
  assert.equal(arAgree(1, "ينتظرك", "ينتظرانك", "تنتظرك"), "ينتظرك");
  assert.equal(arAgree(2, "ينتظرك", "ينتظرانك", "تنتظرك"), "ينتظرانك");
  assert.equal(arAgree(10, "ينتظرك", "ينتظرانك", "تنتظرك"), "تنتظرك");
});

test("arCount دالة مرفوعة (function declaration) لتعمل في كل الوحدات", () => {
  assert.match(src, /^function arCount\(/m);
  assert.match(src, /^function arNouns\(/m);
  assert.doesNotMatch(src, /<style/i);
});

/* ---------- القاعدة الثابتة: لا `${…} يوم` ولا `${…} أيام` (ولا بقية معدودات القاموس) بلا arCount ----------
   مؤجَّل صراحةً (مسارات أخرى تعمل عليها الآن، تُعالج عند دمجها ثم تُحذف من هذه القائمة): */
const DEFERRED = ["add231.js", "add234.js", "add238.js"]; /* v247: البقية عولجت؛ الفحص الموسّع في lang.test.js */
/* مواضع ليست عدًّا: أزرار بأيقونة («+ نشاط»)، وتاريخ يليه اسم اليوم («… يوم الأحد») */
const NOT_COUNT = [/^(icon|ei)\(/, /^fmt\(date\)$/];
const NOUNS = "يوم|يومان|يومين|أيام|يومًا|يوماً|ساعة|ساعتان|ساعتين|ساعات|دقيقة|دقيقتان|دقيقتين|دقائق|أسبوع|أسبوعين|أسابيع|أسبوعًا|شهر|شهرين|أشهر|شهرًا|بند|بنود|بندًا|نشاط|أنشطة|نشاطًا|نشاطاً|طلب|طلبات|طلبًا|مهمة|مهام|تصريح|تصاريح|تصريحًا|كتاب|كتب|كتابًا|حجز|حجوزات|حجزًا|معاملة|معاملات|سجل|سجلات|سجلًا|خطيب|خطباء|خطيبًا|منسق|منسقين|منسقًا|جالية|جاليات|مسجد|مساجد|مسجدًا|مسجداً|حالة|حالات|تنبيه|تنبيهات|مرفق|مرفقات|نتيجة|نتائج|شاشة|شاشات|صف|صفوف";
const TPL = new RegExp("\\$\\{((?:[^{}]|\\{[^{}]*\\})+)\\}(?:</b>|</strong>|</span>)?\\s+(" + NOUNS + ")(?![\\u0621-\\u065F\\u0670-\\u06D3])", "g");
const CAT = /\+\s*" (يوم|أيام|يومًا|يوماً)["\s]/g;
function offenders(){
  const dir = path.join(ROOT, "src/modules");
  const files = fs.readdirSync(dir).filter(f => /^add\d+\.js$/.test(f) && !DEFERRED.includes(f)).map(f => ["src/modules/" + f, rd("src/modules", f)]);
  files.push(["src/base/index.html", rd("src/base/index.html")]);
  const bad = [];
  for (const [f, s] of files) s.split("\n").forEach((L, i) => {
    for (const m of L.matchAll(TPL)) { const e = m[1].trim(); if (!NOT_COUNT.some(r => r.test(e))) bad.push(`${f}:${i + 1}: \${${e.slice(0, 40)}} ${m[2]}`); }
    for (const m of L.matchAll(CAT)) bad.push(`${f}:${i + 1}: + " ${m[1]}"`);
  });
  return bad;
}
test("فحص ثابت: كل عدّ للمعدودات في الواجهة يمر عبر arCount", () => {
  const bad = offenders();
  assert.deepEqual(bad, [], "استعمل arCount(n, \"يوم\") بدل القالب:\n" + bad.join("\n"));
});
test("الفحص الثابت يلتقط النمط الممنوع فعلًا", () => {
  const s = "x = `متأخر ${n} يوم` + `${L.length} أيام` + `${a.b(c)} بند ينتظرك`;";
  assert.equal([...s.matchAll(TPL)].length, 3);
  assert.equal([..."`${arCount(n, \"يوم\")}`".matchAll(TPL)].length, 0);
});
