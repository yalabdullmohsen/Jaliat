// v696: لا طبقة تُسقط وسيطًا يمرّره المستدعي (كان «نسخ كنشاط جديد» يفتح نموذجًا فارغًا من v205 إلى v695).
const { test } = require("node:test"), assert = require("node:assert/strict"), { scan } = require("../argdrop.js");
test("لا طبقة تُسقط وسيطًا", () => assert.deepEqual(scan(), []));
test("الفاحص يكشف الإسقاط، ويقبل التمرير الكامل", () => {
  const base = ["a", "function f(id, p){ return p; } f(1, 2);"];
  assert.equal(scan([base, ["b", "const _f = f; f = function(id){ _f(id); };"]]).length, 1);
  assert.equal(scan([base, ["b", "const _f = f; f = function(id, p){ _f(id, p); };"]]).length, 0);
});
