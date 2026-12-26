/* سلامة الدمج: كل ميزة منشورة يجب أن تبقى في الإصدار المبني؛ فقد أي علامة = انحدار من دمج مسار فوق آخر */
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = p => fs.readFileSync(path.join(__dirname, "../..", p), "utf8");
const APP = R("app.js") + R("app-more.js"), SRC = R("src/app.js") + R("src/app-more.js");
const MARKERS = {
  v213: ["sbAllOnce", "rhGuard"], v215: ["sermon_correction_request", "sermon_correction_decide"],
  v216: ["reward_iban_full", "bank_iban_full", "ibMask"], v217: ["reward_approve", "bank_upsert"],
  v218: ["health_summary", "finance_gaps", "reward_adjust"], v220: ["radar_items"],
  v222: ["radar_sync", "booking_review_close", "radar_snooze"], v223: ["act_exec"], v226: ["fin_export_log"], v233: ["control_room"], v225: ["tx_list", "tx_timeline"], v234: ["محلي بلا إرسال"], v231: ["obligations_list"], v232: ["p360Open"], v237: ["iban_review"], v224: ["exec_dashboard"], v238: ["procState"], v241: ["arCount"], v242: ["المساعد الخارجي موقوف بقرار أمني"],
};
/* العلامة يجب أن تكون في كود الوحدات لا في نص سجل التغييرات (الذي تتغير نافذته المعروضة مع كل إصدار) */
const CODE = fs.readdirSync(path.join(__dirname, "../../src/modules")).filter(f => /\.(js|css)$/.test(f)).map(f => R("src/modules/" + f)).join("\n") + R("src/base/index.html");
test("علامات الميزات من الكود نفسه لا من سجل التغييرات", () => {
  for (const [v, ms] of Object.entries(MARKERS)) for (const m of ms) assert.ok(CODE.includes(m), `${v}: ${m} ليست في كود الوحدات (ربما في سجل التغييرات فقط)`);
});
test("v219: حالة النشاط المشتقة act_effective ميزة خادم موثقة بترحيلها واختبارها", () => {
  assert.ok(R("docs/migrations/2026-12-10_act_effective.sql").includes("act_effective"));
  assert.ok(R("tools/tests/act-status.test.js").length > 0);
});
test("كل ميزات الإصدارات المنشورة موجودة في البناء (المصدر والمنشور)", () => {
  for (const [v, ms] of Object.entries(MARKERS)) for (const m of ms) { assert.ok(SRC.includes(m), `${v}: ${m} مفقود من src/app.js`); assert.ok(APP.includes(m), `${v}: ${m} مفقود من app.js المنشور`); }
});
test("كل وحدة addNNN في المجلد مضمومة في البناء مرة واحدة وبترتيب رقمي للجديدة", () => {
  const b = R("src/build.py").match(/JS_ORDER = """([\s\S]*?)"""/)[1].trim().split(/\s+/), dir = path.join(__dirname, "../../src/modules");
  const js = fs.readdirSync(dir).filter(f => /^add\d*\.js$/.test(f));
  for (const f of js) { const n = +(f.match(/\d+/) || [0])[0]; if (n < 218) assert.ok(b.filter(x => x + ".js" === f).length === 1, `${f} غير مضمومة`); else assert.ok(!b.includes(f.slice(0, -3)), `${f} مكررة يدويًا مع الضم التلقائي`); }
});
/* مطابقة المنشور للبناء يفحصها ci_check (البيئة تعيد البناء فلا يصح فحصها هنا) */
test("مفاتيح سجل التحديثات فريدة وصالحة", () => { const raw = R("src/modules/chlog_ar.json"); const keys = [...raw.matchAll(/^\s*"([^"]+)":/gm)].map(m => m[1]); assert.equal(new Set(keys).size, keys.length, "مفتاح مكرر في chlog_ar.json"); JSON.parse(raw); });
test("لا علامات تعارض دمج في أي ملف متتبع", () => {
  const out = require("child_process").execSync("git grep -nE '^(<<<<<<<|>>>>>>>) ' -- . ':!tools/tests/integrity.test.js' || true", { cwd: path.join(__dirname, "../.."), encoding: "utf8" });
  assert.equal(out.trim(), "", "علامات تعارض متروكة:\n" + out);
});
