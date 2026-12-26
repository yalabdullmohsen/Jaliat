// v614: بوابة النشر لا تُتخطى: اختبارات e2e الثلاثة إلزامية، وgate.yml يشترط verify بلا continue-on-error.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "..", f), "utf8");
test("check.yml يشغّل النواة الإلزامية بلا شرط ولا continue-on-error", () => { const w = R(".github/workflows/check.yml");
  assert.match(w, /run: node tools\/e2e\/pool\.js ci-smoke ci-smoke-negative role-matrix\n/); assert.match(w, /run: node tools\/e2e\/pool\.js boot-hang\n/);
  for (const j of ["check", "e2e", "boot"]) assert.doesNotMatch(w.split("\n  " + j + ":\n")[1].split(/\n  \w+:\n/)[0].split("steps:")[0], /\n    (if|needs):/, j + " بلا شرط");
  assert.ok(!/continue-on-error:\s*true/.test(w)); });
test("gate.yml يعتمد على verify ولا يتجاوزه", () => { const g = R(".github/workflows/gate.yml"); assert.match(g, /needs:\s*\[?\s*verify/); assert.ok(!/continue-on-error:\s*true/.test(g)); });
test("الاختبار السلبي يشترط فشلًا ونصّ عدم الإقلاع", () => { const n = R("tools/e2e/ci-smoke-negative.e2e.js"); assert.match(n, /لم تُقلع واجهة الموظف/); });
/* برنامج السرعة (26/12/2026): التوازي لا يُنقص التغطية، والتصنيف لا يخفض مستوى تعديل حساس */
const P = require("../e2e/pool.js"), A = require("../affected.js");
test("توزيع الاختبارات: كل اختبار مرة واحدة تمامًا مهما كان عدد الخوادم", () => { const L = P.expand(P.all()); assert.ok(L.length > 80); for (const n of [1, 3, 8]) assert.deepEqual(Array.from({ length:n }, (_, i) => P.shard(L, i + 1, n)).flat().sort(), [...L].sort()); });
test("سيناريوهات الفتح المقسمة تغطي كل المفاتيح", () => { const s = R("tools/e2e/boot-hang.e2e.js"), want = [...new Set([...s.matchAll(/if \(on\("(\d)"\)\)/g)].map(m => m[1]).concat("7", "9"))].sort().join(""), got = P.expand(["boot-hang"]).map(t => t.split("PART=")[1]).join("").split("").sort().join(""); assert.equal(got, want); });
test("تصنيف التعديل: الأساس والمال والصلاحيات والقاعدة جوهرية، والكتابة متوسطة، والنص بسيط", () => { const lv = (f, d = "") => A.NAMES[A.classify(f, d).lv];
  assert.equal(lv(["src/modules/add42.js"], "+ نص جديد"), "بسيط"); assert.equal(lv(["src/modules/add42.js", "app.js", "sw.js", "docs/HANDOVER.md"], "+ x"), "بسيط"); assert.equal(lv(["src/modules/add42.js"], "+ await sb.rpc(\"x\")"), "متوسط"); assert.equal(lv(["portal.html"]), "متوسط");
  for (const f of ["src/base/index.html", "docs/migrations/x.sql", "supabase/functions/a/index.ts", ".github/workflows/gate.yml", "src/modules/tokens.css", "tools/publish.sh"]) assert.equal(lv([f]), "جوهري", f);
  for (const d of ["+ sb.rpc(\"reward_sheet_approve\")", "- if (is_owner) x", "+ sb.rpc(\"permit_issue\")"]) assert.equal(lv(["src/modules/add42.js"], d), "جوهري", d); });
