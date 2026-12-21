// اختبار سلبي متعمد: نعطّل الدخول الاصطناعي (SMOKE_BREAK=1) فيجب أن يرفض ci-smoke الحالة المعطلة (شاشة الدخول ظاهرة/التطبيق مخفي).
// إن نجح ci-smoke رغم التعطيل فهذا الاختبار يفشل: أي أن الحاجز نفسه معطوب.
const { spawnSync } = require("node:child_process"), path = require("node:path");
const r = spawnSync(process.execPath, [path.join(__dirname, "ci-smoke.e2e.js")], { env: { ...process.env, SMOKE_BREAK: "1", WIDTHS: "1440", ATLAS: "" }, encoding: "utf8", timeout: 120000 });
const out = (r.stdout || "") + (r.stderr || "");
if (r.status === 0) { console.error("FAIL ci-smoke-negative: ci-smoke نجح رغم تعطيل الدخول، الحاجز لا يعمل"); process.exit(1); }
if (!/لم تُقلع واجهة الموظف/.test(out)) { console.error("FAIL ci-smoke-negative: فشل ci-smoke لسبب غير المتوقع:\n" + out.slice(0, 600)); process.exit(1); }
console.log("PASS ci-smoke-negative: الاختبار يرفض الحالة المعطلة كما يجب");
