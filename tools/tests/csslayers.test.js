// لا تنسيق ميت: تصريح تلغيه قاعدة لاحقة بالمحدد نفسه يُحذف (node tools/csslayers.js --fix)
const { test } = require("node:test"), assert = require("node:assert/strict"), { scan } = require("../csslayers.js"), fs = require("node:fs"), path = require("node:path");
test("لا طبقات تنسيق ملغاة", () => assert.deepEqual(scan().map(d => `${d.f} ${d.k} ${d.t}`), []));
test("الفاحص: يكشف الملغى، ويترك المهم والسياق المختلف والبديل للأجهزة القديمة", () => {
  const t = (...s) => scan(s.map((x, i) => [`add${i}.css`, x])).map(d => d.t);
  assert.deepEqual(t(".a{color:red;margin:0}", ".a{color:blue}"), ["color:red"]);
  assert.deepEqual(t(".a{color:red!important}", ".a{color:blue}"), []);
  assert.deepEqual(t(".a{color:red}", "@media (max-width:9px){.a{color:blue}}"), []);
  assert.deepEqual(t(".a{height:100vh}", ".a{height:100dvh}"), []);
  assert.deepEqual(t(".a{background:url(data:x;y)}", ".b{color:red}"), []);
});
test("لا تصريح تنسيق تغلبه قاعدة أخرى في كل حالة (node tools/cssdominated.js --fix)", () => {
  const { scan } = require("../cssdominated.js"); assert.deepEqual(scan().map(d => `${d.f} ${d.k} ${d.t}`), []);
  const F = x => scan([["a.css", x]]).map(d => d.t);
  assert.deepEqual(F(".a.b{color:red}.a{color:blue!important}"), ["color:red"]); assert.deepEqual(F(".p .a{border-color:red}.a{border:0!important}"), ["border-color:red"]);
  assert.deepEqual(F(".a{color:red}.a.b{color:blue!important}"), []); assert.deepEqual(F(".a{color:red}@media print{.a{color:blue!important}}"), []);
  assert.deepEqual(F(".a+.b{color:red}.a .b{color:blue!important}"), []); assert.deepEqual(F(".a::before{color:red}.a{color:blue!important}"), []); assert.deepEqual(F(".a.b{color:red}.a{color:blue}"), []); assert.deepEqual(F(".a{height:100vh}.a{height:100dvh!important}"), []); });
test("ألوان الليل للشاشة وحدها فلا تخرج في الطباعة", () => {
  const css = fs.readFileSync(path.join(__dirname, "../../src/modules/tokens.css"), "utf8"); assert.match(css, /@media screen\{:root\[data-theme="dark"\]\{/); assert.doesNotMatch(css, /^:root\[data-theme="dark"\]|@media \(prefers-color-scheme: dark\)/m); });
