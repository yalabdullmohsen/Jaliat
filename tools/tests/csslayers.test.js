// لا تنسيق ميت: تصريح تلغيه قاعدة لاحقة بالمحدد نفسه يُحذف (node tools/csslayers.js --fix)
const { test } = require("node:test"), assert = require("node:assert/strict"), { scan } = require("../csslayers.js");
test("لا طبقات تنسيق ملغاة", () => assert.deepEqual(scan().map(d => `${d.f} ${d.k} ${d.t}`), []));
test("الفاحص: يكشف الملغى، ويترك المهم والسياق المختلف والبديل للأجهزة القديمة", () => {
  const t = (...s) => scan(s.map((x, i) => [`add${i}.css`, x])).map(d => d.t);
  assert.deepEqual(t(".a{color:red;margin:0}", ".a{color:blue}"), ["color:red"]);
  assert.deepEqual(t(".a{color:red!important}", ".a{color:blue}"), []);
  assert.deepEqual(t(".a{color:red}", "@media (max-width:9px){.a{color:blue}}"), []);
  assert.deepEqual(t(".a{height:100vh}", ".a{height:100dvh}"), []);
  assert.deepEqual(t(".a{background:url(data:x;y)}", ".b{color:red}"), []);
});
