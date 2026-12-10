// v282: شريط فلاتر موحّد قابل للطي، والأنشطة بوضعي عرض (مبسّط/تفصيلي)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const rd = (...p) => fs.readFileSync(path.join(__dirname, "../..", ...p), "utf8");
const js = rd("src/modules/add282.js"), css = rd("src/modules/add282.css");
const P = new Function(js.slice(js.indexOf("/*FX-PURE*/"), js.indexOf("/*FX-PURE-END*/")) + "; return { FX_MIN, acNext, axMode };")();

test("الإجراء التالي يُشتق من حالة الموافقة والتصريح المعروضة", () => {
  assert.deepEqual(P.acNext(["✓ تمت الموافقة", "متبقي: إصدار تصريح"]), { k:"action", t:"إصدار تصريح" });
  assert.deepEqual(P.acNext(["لم تتم الموافقة · يرجى إبلاغ المنسق"]), { k:"action", t:"إبلاغ المنسق" });
  assert.deepEqual(P.acNext(["✓ تمت الموافقة", "✓ صدر التصريح", "جارٍ"]), { k:"", t:"" });
  assert.deepEqual(P.acNext([]), { k:"", t:"" });
});

test("الوضع الافتراضي: مبسّط في الجوال وتفصيلي في الحاسوب، واختيار المستخدم يغلب", () => {
  assert.equal(P.axMode(null, true), "simple"); assert.equal(P.axMode(null, false), "full");
  assert.equal(P.axMode("full", true), "full"); assert.equal(P.axMode("simple", false), "simple"); assert.equal(P.axMode("x", false), "full");
});

test("قاعدة عامة: القوائم تُنقل ولا تُحذف، بلا طلبات شبكة، وبطاقة النشاط تفتح النشاط نفسه", () => {
  assert.equal(P.FX_MIN, 3); assert.match(js, /sels\.forEach\(s => panel\.appendChild\(s\)\)/);
  assert.doesNotMatch(js, /sb\.(from|rpc)\(|sbAll\(|rpcAll\(|fetch\(|<style|\.remove\(\)/);
  assert.match(js, /data-open="act:\$\{esc\(id\)\}"/); assert.match(js, /hookOn\("afterRender", \(\) => fxRun\(\), "add282:fx"\)/);
  for (const f of ["e.type", "e.comm", "e.mosName", "e.lect", "e.time"]) assert.ok(js.includes(f), f);
  const c = css.replace(/\/\*[\s\S]*?\*\//g, ""); assert.doesNotMatch(c, /#[0-9a-f]{3,8}\b|rgba?\(|!\s*important/i);
});
