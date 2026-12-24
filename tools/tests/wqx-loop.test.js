// v300/v290: مركز المراسلات لا يدخل حلقة «رسم ← طلب ← رسم» حين يرجع الخادم نتيجة فارغة (null) بلا خطأ.
// السبب الجذري لانهيار assistant.e2e.js («Target crashed»): wqxHealth/wqxEnsure كانا يشترطان وجود نتيجة للمهلة،
// فنتيجة null تعيد الطلب في كل رسم، والطلبات تُحل في microtasks فلا تتنفس الصفحة وتنفد الذاكرة.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const SRC = fs.readFileSync(path.join(__dirname, "../../src/modules/add300.js"), "utf8");
const pick = name => { const i = SRC.search(new RegExp(`^(async )?function ${name}\\(`, "m")); assert.ok(i >= 0, name); const j = SRC.slice(i + 1).search(/\n(async )?function |\n[a-zA-Z_$]+ = function|\nconst /); return SRC.slice(i, j < 0 ? undefined : i + 1 + j); };

function sandbox(rpcData){
  const calls = [];
  const ctx = { console, Date, Promise, logErr: () => {}, TODAY: "2026-12-10", calls,
    S: { canWrite: true, view: "watheqa", wq: [], acts: new Map() },
    $: () => ({ hidden: true }),
    sb: { rpc: async n => { calls.push(n); return { data: n === "wqx_available" ? { v: "B12", mode: "read" } : rpcData, error: null }; } },
    wqxLive: () => {}, wqxLocal: () => ({ rows: [] }), wqxLocalRows: () => [], wqxOd: () => 0, renders: 0 };
  vm.createContext(ctx);
  vm.runInContext(SRC.match(/^const WQX = .*$/m)[0].replace("const WQX", "var WQX") + "\n" +
    ["wqxProbe", "wqxLoad0", "wqxEnsure", "wqxHealth"].map(pick).join("\n") + "\nconst wqxLoad = wqxLoad0;" +
    "\nfunction render(){ renders++; if (renders < 500) { wqxEnsure(); wqxHealth(); } }", ctx);
  return ctx;
}
const settle = () => new Promise(r => setTimeout(r, 20));

test("نتيجة null من wqx_health_info وwqx_center لا تعيد الطلب في كل رسم", async () => {
  const c = sandbox(null);
  vm.runInContext("render()", c); await settle(); await settle();
  assert.ok(c.renders < 10, `عدد مرات الرسم ${c.renders} (حلقة)`);
  assert.equal(c.calls.filter(n => n === "wqx_health_info").length, 1);
  assert.equal(c.calls.filter(n => n === "wqx_center").length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext("WQX.health", c))), { err: true });
  assert.match(vm.runInContext("WQX.err", c), /تعذّر/);
});

test("الإبطال المقصود (hAt=0 وat=0) يعيد الطلب مرة واحدة", async () => {
  const c = sandbox(null);
  vm.runInContext("render()", c); await settle();
  vm.runInContext("WQX.at = 0; WQX.hAt = 0; render()", c); await settle(); await settle();
  assert.equal(c.calls.filter(n => n === "wqx_health_info").length, 2);
  assert.equal(c.calls.filter(n => n === "wqx_center").length, 2);
  assert.ok(c.renders < 15);
});

test("نتيجة سليمة تبقى كما هي ولا تُطلب ثانية خلال المهلة", async () => {
  const c = sandbox({ counts: {}, rows: [], state: "ok" });
  vm.runInContext("render()", c); await settle();
  vm.runInContext("render(); render()", c); await settle();
  assert.equal(c.calls.filter(n => n === "wqx_health_info").length, 1);
  assert.equal(vm.runInContext("WQX.health.state", c), "ok");
});
