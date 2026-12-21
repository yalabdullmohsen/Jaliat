// v614: بوابة النشر لا تُتخطى: اختبارات e2e الثلاثة إلزامية، وgate.yml يشترط verify بلا continue-on-error.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "..", f), "utf8");
test("check.yml يشغّل الاختبارات الثلاثة بـset -e بلا continue-on-error", () => { const w = R(".github/workflows/check.yml");
  for (const t of ["ci-smoke.e2e.js", "ci-smoke-negative.e2e.js", "role-matrix.e2e.js"]) assert.ok(w.includes(t), t);
  assert.ok(!/continue-on-error:\s*true/.test(w)); });
test("gate.yml يعتمد على verify ولا يتجاوزه", () => { const g = R(".github/workflows/gate.yml"); assert.match(g, /needs:\s*\[?\s*verify/); assert.ok(!/continue-on-error:\s*true/.test(g)); });
test("الاختبار السلبي يشترط فشلًا ونصّ عدم الإقلاع", () => { const n = R("tools/e2e/ci-smoke-negative.e2e.js"); assert.match(n, /لم تُقلع واجهة الموظف/); });
