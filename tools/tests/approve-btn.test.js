// v262: زر الاعتماد النهائي للمكافآت للمخوّل فقط، ومعطّل للشهر الجاري قبل نهايته بتوقيت الكويت، والمحرر يرى «مراجعة الكشف».
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const M = fs.readFileSync(path.join(__dirname, "../../src/modules/add262.js"), "utf8");
const A = new Function(M.slice(M.indexOf("/*APR-PURE*/"), M.indexOf("/*/APR-PURE*/")) + "; return { aprState, aprBtn, aprFrom, aprMissing };")();
const MISS = { error:{ code:"PGRST202", message:"Could not find the function" } }, DENY = { error:{ code:"42501", message:"permission denied for function" } };
const st = o => A.aprState({ loaded:true, today:"2026-12-10", ym:"2026-11", ...o });

test("المخوّل (مدير مخوّل أو مفوَّض) يرى الاعتماد لشهر منتهٍ", () => {
  assert.equal(st({ cap:true, canWrite:true }), "approve");
  assert.equal(st({ cap:true, canWrite:true, mgr:false }), "approve", "مفوَّض بالمفتاح (محرر) بحكم الخادم");
  assert.match(A.aprBtn("approve"), /data-rhapprove/);
});

test("غير المخوّل: المحرر يرى «مراجعة الكشف» بلا زر اعتماد، والمطّلع لا يرى شيئًا", () => {
  assert.equal(st({ cap:null, canWrite:true }), "review");
  assert.equal(st({ cap:null, canWrite:false }), "none");
  assert.equal(st({ cap:null, canWrite:true, mgr:true }), "review", "مدير رفضه الخادم (بلا قسم عرض مثلًا) لا يرى الاعتماد");
  const h = A.aprBtn("review"); assert.match(h, /مراجعة الكشف/); assert.doesNotMatch(h, /data-rhapprove|<button/);
  assert.equal(A.aprBtn("none"), "");
});

test("الشهر الجاري أو القادم بتوقيت الكويت: معطّل بنص «الاعتماد بعد نهاية الشهر»", () => {
  assert.equal(st({ cap:true, canWrite:true, ym:"2026-12" }), "wait");
  assert.equal(st({ cap:true, canWrite:true, ym:"2027-01" }), "wait");
  assert.equal(st({ cap:true, canWrite:true, ym:"2026-12", today:"2026-12-31" }), "wait", "آخر يوم من الشهر ما زال قبل نهايته");
  assert.equal(st({ cap:true, canWrite:true, ym:"2026-12", today:"2027-01-01" }), "approve", "أول يوم من الشهر التالي بتوقيت الكويت");
  const h = A.aprBtn("wait"); assert.match(h, /disabled/); assert.match(h, /الاعتماد بعد نهاية الشهر/); assert.doesNotMatch(h, /data-rhapprove/);
  assert.equal(st({ cap:null, canWrite:true, ym:"2026-12" }), "review", "غير المخوّل لا يرى حتى الزر المعطّل");
});

test("قبل اكتمال سؤال الخادم لا يظهر الاعتماد لمن قد يكون مخوّلًا", () => {
  assert.equal(st({ cap:undefined, canWrite:true, mgr:true, loaded:false }), "none");
});

test("حسم الصفة من reward_can_approve، وقبل B2 (PGRST202) قاعدة المالك: المدير فقط والمحرر «مراجعة الكشف»", () => {
  assert.equal(A.aprFrom({ data:true, error:null }), true);
  assert.equal(A.aprFrom({ data:false, error:null }), null);
  assert.equal(A.aprFrom({ data:null, error:null }), null);
  assert.equal(A.aprFrom(MISS), undefined, "قبل B2");
  assert.equal(A.aprFrom(DENY), null, "رفض غير محسوم ⇒ حجب");
  assert.equal(A.aprFrom({ error:{ message:"Failed to fetch" } }), null, "انقطاع ⇒ حجب لا إظهار");
  assert.equal(st({ cap:undefined, canWrite:true, mgr:true }), "approve", "قبل B2: المدير يعتمد شهرًا منتهيًا");
  assert.equal(st({ cap:undefined, canWrite:true, mgr:true, ym:"2026-12" }), "wait");
  assert.equal(st({ cap:undefined, canWrite:true, mgr:false }), "review", "قبل B2: المحرر يرى مراجعة الكشف");
  assert.equal(st({ cap:undefined, canWrite:false, mgr:false }), "none");
});

test("الربط: الزر يُستبدل في vRewards، وrhApprove نفسها محروسة، والشهر من TODAY (يوم الكويت)", () => {
  assert.match(M, /h\.replace\(\/<button class="btn btn-ok" type="button" data-rhapprove>\[\^<\]\*<\\\/button>\/, \(\) => aprBtn\(aprNow\(\)\)\)/);
  assert.match(M, /rhApprove = async function\(\)\{[\s\S]*if \(st !== "approve"\) return toast/);
  assert.match(M, /today:TODAY/);
  assert.match(M, /const aprMgr = \(\) => !!S\.admin && !\(typeof needsDeptChoice === "function" && needsDeptChoice\(\)\);/);
  assert.doesNotMatch(M, /rpc\("reward_approve_capacity"\)/, "لا نداء مرفوض: reward_can_approve مباشرة");
  assert.match(fs.readFileSync(path.join(__dirname, "../../src/modules/add38.js"), "utf8"), /<button class="btn btn-ok" type="button" data-rhapprove>/, "نص الزر الأصلي الذي يُستبدل");
});
