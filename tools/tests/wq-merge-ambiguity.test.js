// D-03: تحويل كتب الجسر إلى صفوف الدمج (wq_ingest): الغموض لا يُحسم تلقائيًا بل يُحال لمراجعة بشرية، ولا حقل يُرسل يمسح قيمة سابقة
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const ING = () => import(path.join(__dirname, "..", "..", "supabase/functions/_shared/wq_ingest.ts"));

test("إجراءات فيها موافقة ورفض معًا ليست موافقة (act_ok=false): تُترك لمراجعة بشرية", async () => {
  const { toMergeRows } = await ING();
  const r = x => toMergeRows([{ id: "1001", actions: x }])[0];
  assert.equal(r("لا مانع من إقامة الدرس").act_ok, true);
  assert.equal(r("نعتذر عن عدم الموافقة").act_ok, false);
  assert.equal(r("لا مانع من الدرس ولكن نعتذر عن القاعة").act_ok, false);
  assert.equal(r("تمت الموافقة مع عدم الموافقة على الطباعة").act_ok, false);
  assert.equal(r("قيد الدراسة").act_ok, false);
});

test("بلا نص إجراءات: لا يُرسل act_ok ولا actions (لا يمسح حكمًا سابقًا)", async () => {
  const { toMergeRows } = await ING();
  const r = toMergeRows([{ id: "1002", actions: "   " }, { id: "1003" }]);
  for (const x of r) { assert.equal("act_ok" in x, false); assert.equal("actions" in x, false); }
});

test("لا يُرسل approval أبدًا؛ المشغّل wq_classify مصدره الوحيد", async () => {
  const { toMergeRows } = await ING();
  const r = toMergeRows([{ id: "1004", body: "نص", actions: "لا مانع", approval: "approved", status: "x" }])[0];
  assert.equal("approval" in r, false);
});

test("السجلات بمعرّف غير رقمي أو فارغ أو طويل تُسقط، والقيمة الفارغة لا تُحوَّل لنص", async () => {
  const { toMergeRows } = await ING();
  const r = toMergeRows([null, {}, { id: "abc" }, { id: "" }, { id: "1".repeat(13) }, { id: 1005 }, { id: "1006", no: null, subj: undefined }]);
  assert.deepEqual(r.map(x => x.id), ["1005", "1006"]);
  assert.equal(r[1].no, ""); assert.equal(r[1].subj, "");
});

test("المرفقات: att_meta فقط إذا أرسل الجسر قائمة، ومسار كتاب آخر أو مسار غير آمن يُسقط", async () => {
  const { toMergeRows } = await ING();
  assert.equal("att_meta" in toMergeRows([{ id: "2001" }])[0], false);
  const r = toMergeRows([{ id: "2001", att: [
    { path: "2001/a.pdf", name: "أ", type: "application/pdf", size: "123" },
    { path: "2002/b.pdf" }, { path: "../2001/c.pdf" }, { path: "2001/" + "x".repeat(130) }, { path: "2001/d e.pdf" }, null, {},
  ] }])[0];
  assert.deepEqual(r.att_meta, [{ path: "2001/a.pdf", name: "أ", type: "application/pdf", size: 123 }]);
  assert.deepEqual(toMergeRows([{ id: "2003", att: [] }])[0].att_meta, []);
});

test("المرفقات حد أقصى 10، والروابط لا تكرر ولا تشمل الكتاب نفسه ولا غير الرقمي", async () => {
  const { toMergeRows } = await ING();
  const att = Array.from({ length: 15 }, (_, i) => ({ path: `3001/f${i}.pdf` }));
  assert.equal(toMergeRows([{ id: "3001", att }])[0].att_meta.length, 10);
  const links = ["3001", "4001", "4001", "12", "abc", "5001"];
  assert.deepEqual(toMergeRows([{ id: "3001", links }])[0].links, ["4001", "5001"]);
  assert.equal("links" in toMergeRows([{ id: "3001", links: ["3001"] }])[0], false);
});

test("المراجع تُستخرج وتُطبَّع ولا يُدمج حقل صف بتاريخ في عمود المرسل", async () => {
  const { toMergeRows } = await ING();
  const r = toMergeRows([{ id: "6001", body: "إشارة إلى 1234 - 2634 وإلى 1234-5678", row: ["", "حالة", "", "", "منتهي", "2026/12/01", "x", "y"] }])[0];
  assert.deepEqual(r.refs.sort(), ["1234-5678", "2634-1234"].sort());
  assert.equal("sender" in r, false);   /* عمود المرسل بتاريخ = صف مزاح فيُهمل */
  const ok = toMergeRows([{ id: "6002", row: ["", "قيد", "", "", "جارٍ", "إدارة", "c", "l"] }])[0];
  assert.equal(ok.sender, "إدارة"); assert.equal(ok.status, "جارٍ");
});

test("fixTo يصحح رمز المرسل المعروف فقط، وreqIdOf يقبل الأعداد الصحيحة الموجبة وحدها", async () => {
  const { fixTo, reqIdOf } = await ING();
  assert.equal(fixTo("إلى #28105"), "إلى مدير اداره مساجد محافظه حولي");
  assert.equal(fixTo("#99999"), "#99999");
  for (const v of [5, "5", "000012"]) assert.ok(reqIdOf(v) > 0, String(v));
  for (const v of [0, -3, 1.5, "1.5", "abc", "", null, undefined, NaN, "1".repeat(13), "5; drop"]) assert.equal(reqIdOf(v), null, String(v));
});
