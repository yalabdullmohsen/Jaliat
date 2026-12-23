const { test } = require("node:test"), assert = require("node:assert/strict"), { undef } = require("../undef.js");
test("لا اسم يُستعمل بلا تعريف في وحدات النظام (v672: اسم محذوف بقي مستدعى فتعطل الإقلاع)", () => {
  assert.deepEqual([...new Set(undef().map(r => `${r.where}:${r.l} ${r.n}`))], []);
});
