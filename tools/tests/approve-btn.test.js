// v262: زر الاعتماد النهائي للمكافآت للمخوّل فقط، ومعطّل للشهر الجاري قبل نهايته بتوقيت الكويت، والمحرر يرى «مراجعة الكشف».
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const M = fs.readFileSync(path.join(__dirname, "../../src/modules/add262.js"), "utf8");
const A = new Function(M.slice(M.indexOf("/*APR-PURE*/"), M.indexOf("/*/APR-PURE*/")) + "; return { aprState, aprBtn, aprFrom, aprMissing, aprMonFrom, rmrNoteErr, rmrRows, RMR_ST };")();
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

test("v263: الخادم يحسم الشهر المعروض؛ المقفل أو التاريخي بلا زر، والرجوع عند غياب الدالة بالمعامل", () => {
  assert.equal(A.aprMonFrom({ data:true, error:null }), true);
  assert.equal(A.aprMonFrom({ data:false, error:null }), false);
  assert.equal(A.aprMonFrom(MISS), undefined, "النسخة بالمعامل غائبة ⇒ الصفة وحدها");
  assert.equal(A.aprMonFrom(DENY), false); assert.equal(A.aprMonFrom({ error:{ message:"Failed to fetch" } }), false, "غير محسوم ⇒ حجب");
  assert.equal(st({ cap:true, canWrite:true, mon:true }), "approve");
  assert.equal(st({ cap:true, canWrite:true, mon:false }), "closed");
  assert.equal(st({ cap:true, canWrite:true, mon:"pending" }), "none", "لا زر قبل رد الخادم عن الشهر");
  assert.equal(st({ cap:true, canWrite:true, mon:undefined }), "approve", "B2 الأقدم: الصفة تكفي");
  assert.equal(st({ cap:true, canWrite:true, mon:true, ym:"2026-12" }), "wait", "منع الشهر الجاري في الواجهة باقٍ مهما ردّ الخادم");
  assert.equal(st({ cap:null, canWrite:true, mon:true }), "review", "غير المخوّل لا يعتمد مهما كان رد الشهر");
  assert.equal(st({ cap:undefined, canWrite:true, mgr:true, mon:false }), "approve", "قبل B2 لا يُسأل الخادم عن الشهر: قاعدة المدير");
  const h = A.aprBtn("closed"); assert.match(h, /مقفل أو تاريخي/); assert.doesNotMatch(h, /data-rhapprove|<button/);
  assert.match(M, /const aprMonNeeded = ym => APR\.loaded && APR\.cap === true && ym < TODAY\.slice\(0, 7\);/, "لا نداء لغير المخوّل ولا للشهر الجاري");
  assert.match(M, /sb\.rpc\("reward_can_approve", \{ p_month:ym \}\)/);
});

test("v263: بطاقة «أشهر تحتاج مراجعة»: للمدير فقط، تختفي بصمت بلا جدول، والتحديث عبر الدالة المحروسة فقط", () => {
  assert.deepEqual(Object.keys(A.RMR_ST), ["missing", "under_review", "reviewed"]);
  const rows = A.rmrRows([{ month:"2026-08", status:"missing" }, { month:"2026-02", status:"under_review", note:"x" }, { month:"bad", status:"missing" }, { month:"2026-09", status:"other" }, null]);
  assert.deepEqual(rows.map(r => r.month), ["2026-02", "2026-08"]);
  assert.deepEqual(A.rmrRows(null), []);
  assert.ok(A.rmrNoteErr("abc")); assert.ok(A.rmrNoteErr("    a   ")); assert.equal(A.rmrNoteErr("تمت المطابقة"), ""); assert.ok(A.rmrNoteErr("x".repeat(1001)));
  assert.match(M, /function rmrCard\(\)\{\n  if \(!aprMgr\(\)\) return "";/);
  assert.match(M, /RMR\.rows = r && !r\.error \? rmrRows\(r\.data\) : \[\];/, "أي خطأ قراءة (ومنه غياب الجدول) ⇒ لا بطاقة");
  assert.match(M, /sb\.rpc\("reward_month_review_set", \{ p_month:month, p_status:st, p_note:note\.trim\(\) \}\)/);
  assert.doesNotMatch(M, /from\("reward_month_review"\)\.(insert|update|upsert|delete)/, "لا كتابة مباشرة على السجل");
  assert.doesNotMatch(M, /from\("reward_(history|approvals|month_status)"\)|rpc\("reward_approve"/, "البطاقة لا تنشئ أي سجل مالي");
});

test("الربط: الزر يُستبدل في vRewards، وrhApprove نفسها محروسة، والشهر من TODAY (يوم الكويت)", () => {
  assert.match(M, /h\.replace\(\/<button class="btn btn-ok" type="button" data-rhapprove>\[\^<\]\*<\\\/button>\/, \(\) => aprBtn\(aprNow\(\)\)\)/);
  assert.match(M, /rhApprove = async function\(\)\{[\s\S]*if \(st !== "approve"\) return toast/);
  assert.match(M, /today:TODAY/);
  assert.match(M, /const aprMgr = \(\) => !!S\.admin && !\(typeof needsDeptChoice === "function" && needsDeptChoice\(\)\);/);
  assert.doesNotMatch(M, /rpc\("reward_approve_capacity"\)/, "لا نداء مرفوض: reward_can_approve مباشرة");
  assert.match(fs.readFileSync(path.join(__dirname, "../../src/modules/add38.js"), "utf8"), /<button class="btn btn-ok" type="button" data-rhapprove>/, "نص الزر الأصلي الذي يُستبدل");
});
