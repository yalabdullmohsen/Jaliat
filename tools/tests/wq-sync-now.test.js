// JL-SYNC: حالة «مزامنة الآن» في الواجهة (WQNOW.state في src/modules/add161.js). التشغيل: node --test tools/tests/
const { test } = require("node:test");
const assert = require("node:assert/strict");
const W = require("../../src/modules/add161.js");

const T0 = Date.parse("2026-11-28T10:00:00Z");
const req = (o) => ({ id: 1, requested_at: "2026-11-28T10:00:00Z", status: "pending", claimed_at: null, error: null, ...o });

test("بلا طلب: لا حالة", () => assert.equal(W.state(null, {}, T0).phase, "idle"));

test("طلب جديد: «جارٍ…» بانتظار جهاز متصل بوثيقة، ثم يلتقطه", () => {
  assert.deepEqual(W.state(req(), { last: "2026-11-27T08:00:00Z" }, T0 + 30e3).phase, "pending");
  assert.equal(W.state(req({ status: "running", claimed_at: "2026-11-28T10:00:20Z" }), {}, T0 + 60e3).phase, "running");
});

test("وصول المزامنة بعد الطلب يعني تمّت، حتى قبل أن يُغلق المحفّز الطلب", () => {
  assert.equal(W.state(req({ status: "running" }), { last: "2026-11-28T10:01:00Z" }, T0 + 70e3).phase, "done");
  assert.equal(W.state(req({ status: "done" }), {}, T0).phase, "done");
  assert.equal(W.state(req(), { last: "2026-11-28T09:59:00Z" }, T0 + 10e3).phase, "pending", "مزامنة أقدم من الطلب لا تُحسب");
});

test("الفشل بسببه: جلسة منتهية، وسبب من الجهاز الذي زامن", () => {
  assert.match(W.state(req({ status: "running" }), { state: "login" }, T0 + 5e3).text, /جلسة وثيقة منتهية/);
  assert.match(W.state(req({ status: "failed", error: "المتصفح مغلق" }), {}, T0).text, /المتصفح مغلق/);
});

test("المهلة: لا التقاط خلال دقيقتين = جهاز غير متصل، ولا اكتمال خلال 10 دقائق", () => {
  const off = W.state(req(), {}, T0 + (W.CLAIM_S + 1) * 1e3);
  assert.equal(off.phase, "failed"); assert.match(off.text, /لا كمبيوتر متصل بوثيقة/);
  const slow = W.state(req({ status: "running", claimed_at: "2026-11-28T10:00:30Z" }), {}, T0 + 30e3 + (W.RUN_S + 1) * 1e3);
  assert.equal(slow.phase, "failed"); assert.match(slow.text, /لم تكتمل/);
});

test("JL-SYNC-2: لا ذكر لـ«جهاز الدوام» في أي رسالة، وخطوة الجسر تظهر أثناء التشغيل", () => {
  const all = [W.state(req(), {}, T0 + 5e3), W.state(req(), {}, T0 + (W.CLAIM_S + 1) * 1e3), W.state(req({ status: "running" }), { state: "login" }, T0),
    W.state(req({ status: "running", claimed_at: "2026-11-28T10:00:00Z" }), {}, T0 + (W.RUN_S + 1) * 1e3), W.state(req({ status: "failed", error: "login" }), {}, T0)];
  for (const s of all) assert.doesNotMatch(s.text, /جهاز الدوام/);
  assert.match(W.state(req({ status: "failed", error: "login" }), {}, T0).text, /جلسة وثيقة منتهية على هذا الجهاز/);
  assert.equal(W.state(req({ status: "running", claimed_at: "2026-11-28T10:00:00Z" }), {}, T0 + 5e3, "قراءة الكتب 4 من 12").text, "جارٍ… قراءة الكتب 4 من 12");
});

test("JL-SYNC-2: هذا الجهاز يزامن بنفسه فقط بجسر 2.6 جاهز", () => {
  assert.equal(W.bridgeOk({ copilotBridge: "ready", copilotBridgeV: "2.6" }), true);
  assert.equal(W.bridgeOk({ copilotBridge: "ready", copilotBridgeV: "2.5" }), false);
  assert.equal(W.bridgeOk({ copilotBridge: "1", copilotBridgeV: "2.6" }), false);
  assert.equal(W.bridgeOk({}), false);
});

test("JL-SYNC-2: نافذة القراءة يومان قبل آخر مزامنة بتوقيت الكويت، وبلا مزامنة يقرأ الكل", () => {
  assert.equal(W.since({ last: "2026-11-25T08:40:00Z" }), "2026-11-23T11:40");
  assert.equal(W.since({}), ""); assert.equal(W.since(null), "");
  /* كتاب بلا رد: تبدأ النافذة من آخر إجراء فيه، ومن وصل رده أو تجاوز 25 يومًا لا يوسّعها */
  const now = Date.parse("2026-12-28T07:00:00Z"), sync = { last: "2026-12-28T06:49:00Z" }, L = (id, la, no) => ({ id, dir:"out", no:no || "2612-000" + id, last_action:la });
  assert.equal(W.since(sync, [], now), "2026-12-26T09:49");
  assert.equal(W.since(sync, [L("1", "2026/12/21 11:06"), L("2", "2026/12/08 10:08"), { id:"9", dir:"in", parent:"2" }, L("3", "2026/11/01 08:00"), L("4", "2026/12/10 08:00", "2612-0004-02")], now), "2026-12-21T11:06");
  assert.equal(W.since(sync, [L("2", "2026/12/17 09:26"), { id:"9", dir:"in", parent:"2", doc_date:"24/12/2026" }], now), "2026-12-17T09:26", "رده مكتوب ولم نرَ رجوعه: يبقى في النافذة");
  assert.equal(W.since(sync, [L("2", "2026/12/25 09:26"), { id:"9", dir:"in", parent:"2", doc_date:"24/12/2026" }], now), "2026-12-26T09:49", "رجع: يخرج منها");
});
test("B15: انتهاء عقد الإيجار على الخادم = توقف الجهاز الذي التقطها، فتُتاح «مزامنة الآن» لاستئنافها", () => {
  const req = { status: "running", requested_at: new Date(T0 - 60e3).toISOString(), claimed_at: new Date(T0 - 50e3).toISOString() };
  assert.equal(W.state({ ...req, lease_until: new Date(T0 + 120e3).toISOString() }, {}, T0).phase, "running", "عقد سارٍ");
  const s = W.state({ ...req, lease_until: new Date(T0 - 1e3).toISOString() }, {}, T0);
  assert.equal(s.phase, "failed"); assert.match(s.text, /لاستئنافها/);
  assert.equal(W.state(req, {}, T0).phase, "running", "قبل B15 (بلا عقد) كما كان");
});
test("كتابنا الذي تذكر صفحته ردًا ليس عندنا يُطلب مهما قدم، ثلاثة أيام على الأكثر (2611-5140)", () => {
  const D = [{ id:"10", dir:"out", links:["90"] }, { id:"30", dir:"out", links:["91"] }, { id:"20", dir:"out", links:["92"] }, { id:"92", dir:"in", parent:"20" }, { id:"40", dir:"out" }, { id:"93", dir:"in", links:["94"] }];
  assert.deepEqual(W.kids(D, {}, "2026-12-29"), ["30", "10"], "الأحدث أولًا، وما وصل رده لا يُطلب");
  assert.deepEqual(W.kids(D, { 10:["2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28"] }, "2026-12-29"), ["30"]);
  assert.deepEqual(W.kids(D, { 10:["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29"] }, "2026-12-29"), ["30", "10"], "يوم المحاولة نفسه يستمر");
});
test("المحاولة تُحسب بيوم آخر مزامنة ناجحة، والسجل لا يُصفّر فيتكرر الطلب", async () => {
  const src = require("fs").readFileSync(require.resolve("../../src/modules/add201.js"), "utf8"), i = src.indexOf("async function wqHeldIds"), st = {};
  const f = new Function("PAU", "pauHeldL", "WQNOW", "S", "LSP", "logErr", src.slice(i, src.indexOf("\n\n", i)) + "return wqHeldIds")({ L:[] }, () => [], W, { wq:[{ id:"10", dir:"out", links:["90"] }] },
    { get:(s, k, d) => (assert.equal(s, "p", "لا عمر له ولا يمسحه الخروج"), st[k] ?? d), set:(s, k, v) => { st[k] = v; } }, () => {});
  for (let k = 0; k < 9; k++) assert.deepEqual(await f("2026-12-20T09:00:00Z"), ["10"], "لا مزامنة جديدة: لا تُستهلك محاولة");
  const got = []; for (let d = 21; d < 31; d++) got.push((await f(`2026-12-${d}T09:00:00Z`)).length); assert.deepEqual(got, [1, 1, 1, 0, 0, 0, 0, 0, 0, 0]);
});
