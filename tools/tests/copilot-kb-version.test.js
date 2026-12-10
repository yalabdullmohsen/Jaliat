// v265: إصدار حزمة المعرفة (البصمة، الإصدار، كشف المتغير)، وإزالة المكرر، وتصنيف الرد المستورد. بيانات اصطناعية فقط.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const a265 = fs.readFileSync(path.join(ROOT, "src/modules/add265.js"), "utf8");
const a263 = fs.readFileSync(path.join(ROOT, "src/modules/add263.js"), "utf8");
const V = new Function(a265.slice(a265.indexOf("/*AGK-VER-PURE*/"), a265.indexOf("/*AGK-VER-PURE-END*/")) + "; return { agkHash, agkDedupe, agkDiff, agkManText };")();
const P = new Function(a263.slice(a263.indexOf("/*AGP-PURE*/"), a263.indexOf("/*AGP-PURE-END*/")) + "; return { agpGuessKind, agpCited, AGP_RULES };")();
const F = (a, b) => [{ name:"00-اقرأني.txt", text:"x" }, { name:"02-قواعد.txt", text:"تاريخ التوليد: " + a + "\nمهلة 3 أيام" }, { name:"03-خطوات.txt", text:b }];

test("البصمة تتجاهل تاريخ التوليد", () => assert.equal(V.agkHash("تاريخ التوليد: 2026-12-10\nس"), V.agkHash("تاريخ التوليد: 2027-01-01\nس")));
test("الإصدار يزيد فقط عند تغيّر المحتوى ويحدد الملفات المتغيرة", () => {
  const d1 = V.agkDiff(F("a", "خ1"), null, "2026-12-10"); assert.equal(d1.man.ver, 1); assert.deepEqual(d1.added.sort(), ["02-قواعد.txt", "03-خطوات.txt"]);
  const d2 = V.agkDiff(F("b", "خ1"), d1.man, "2026-12-11"); assert.equal(d2.dirty, false); assert.equal(d2.man.ver, 1); assert.equal(d2.man.files["03-خطوات.txt"].at, "2026-12-10");
  const d3 = V.agkDiff(F("c", "خ2"), d1.man, "2026-12-12"); assert.deepEqual(d3.changed, ["03-خطوات.txt"]); assert.equal(d3.man.ver, 2); assert.equal(d3.man.files["02-قواعد.txt"].at, "2026-12-10");
  const d4 = V.agkDiff(F("c", "خ2").slice(0, 2), d3.man, "2026-12-13"); assert.deepEqual(d4.removed, ["03-خطوات.txt"]);
  assert.match(V.agkManText(d3.man), /الإصدار 2/);
});
test("إزالة المكرر من مركز المعرفة", () => {
  const r = V.agkDedupe("رأس\n## تعميم: أ (رقم 1)\nمتن\n## تعميم: أ (رقم 2)\nمتن\n## قرار: ب\nمتن آخر");
  assert.equal(r.removed, 1); assert.equal((r.text.match(/^## /gm) || []).length, 2);
});
test("تصنيف الرد والاستشهاد", () => {
  assert.equal(P.agpGuessKind("الموضوع: طلب\nتحية طيبة"), "مسودة مراسلة");
  assert.equal(P.agpGuessKind("المهلة خلال 3 أيام ويُصعَّد بعد 5"), "تحليل مهل");
  assert.equal(P.agpGuessKind("يوجد تعارض في المسجد"), "نواقص وتعارضات");
  assert.match(P.agpCited("المصدر: ‎02-قواعد-المهل-الاسترشادية، و03-خطوات-الإجراءات."), /02-قواعد-المهل-الاسترشادية.*03-خطوات-الإجراءات/);
  assert.equal(P.agpCited("بلا مصدر"), "");
});
test("التعليمات تميّز الرسمي من الاسترشادي وتغطي المهام", () => {
  for (const w of ["رسمي معتمد", "استرشادي", "توصية:", "صياغة مراسلة رسمية", "مسودة تقرير", "النواقص والتعارضات", "الخطوة التالية", "تحليل المهل"]) assert.ok(P.AGP_RULES.includes(w), w);
  assert.ok(P.AGP_RULES.length < 8000);
});
