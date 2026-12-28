// v238: محرك الإجراءات (تعريفات بيانات) ومساعد إكمال المعاملة وربط الرادار — اختبار كل تعريف بكيانات اصطناعية: يكتمل/متأخر/التالي
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const js = rd("src/modules/add238.js"), css = rd("src/modules/add238.css");
const pure = js.slice(js.indexOf("/*PC-PURE*/"), js.indexOf("/*PC-PURE-END*/"));
/* v246: المهل من «إعدادات المهل» (slaGet في add246) بالقيم الاحتياطية المطابقة */
const sla = rd("src/modules/add246.js"), slaPure = sla.slice(sla.indexOf("/*SLA-PURE*/"), sla.indexOf("/*SLA-PURE-END*/"));
const a241 = rd("src/modules/add241.js"), arPure = a241.slice(a241.indexOf("/* AR-COUNT-START */"), a241.indexOf("/* AR-COUNT-END */"));
const G = new Function(require("./kw-time.js") + arPure + slaPure + pure + "; return { PROC_DEFS, procEval, procStateIn, pcCond, pcActivityCtx };")();
const T = "2026-12-10";
const env = o => ({ today: T, reqs: [], E: [], byId: new Map(), docBy: {}, permits: [], wq: [], exec: () => null, sc: [], rh: [], reviewed: [], sermons: () => null, ...o });
const st = (k, e, o) => G.procStateIn(k, e, env(o));

test("التعريفات JSON خالص بلا دوال، وكل خطوة لها الاسم والدور والشرط وموضع المعالجة", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(G.PROC_DEFS)), G.PROC_DEFS);
  assert.deepEqual(Object.keys(G.PROC_DEFS).sort(), ["activity", "booking", "rewards", "sc"]);
  for (const [k, D] of Object.entries(G.PROC_DEFS)) { assert.ok(D.title, k);
    for (const s of D.steps) { assert.ok(s.id && s.name && s.role && s.done && (s.open || []).length, `${k}.${s.id}`);
      if (s.sla) assert.ok((typeof s.sla.from === "string" || typeof s.sla.from === "object") && !("days" in s.sla), `${k}.${s.id} sla`); } }
  assert.deepEqual(G.PROC_DEFS.activity.steps.map(s => s.id), ["request", "letter", "approval", "permit", "exec"]);
  /* المالي بشري فقط */
  const ap = G.PROC_DEFS.rewards.steps.find(s => s.id === "approve"); assert.equal(ap.human, true); assert.deepEqual(ap.open, ["view:rewards"]);
  assert.equal(G.PROC_DEFS.sc.steps.find(s => s.id === "decide").human, true);
});

test("لغة الشروط", () => {
  const x = { a: { s: "معتمد" }, n: 0, e: "" };
  assert.ok(G.pcCond({ f: "a.s", in: ["معتمد"] }, x)); assert.ok(!G.pcCond({ f: "a.s", nin: ["معتمد"] }, x));
  assert.ok(!G.pcCond({ f: "zz", nin: ["x"] }, x), "nin على حقل غائب ليس اكتمالًا");
  assert.ok(G.pcCond({ f: "n", eq: 0 }, x)); assert.ok(!G.pcCond({ f: "n", gt: 0 }, x)); assert.ok(G.pcCond({ f: "e", ok: false }, x));
  assert.ok(G.pcCond({ any: [{ f: "e", ok: true }, { not: { f: "n", gt: 0 } }] }, x)); assert.ok(!G.pcCond({ all: [{ f: "n", eq: 0 }, { f: "e", ok: true }] }, x));
});

/* ---------- معاملة النشاط ---------- */
const req = (o = {}) => ({ id: "r1", status: "جديد", created_at: "2026-12-01T09:00:00Z", data: {}, ...o });
const act = (o = {}) => ({ id: "a1", doc: "2612-1", status: "مجدول", st: "جارٍ", start: "2026-11-20", end: "2027-03-01", ...o });
const byId = (...L) => new Map(L.map(a => [a.id, a]));

test("النشاط: طلب جديد متأخر عن المراجعة، والتالي كتاب وثيقة", () => {
  const s = st("activity", { req: req() });
  assert.equal(s.cur.id, "request"); assert.equal(s.next.id, "letter");
  assert.equal(s.cur.due, "2026-12-04"); assert.ok(s.cur.late); assert.equal(s.cur.lateDays, 6);
  assert.equal(s.cur.open, "req:r1"); assert.equal(s.late.map(x => x.id).join(), "request,letter", "مهلة الكتاب (7 أيام) فاتت أيضًا");
});
test("النشاط: الطلب بانتظار الموافقة ← الحالية تسجيل الموافقة وتفتح كتاب وثيقة", () => {
  const s = st("activity", { req: req({ status: "بانتظار الموافقة", data: { doc: "2612-1" } }) }, { wq: [{ id: "w9", no: "2612-1" }] });
  assert.equal(s.cur.id, "approval"); assert.equal(s.cur.open, "wq:w9"); assert.equal(s.next.id, "permit"); assert.ok(!s.cur.late);
});
test("النشاط: موافقة مسجلة بلا تصريح بعد 3 أيام ← التصريح متأخر ويفتح إصدار تصريح النشاط", () => {
  const a = act(); const s = st("activity", { act: a }, { E: [a], byId: byId(a), docBy: { "2612-1": { no: "2612-1", date: "2026-12-02" } } });
  assert.equal(s.cur.id, "permit"); assert.equal(s.cur.open, "pact:a1"); assert.ok(s.cur.late); assert.equal(s.cur.due, "2026-12-05"); assert.equal(s.next.id, "exec");
  assert.deepEqual(s.steps.slice(0, 3).map(x => x.done), [true, true, true], "النشاط المسجل بلا طلب: الطلب والكتاب والموافقة مكتملة");
});
test("النشاط: تصريح ينتهي خلال 14 يومًا والنشاط مستمر ← لا يغطي (تجديد)", () => {
  const a = act(), V = { E: [a], byId: byId(a), docBy: { "2612-1": { date: "2026-11-15" } } };
  const s1 = st("activity", { act: a }, { ...V, permits: [{ id: "p1", act_id: "a1", until: "2026-12-15" }] });
  assert.equal(s1.cur.id, "permit"); assert.equal(s1.cur.open, "pact:a1"); assert.equal(s1.cur.due, "2026-12-15", "مهلة التجديد قبل انتهاء الساري"); assert.ok(!s1.cur.late);
  const s2 = st("activity", { act: a }, { ...V, permits: [{ id: "p2", act_id: "a1", until: "2027-03-01" }, { id: "p0", act_id: "a1", until: "2027-06-01", revoked: true }] });
  assert.equal(s2.cur.id, "exec"); assert.equal(s2.cur.open, "act:a1"); assert.equal(s2.next, null); assert.ok(s2.cur.late, "بدأ 20/11 ولا تأكيد بعد 14 يومًا");
});
test("النشاط: يكتمل بتأكيد التنفيذ، ويُفتح من التصريح", () => {
  const a = act(), V = { E: [a], byId: byId(a), docBy: { "2612-1": { date: "2026-11-15" } }, permits: [{ id: "p2", act_id: "a1", until: "2027-03-01" }], exec: id => id === "a1" ? { n: 3, last: "2026-12-08" } : null };
  const s = st("activity", { permit: V.permits[0] }, V);
  assert.ok(s.complete); assert.equal(s.cur, null); assert.equal(s.nDone, 5); assert.equal(s.late.length, 0);
});
test("النشاط: الرفض والإلغاء ينهيان المعاملة بلا خطوة حالية", () => {
  assert.match(st("activity", { req: req({ status: "مرفوض" }) }).end, /رُفض/);
  const a = act({ status: "ملغى" }); const s = st("activity", { act: a }, { E: [a], byId: byId(a) });
  assert.match(s.end, /ملغى/); assert.equal(s.cur, null); assert.equal(s.late.length, 0);
});
test("النشاط: الطلب المعتمد يربط أنشطته برقم الوثيقة ويطلب تصريح ما ينقصه", () => {
  const a = act({ id: "a1" }), b = act({ id: "a2" }), c = act({ id: "a3", status: "ملغى" });
  const s = st("activity", { req: req({ status: "معتمد", data: { doc: "2612-1" } }) }, { E: [a, b, c], byId: byId(a, b, c), docBy: { "2612-1": { date: "2026-12-09" } }, permits: [{ id: "p1", act_id: "a1", until: "2027-03-01" }] });
  assert.equal(s.cur.id, "permit"); assert.equal(s.cur.open, "pact:a2"); assert.ok(!s.cur.late, "مهلة 3 أيام من 9/12 لم تنقض");
});

/* ---------- تصحيح الخطبة ---------- */
test("تصحيح الخطبة: قرار المدير متأخر، ثم يكتمل بالاعتماد، والرفض نهاية", () => {
  const s = st("sc", { id: 7, status: "pending", requested_at: "2026-12-01T10:00:00Z" });
  assert.equal(s.cur.id, "decide"); assert.ok(s.cur.human); assert.ok(s.cur.late); assert.equal(s.cur.open, "sc"); assert.equal(s.next, null);
  assert.ok(st("sc", { id: 7, status: "approved", requested_at: "2026-12-01" }).complete);
  assert.ok(st("sc", { id: 7, status: "rejected" }).end);
});
/* ---------- حجز القاعة ---------- */
test("حجز القاعة: مبدئي قبل يومه بيوم متأخر، ومؤكد يكتمل، والمراجعة تغلق، والملغى نهاية", () => {
  const b = { id: 5, status: "مبدئي", day: "2026-12-10" };
  const s = st("booking", b); assert.equal(s.cur.id, "decide"); assert.equal(s.cur.due, "2026-12-09"); assert.ok(s.cur.late); assert.equal(s.cur.open, "bk:5");
  assert.ok(!st("booking", { ...b, day: "2026-12-20" }).cur.late);
  assert.ok(st("booking", { ...b, status: "مؤكد" }).complete);
  assert.ok(st("booking", { ...b, status: "طلب بلا موافقة" }, { reviewed: [5] }).complete);
  assert.ok(st("booking", { ...b, status: "ملغى" }).end);
});
/* ---------- اعتماد مكافآت شهر (بشري فقط) ---------- */
test("اعتماد المكافآت: الخطب مسجلة وطلبات تصحيح معلقة ← الحسم، ثم الاعتماد البشري متأخر، ثم يكتمل", () => {
  const sc = [{ id: 1, status: "pending", snapshot: { fri: "2026-11-14" } }];
  const s1 = st("rewards", { ym: "2026-11" }, { sc, sermons: () => 40 });
  assert.equal(s1.cur.id, "corr"); assert.equal(s1.cur.open, "sc"); assert.equal(s1.next.id, "approve");
  const s2 = st("rewards", { ym: "2026-11" }, { sermons: () => 40 });
  assert.equal(s2.cur.id, "approve"); assert.ok(s2.cur.human); assert.equal(s2.cur.due, "2026-12-10"); assert.ok(!s2.cur.late);
  const s3 = st("rewards", { ym: "2026-10" }, { sermons: () => 0 });
  assert.equal(s3.cur.id, "sheet"); assert.ok(s3.cur.late); assert.equal(s3.cur.open, "view:rewards");
  const s4 = st("rewards", { ym: "2026-10" }, { sermons: () => null });
  assert.equal(s4.cur.id, "approve", "عدد الخطب غير محمّل: لا يُدّعى أنها غير مسجلة"); assert.ok(s4.cur.late);
  assert.ok(st("rewards", { ym: "2026-10" }, { rh: [{ month: "2026-10" }] }).complete);
});

test("الوحدة: أغلفة على دوال الفتح والرادار، procState مكشوف، بلا <style> ولا كتابة ولا مراسلة", () => {
  for (const [n, f] of [["actFormPc", "actFormAll"], ["permitPc", "permitSheet"], ["bkFormPc", "bkFormAll"]]) assert.match(js, new RegExp(`const ${n} = pcWrap\\(${f},`), f);
  assert.match(rd("src/modules/add360.js"), /pcBar\(procState\("activity", \{ req:r \}\), "req:" \+ r\.id\)/, "خطوات المعاملة داخل نافذة الطلب");
  assert.match(rd("src/modules/add218.js"), /data-pcrd="\$\{esc\(rdKey\(r\)\)\}"/, "بطاقة الرادار تمر بمحرك الإجراءات");
  assert.match(rd("src/modules/add217.js"), /pcRdInfo\(r\)[\s\S]*data-pcrd="\$\{k\}"/, "سطر الإحاطة يمر بمحرك الإجراءات");
  assert.match(js, /Object\.assign\(window, \{ PROC_DEFS, procState, procOpen, procFromRadar \}\)/);
  assert.doesNotMatch(js, /<style/i);
  assert.doesNotMatch(js, /sb\.(from|rpc)\(|\.insert\(|\.update\(|reward_approve|wa\.me|functions\.invoke/, "قراءة فقط: لا كتابة ولا اعتماد ولا مراسلة");
  assert.match(css, /@media \(max-width:700px\)/); assert.doesNotMatch(css, /#[0-9a-f]{3,6}\b/i, "ألوان الهوية بالمتغيرات فقط");
  assert.ok((rd("app.js") + rd("app-more.js")).includes("مساعد إكمال المعاملة"));
  assert.ok(Object.keys(JSON.parse(rd("src/modules/chlog_ar.json"))).some(k => k.startsWith("v238:")));
});
