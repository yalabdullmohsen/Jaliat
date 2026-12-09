// v240: طبقة الجداول والنماذج المشتركة (TX240 في src/modules/add240.js). التشغيل: node --test tools/tests/
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const X = require("../../src/modules/add240.js");

const order = (arr, dir = "asc") => arr.map((t, i) => [X.sortKey(t), i, t]).sort((a, b) => X.cmpKeys(a[0], b[0], dir) || a[1] - b[1]).map(x => x[2]);

test("الترتيب: الأرقام رقميًا (لاتينية وعربية) لا نصيًا", () => {
  assert.deepEqual(order(["10", "9", "١٠٠", "2"]), ["2", "9", "10", "١٠٠"]);
  assert.deepEqual(order(["1,200", "950"]), ["950", "1,200"]);
  assert.deepEqual(order(["36 يوم", "126 يوم", "5 يوم"]), ["5 يوم", "36 يوم", "126 يوم"]);
});

test("الترتيب: النصوص العربية بترقيم طبيعي، والفارغ في الآخر بالاتجاهين", () => {
  assert.deepEqual(order(["وثيقة 10", "وثيقة 2", "—", "", "وثيقة 1"]), ["وثيقة 1", "وثيقة 2", "وثيقة 10", "—", ""]);
  assert.deepEqual(order(["ب", "", "أ"], "desc"), ["ب", "أ", ""]);
});

test("الترتيب ثابت: المتساوي يبقى بترتيبه الأصلي", () => {
  assert.deepEqual(order(["أ", "ب", "أ "], "asc"), ["أ", "أ ", "ب"]);
});

test("تفضيلات الجدول من التخزين تُنظّف من أي قيم تالفة", () => {
  assert.deepEqual(X.cleanPref(null), { h:[], d:0 });
  assert.deepEqual(X.cleanPref({ h:[3, 3, "2", -1, 99, 1.5, 1], d:1 }), { h:[1, 3], d:1 });
  assert.deepEqual(X.cleanPref({ h:"1,2", d:"1" }), { h:[], d:0 });
});

test("رسائل التحقق عربية لكل حالة، وstepMismatch وحده لا يمنع الحفظ", () => {
  const V = o => ({ valid:false, ...o });
  assert.equal(X.msgFor(V({ valueMissing:true }), { type:"text" }), "هذا الحقل مطلوب");
  assert.equal(X.msgFor(V({ valueMissing:true }), { tagName:"SELECT" }), "اختر قيمة من القائمة");
  assert.match(X.msgFor(V({ typeMismatch:true }), { type:"email" }), /بريدًا إلكترونيًا/);
  assert.match(X.msgFor(V({ tooShort:true }), { minLength:5, value:"ab" }), /5 أحرف على الأقل/);
  assert.match(X.msgFor(V({ rangeUnderflow:true }), { min:"1" }), /ألا تقل عن 1/);
  assert.match(X.msgFor(V({ patternMismatch:true }), { title:"8 أرقام" }), /8 أرقام/);
  assert.equal(X.msgFor(V({ stepMismatch:true }), { type:"number" }), "");
  assert.equal(X.msgFor({ valid:true }, {}), "");
});

test("المسودة: تُعرض فقط إن كانت حديثة ومختلفة عن القيم الحالية", () => {
  const now = Date.parse("2026-12-10T10:00:00Z");
  const d = { at: now - 6e4, v: { "l-no":"90999", "l-subj":"س" } };
  assert.equal(X.draftUsable(d, { "l-no":"", "l-subj":"" }, now), true);
  assert.equal(X.draftUsable(d, { "l-no":"90999", "l-subj":"س" }, now), false, "مطابقة للحالي");
  assert.equal(X.draftUsable({ ...d, at: now - X.DRAFT_TTL - 1 }, { "l-no":"" }, now), false, "منتهية");
  assert.equal(X.draftUsable({ at: now, v: "x" }, {}, now), false, "تالفة");
});

test("البصمة ثابتة وقصيرة", () => {
  assert.equal(X.hash("docs|رقم الوثيقة|الموضوع"), X.hash("docs|رقم الوثيقة|الموضوع"));
  assert.notEqual(X.hash("a"), X.hash("b"));
  assert.ok(X.hash("x".repeat(500)).length <= 7);
});

test("حراسة الوحدة: لا <style> حرفي في JS، ولا ألوان خارج متغيرات الهوية في CSS إلا الأبيض", () => {
  const js = fs.readFileSync(path.join(__dirname, "../../src/modules/add240.js"), "utf8");
  const css = fs.readFileSync(path.join(__dirname, "../../src/modules/add240.css"), "utf8");
  assert.doesNotMatch(js, /<style/i);
  const hex = (css.match(/#[0-9a-fA-F]{3,8}\b/g) || []).filter(h => !/^#fff(fff)?$/i.test(h));
  assert.deepEqual(hex, []);
  assert.match(css, /max-width:700px/, "بطاقات الجوال");
  assert.match(css, /@media print/, "الطباعة لا تتأثر بالتمرير الداخلي");
});
