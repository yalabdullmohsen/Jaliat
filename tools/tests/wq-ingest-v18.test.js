// watheqa-ingest v18 (B17 1.1.1): الحفظ عبر wq_docs_merge وحدها، والتحويل النقي (toMergeRows) في _shared/wq_ingest.ts.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..", "..");
const FN = path.join(ROOT, "supabase/functions/watheqa-ingest/index.ts");
const ING = () => import(path.join(ROOT, "supabase/functions/_shared/wq_ingest.ts"));
const code = () => fs.readFileSync(FN, "utf8").split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n");

test("v18: لا upsert على watheqa_docs ولا مرشّح REL، والحفظ عبر wq_docs_merge بالقسم والمصدر ورقم الطلب", () => {
  const s = code();
  assert.doesNotMatch(s, /\bREL(_W)?\b/, "ثوابت REL/REL_W محذوفة");
  assert.doesNotMatch(s, /from\("watheqa_docs"\)\.(upsert|insert|update)/, "لا كتابة مباشرة");
  assert.match(s, /sb\.rpc\("wq_docs_merge", \{ p_rows: rows, p_dept: who\.dept, p_source: who\.via, p_request: reqId \}\)/);
  assert.match(s, /n: \(data\?\.inserted \|\| 0\) \+ \(data\?\.updated \|\| 0\)/, "n = المدرج + المحدّث فقط");
  assert.doesNotMatch(s, /Deno\.readTextFile|Deno\.readFile/, "لا قراءة ملفات وقت التشغيل");
  // كل ملف مستورد محليًا موجود
  for (const m of s.matchAll(/from "(\.\.?\/[^"]+)"/g)) assert.ok(fs.existsSync(path.resolve(path.dirname(FN), m[1])), m[1]);
});

test("toMergeRows: تنظيف الحقول، المراجع والموافقة من النص، الإجراءات، الروابط، والمرفقات بمسار الكتاب نفسه فقط", async () => {
  const { toMergeRows } = await ING();
  const rows = toMergeRows([
    { id: "159001", no: " 1234-2026 ", date: "01/12/2026", to: "#28105", subj: " بشأن درس الجالية ", body: "إشارة إلى كتابكم 0456 - 2026 نفيدكم بالموافقة", signer: "م",
      row: ["", "لم يُتخذ إجراء", "", "", "جديد", "مدير الإدارة", "2026/12/01", "2026/12/02"], actions: "لا مانع", links: ["159000", "159001", "x", "12"],
      att: [{ path: "159001/1.pdf", name: "كشف", type: "application/pdf", size: 10 }, { path: "999/1.pdf" }, { path: "../159001/2.pdf" }] },
    { id: "159002", subj: "اعتذار", body: "نعتذر عن عدم الموافقة" },
    { id: "abc", subj: "x" }, null]);
  assert.equal(rows.length, 2, "معرّف غير رقمي يُسقط");
  const [a, b] = rows;
  assert.equal(a.no, "1234-2026"); assert.equal(a.to_whom, "مدير اداره مساجد محافظه حولي"); assert.equal(a.subj, "بشأن درس الجالية");
  assert.deepEqual(a.refs, ["0456-2026"], "المسافات تُزال كما في v17"); assert.ok(!("approval" in a), "v19: approval من wq_classify وحدها"); assert.equal(a.act_ok, true);
  assert.equal(a.status, "جديد"); assert.equal(a.sender, "مدير الإدارة"); assert.equal(a.action_state, "لم يُتخذ إجراء");
  assert.deepEqual(a.links, ["159000"]); assert.deepEqual(a.att_meta, [{ path: "159001/1.pdf", name: "كشف", type: "application/pdf", size: 10 }]);
  assert.ok(!("approval" in b)); assert.ok(!("att_meta" in b), "لا att_meta بلا قائمة من الجسر"); assert.ok(!("actions" in b));
  assert.ok(!("dept" in a) && !("synced_at" in a), "القسم ووقت المزامنة تحددهما الدالة");
});

test("toMergeRows: لا مرشّح صلة في الخادم (الحكم لـ wq_is_jaliyat في القاعدة)، والصف بالمعرّف وحده يُمرَّر لتصنّفه الدالة «ناقص»", async () => {
  const { toMergeRows } = await ING();
  const r = toMergeRows([{ id: "5", subj: "شأن لا علاقة له بالجاليات" }, { id: "6" }]);
  assert.equal(r.length, 2); assert.equal(r[1].subj, ""); assert.equal(r[1].body, "");
});

test("reqIdOf: رقم الطلب عدد صحيح موجب فقط", async () => {
  const { reqIdOf } = await ING();
  assert.equal(reqIdOf(59), 59); assert.equal(reqIdOf("60"), 60);
  for (const v of [null, undefined, "", "1;drop", -1, 0, 1.5, "1e3", {}]) assert.equal(reqIdOf(v), null, String(v));
});
