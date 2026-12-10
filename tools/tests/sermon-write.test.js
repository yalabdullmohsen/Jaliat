// v261: الكتابة على sermons تُعاد مرة واحدة بلا amount عند رفض العمود (بعد 09b)، بلا تكرار ثانٍ وبلا ابتلاع أخطاء أخرى.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const M = fs.readFileSync(path.join(__dirname, "../../src/modules/add257.js"), "utf8");
const cut = (a, b) => M.slice(M.indexOf(a), M.indexOf(b));
const SR_COLS = (M.match(/const SR_COLS = "([^"]+)"/) || [])[1];
const { pkgLazyWrite } = new Function("SR_COLS", cut("/*PKG-PURE*/", "/*/PKG-PURE*/") + cut("/*PKG-READ*/", "/*/PKG-READ*/") + cut("/*PKG-WRITE*/", "/*/PKG-WRITE*/") + "; return { pkgLazyWrite };")(SR_COLS);

/* خادم اصطناعي: deny({ rows, sel }) يعيد خطأ أو null؛ يسجّل كل طلب كتابة */
function server(deny){
  const reqs = [];
  const mk = () => { const w = op => (rows, o) => { const q = { op, rows, o, sel:undefined, chain:[] };
      const b = { select(c){ q.sel = c == null ? "*" : c; return b; }, single(){ q.chain.push("single"); return b; }, eq(k, v){ q.chain.push(["eq", k, v]); return b; },
        then(ok, no){ reqs.push(q); const e = deny(q); return Promise.resolve(e ? { data:null, error:e } : { data:{ ok:1 }, error:null }).then(ok, no); } };
      return b; };
    return { upsert:w("upsert"), insert:w("insert"), update:w("update") }; };
  return { mk, reqs };
}
const hasAmt = q => [].concat(q.rows).some(r => r && "amount" in r) || (q.sel !== undefined && (q.sel === "*" || String(q.sel).split(",").includes("amount")));
const after09b = q => hasAmt(q) ? { code:"42501", message:"permission denied for table sermons" } : null;
const ROW = { fri:"2026-12-11", kh_id:"k1", who:"pri", amount:20 };

test("upsert قبل اكتشاف 09b: يُرفض مرة ثم يُعاد بلا amount وينجح ويُثبَّت p09b، والخيارات والسلسلة كما هي", async () => {
  const S = server(after09b), PKG = { p09b:false, probed:true };
  const r = await pkgLazyWrite(S.mk, "upsert", ROW, { onConflict:"fri,kh_id" }, PKG).select().single();
  assert.equal(r.error, null); assert.equal(PKG.p09b, true); assert.equal(S.reqs.length, 2);
  assert.deepEqual(S.reqs[0].rows, ROW); assert.equal(S.reqs[0].sel, "*");
  assert.deepEqual(S.reqs[1].rows, { fri:"2026-12-11", kh_id:"k1", who:"pri" }); assert.equal(S.reqs[1].sel, SR_COLS);
  assert.deepEqual(S.reqs[1].o, { onConflict:"fri,kh_id" }); assert.deepEqual(S.reqs[1].chain, ["single"]);
  assert.deepEqual(ROW, { fri:"2026-12-11", kh_id:"k1", who:"pri", amount:20 }, "حمولة المتصل لا تُعدَّل");
  await pkgLazyWrite(S.mk, "upsert", [ROW, ROW], undefined, PKG); assert.equal(S.reqs.length, 3, "بعد التثبيت طلب واحد"); assert.ok(!hasAmt(S.reqs[2]));
});

test("insert وupdate بالقاعدة نفسها، وupdate يحتفظ بمرشحه", async () => {
  for (const op of ["insert", "update"]) { const S = server(after09b), PKG = { p09b:false, probed:true };
    const r = await pkgLazyWrite(S.mk, op, { note:"x", amount:5 }, undefined, PKG).eq("id", 7);
    assert.equal(r.error, null, op); assert.equal(S.reqs.length, 2, op); assert.deepEqual(S.reqs[1].rows, { note:"x" }); assert.deepEqual(S.reqs[1].chain, [["eq", "id", 7]]); }
});

test("إعادة واحدة فقط: إن فشلت الإعادة يعود الخطأ الأصلي ولا يُثبَّت p09b", async () => {
  const S = server(() => ({ code:"42501", message:"permission denied for table sermons" })), PKG = { p09b:false, probed:true };
  const r = await pkgLazyWrite(S.mk, "upsert", ROW, undefined, PKG);
  assert.equal(r.error.code, "42501"); assert.equal(S.reqs.length, 2); assert.equal(PKG.p09b, false);
});

test("لا ابتلاع: خطأ آخر، رفض سياسة الصفوف، أو حمولة بلا amount ⇒ طلب واحد والخطأ كما هو", async () => {
  for (const e of [{ code:"23505", message:"duplicate key value" }, { code:"500", message:"خطأ خادم" }, { code:"42501", message:'new row violates row-level security policy for table "sermons"' }]) {
    const S = server(() => e), PKG = { p09b:false, probed:true }, r = await pkgLazyWrite(S.mk, "upsert", ROW, undefined, PKG);
    assert.deepEqual(r.error, e); assert.equal(S.reqs.length, 1, e.message); assert.equal(PKG.p09b, false); }
  const S = server(() => ({ code:"42501", message:"permission denied for table sermons" })), PKG = { p09b:false, probed:true };
  const r = await pkgLazyWrite(S.mk, "update", { note:"x" }, undefined, PKG).eq("id", 1); assert.equal(r.error.code, "42501"); assert.equal(S.reqs.length, 1, "لا amount في الطلب فلا إعادة");
  const S2 = server(() => ({ code:"42501", message:"permission denied for table sermons" })), P2 = { p09b:true, probed:true };
  await pkgLazyWrite(S2.mk, "upsert", ROW, undefined, P2); assert.equal(S2.reqs.length, 1, "بعد 09b: الطلب بلا amount أصلًا فلا إعادة");
});

test("قبل الحزمة: المبلغ يُرسل بطلب واحد؛ وكتابة أثناء فحص جارٍ تنتظره", async () => {
  const S = server(() => null), PKG = { p09b:false, probed:true };
  await pkgLazyWrite(S.mk, "upsert", ROW, undefined, PKG).select(); assert.equal(S.reqs.length, 1); assert.equal(S.reqs[0].rows.amount, 20); assert.equal(S.reqs[0].sel, "*");
  const S2 = server(after09b), P2 = { p09b:false, probed:false }; let done; P2.ready = new Promise(r => { done = r; });
  const p = pkgLazyWrite(S2.mk, "upsert", ROW, undefined, P2); await new Promise(r => setTimeout(r, 5)); assert.equal(S2.reqs.length, 0);
  P2.p09b = true; P2.probed = true; done(); const r = await p; assert.equal(r.error, null); assert.equal(S2.reqs.length, 1);
});

test("الربط: upsert/insert/update على sermons تمر بالكتابة المؤجلة", () => {
  for (const op of ["upsert", "insert", "update"]) assert.match(M, new RegExp(`q\\.${op} = \\(r, o\\) => pkgLazyWrite\\(\\(\\) => _from\\("sermons"\\), "${op}", r, o, PKG\\);`));
});
