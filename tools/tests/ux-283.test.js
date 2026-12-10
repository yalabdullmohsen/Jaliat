// v283: قوائم التنبيهات: مجموعات بالأولوية، تجميع المتشابه، بطاقات أقصر (عرض فقط)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const rd = (...p) => fs.readFileSync(path.join(__dirname, "../..", ...p), "utf8");
const js = rd("src/modules/add283.js"), css = rd("src/modules/add283.css");
const P = new Function(js.slice(js.indexOf("/*AL-PURE*/"), js.indexOf("/*AL-PURE-END*/")) + "; return { AL_MAX, AL_PRIO, alPlan };")();

test("الترتيب: الأولوية أولًا، والنوع نفسه متجاور بترتيب أول ظهور، وكل البنود باقية", () => {
  const it = [["a", 1], ["b", 0], ["a", 1], ["c", 2], ["b", 1], ["a", 0]].map(([k, p], i) => ({ i, k, p }));
  const g = P.alPlan(it);
  assert.deepEqual(g.map(x => [x.key, x.label, x.n]), [["urgent", "عاجل", 2], ["action", "يحتاج تدخل", 3], ["soon", "قريب", 1]]);
  assert.deepEqual(g.flatMap(x => x.rows.map(r => r.i)), [1, 5, 0, 2, 4, 3]);
  assert.equal(g.flatMap(x => x.rows).length, it.length); assert.ok(g.flatMap(x => x.rows).every(r => !r.fold && !r.more));
});

test("المتشابه: ما زاد على ثلاثة من النوع نفسه يُطوى، والزر بعد آخر بند بعدد المطوي", () => {
  const it = Array.from({ length:5 }, (_, i) => ({ i, k:"تصاريح", p:1 })).concat([{ i:5, k:"مهام", p:1 }]);
  const rows = P.alPlan(it)[0].rows;
  assert.equal(P.AL_MAX, 3); assert.deepEqual(rows.map(r => r.fold), [false, false, false, true, true, false]);
  assert.deepEqual(rows.map(r => r.more), [0, 0, 0, 0, 2, 0]); assert.deepEqual(P.alPlan([]), []);
});

test("عرض فقط: بلا طلبات شبكة ولا حذف بنود، والأزرار الأصلية كما هي", () => {
  assert.doesNotMatch(js, /sb\.(from|rpc)\(|sbAll\(|rpcAll\(|fetch\(|<style|innerHTML = ""/);
  assert.match(js, /hookOn\("afterRender", \(\) => alRun\(\), "add283:al"\)/); assert.match(js, /frag\.appendChild\(el\)/);
  for (const v of ["myinbox", "radar"]) assert.match(js, new RegExp(`view:"${v}"`));
  const c = css.replace(/\/\*[\s\S]*?\*\//g, ""); assert.doesNotMatch(c, /#[0-9a-f]{3,8}\b|rgba?\(|!\s*important/i);
});
