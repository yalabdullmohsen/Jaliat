// B20 (direction): اتجاه الكتاب من مصدر وثيقة (dir) لا من كلمات النص؛ وتصحيح التصنيف لا يعني اعتمادًا.
// الحالات من نمط عيّنة الإنتاج (10/12/2026) بنصوص مختصرة مُعادة الصياغة، بلا أسماء ولا أرقام حقيقية.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..", "..");
const SRC = f => fs.readFileSync(path.join(ROOT, "src/modules", f), "utf8");
const G = require(path.join(ROOT, "src/modules/add315.js"));

/* wqDir وwqDirLabel كما هما في add17 */
const a17 = SRC("add17.js");
const seg = a17.slice(a17.indexOf("const WQ_DIRS"), a17.indexOf("const wqDirLabel"));
const lbl = a17.match(/const wqDirLabel = [^\n]+/)[0];
const { wqDir, wqDirLabel } = new Function(`${seg}\n${lbl}\nreturn { wqDir, wqDirLabel };`)();

/* كتب صادرة كانت قاعدة الكلمات القديمة تعدّها «واردة» (167 على الإنتاج، 125 منها طلبات) */
const OUT = [
  { id:"1", dir:"out", kind:"طلب", to_whom:"مدير إدارة مساجد محافظة", body:"تهديكم إدارة العلاقات الخارجية أطيب التحيات، وإلى كتابكم رقم (12) نرجو التكرم بالموافقة" },
  { id:"2", dir:"out", kind:"صادر", to_whom:"مدير إدارة الشئون المالية", body:"يطيب لإدارة العلاقات الخارجية أن تهديكم أطيب التحيات" },
  { id:"3", dir:"out", kind:"طلب", to_whom:"مدير إدارة الإسناد", body:"الموضوع: طلب تجديد دروس دينية للجالية بالإشارة إلى الموضوع أعلاه" },
  { id:"4", dir:"out", kind:"صادر", to_whom:"السادة الأفاضل", body:"يهديكم مدير إدارة العلاقات الخارجية أطيب التحيات" },
];

test("الاتجاه من dir وحده: الكتب الصادرة تبقى صادرة مهما كانت كلمات النص", () => {
  for (const w of OUT) assert.equal(wqDir(w), "out", w.body);
  assert.equal(wqDir({ dir:"in", body:"تهدي إدارة العلاقات الخارجية" }), "in");
});

test("الداخلي «داخلي» لا «وارد»، وبلا dir «غير محدد» بلا تخمين من النص", () => {
  assert.equal(wqDir({ dir:"internal", to_whom:"مدير إدارة العلاقات الخارجية" }), "internal");
  assert.equal(wqDir({ dir:null, body:"نرجو التكرم بالموافقة والإيعاز" }), "");
  assert.equal(wqDir({ body:"كتابكم" }), "");
  assert.equal(wqDir(null), "");
  assert.deepEqual(["out", "in", "internal", ""].map(wqDirLabel), ["صادر", "وارد", "داخلي", "غير محدد"]);
});

test("لا يبقى في الواجهة تخمين للاتجاه من كلمات النص", () => {
  assert.doesNotMatch(a17.slice(a17.indexOf("function wqDir"), a17.indexOf("function wqDir") + 200), /body|تهدي|كتابكم|يطيب/);
  assert.doesNotMatch(SRC("add47.js"), /wqDir\s*=\s*function|_wqDir57\(/);
  for (const f of fs.readdirSync(path.join(ROOT, "src/modules")).filter(f => /^add\d+\.js$/.test(f)))
    assert.doesNotMatch(SRC(f), /^\s*(?:const|let)?\s*wqDir\s*=(?!=)/m, f + " يعيد تعريف wqDir");
});

test("تصحيح التصنيف لا يعني اعتمادًا: حكم ok على كتاب أعيد تصنيفه أو مجهول الاتجاه يصير مراجعة", () => {
  const rev = new Set(["9"]);
  const ok = ["تمت الموافقة", "ok", null];
  assert.deepEqual(G.wqDirGuardState(ok, { id:"9", dir:"out" }, rev), [G.WQDIR_REV, "warn", null]);
  assert.deepEqual(G.wqDirGuardState(ok, { id:"8", dir:null }, rev), [G.WQDIR_UNK, "warn", null]);
  assert.deepEqual(G.wqDirGuardState(["اعتذار", "bad", null], { id:"8", dir:"internal" }, rev), [G.WQDIR_UNK, "warn", null]);
  /* المؤكد لا يتغير، وغير ok لا يتغير (لا اعتماد ولا رفض جديد) */
  assert.deepEqual(G.wqDirGuardState(ok, { id:"1", dir:"out" }, rev), ok);
  assert.deepEqual(G.wqDirGuardState(["بانتظار الرد", "", null], { id:"9", dir:"out" }, rev), ["بانتظار الرد", "", null]);
});

test("مسار الموافقات (التصاريح): ok مبني على كتاب أو رد غير مؤكد ⇒ انتظار مراجعة، ولا يتحول شيء إلى ok", () => {
  const rev = new Set(["r2"]), a = { k:"ok", date:"2026-11-05", end:"2027-05-05" };
  assert.deepEqual(G.wqDirGuardAppr(a, [{ id:"o1", dir:"out" }, { id:"r1", dir:"in" }], rev), a);
  const g = G.wqDirGuardAppr(a, [{ id:"o1", dir:"out" }, { id:"r2", dir:"in" }], rev);
  assert.equal(g.k, "wait"); assert.equal(g.label, G.WQDIR_REV); assert.equal(g.review, true);
  assert.equal(G.wqDirGuardAppr(a, [{ id:"o1", dir:"" }], rev).label, G.WQDIR_UNK);
  for (const k of ["wait", "no", "none"]) assert.deepEqual(G.wqDirGuardAppr({ k }, [{ id:"x", dir:null }], rev), { k });
});

test("الوحدة لا تكتب في القاعدة: قراءة wq_dir_review فقط", () => {
  const s = SRC("add315.js");
  assert.match(s, /sb\.rpc\("wq_dir_review"\)/);
  assert.doesNotMatch(s, /\.(insert|update|upsert|delete)\(|rpc\("(?!wq_dir_review)/);
});
