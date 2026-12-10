// v243: «المزيد من الرئيسية» يطوي البطاقات القديمة المكررة وظيفيًا (لا يحذفها) + طبقة المكوّنات المشتركة
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const js = rd("src/modules/add243.js"), css = rd("src/modules/add243.css"), tok = rd("src/modules/tokens.css");

test("بالغلاف، بلا شبكة ولا <style> حرفي ولا حذف عناصر", () => {
  assert.match(js, /hookOn\("afterRender:(chain|pre)", function\(v\)\{[\s\S]*?"add243:ar1(:pre)?"\)/, "afterRender عبر سجل hooks (ARC-02)");
  assert.doesNotMatch(js, /<style/i);
  assert.doesNotMatch(js, /sb\.(from|rpc)\(|sbAll\(|rpcAll\(|fetch\(/);
  assert.doesNotMatch(js, /\.remove\(\)|innerHTML\s*=\s*["'`]{2}/, "نقل لا حذف");
});

test("مطوي افتراضيًا وحالته محفوظة، ولا يعمل إلا مع الرئيسية الجديدة", () => {
  assert.match(js, /return v === "1"/, "الافتراضي مطوي");
  assert.match(js, /localStorage\.setItem\(HM_KEY, D\.open \? "1" : "0"\)/);
  assert.match(js, /querySelector\(":scope > \.ws-top"\)\) return/);
  assert.match(js, /المزيد من الرئيسية/);
});

test("يطوي المكرر وظيفيًا فقط ويُبقي غير المكرر ظاهرًا", () => {
  const sels = [...js.matchAll(/\[":scope > ([^"]+)", "[^"]+", "([^"]+)"\]/g)].map(m => m[2]);
  assert.deepEqual(sels, ["ملخص اليوم", "الترحيب", "الأرقام", "أولويات اليوم", "ما الجديد", "رؤى ذكية"]);
  const items = js.slice(js.indexOf("const HM_ITEMS"), js.indexOf("];", js.indexOf("const HM_ITEMS")));
  for (const keep of ["ws-top", "ht-setup", "wqsy-card", "ws-dept", "rd-brief"]) assert.ok(!items.includes(keep), keep);
});

test("الطبقة المشتركة بالرموز فقط: بلا ألوان مباشرة، وتركيز ظاهر، وألوان .check الدلالية", () => {
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ""), /#[0-9a-f]{3,8}\b|rgba?\(/i);
  assert.match(css, /:focus-visible\{outline:2px solid var\(--color-focus\)/);
  for (const k of ["ok", "warn", "bad"]) assert.match(css, new RegExp(`\\.check\\.${k}\\{--chk:`));
  for (const t of ["--color-card-border", "--color-focus", "--shadow-card"]) assert.equal((tok.match(new RegExp(t + ":", "g")) || []).length, 3, t);
  assert.match(css, /@media \(max-width:760px\)\{\s*\.top \.finder/, "زر البحث بين 561 و760 بنصّه");
});
