// v260: قراءة sermons لا تعتمد على توقيت pkgProbe (قراءة قبل الفحص، أثناءه، فحص غامض، 09b أثناء الجلسة) مع الرجوع عند غياب عمود.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const M = fs.readFileSync(path.join(__dirname, "../../src/modules/add257.js"), "utf8");
const cut = (a, b) => M.slice(M.indexOf(a), M.indexOf(b));
const SR_COLS = (M.match(/const SR_COLS = "([^"]+)"/) || [])[1];
const { pkgLazyRead } = new Function("SR_COLS", cut("/*PKG-PURE*/", "/*/PKG-PURE*/") + cut("/*PKG-READ*/", "/*/PKG-READ*/") + "; return { pkgLazyRead };")(SR_COLS);

/* خادم اصطناعي: deny(cols) يعيد خطأ PostgREST أو null؛ يسجّل كل طلب مع سلسلة المرشحات */
function server(deny){
  const reqs = [];
  const mk = () => ({ select(c, o){ if (c == null) c = "*";   /* كافتراض supabase-js */ const q = { c, o, chain:[] };
    const b = { eq(k, v){ q.chain.push(["eq", k, v]); return b; }, order(k, x){ q.chain.push(["order", k, x]); return b; }, range(f, t){ q.chain.push(["range", f, t]); return b; },
      then(ok, no){ reqs.push(q); const e = deny(String(c)); return Promise.resolve(e ? { data:null, error:e } : { data:[{ id:1, cols:c }], error:null, count:1 }).then(ok, no); } };
    return b; } });
  return { mk, reqs };
}
const has = (c, col) => c === "*" || c.split(",").includes(col);
const after09b = c => has(c, "amount") ? { code:"42501", message:"permission denied for table sermons" } : null;

test("قراءة قبل probe بعد تطبيق 09b: تُعاد بالأعمدة الآمنة وتنجح ويُثبَّت p09b والمرشحات تُعاد كما هي", async () => {
  const S = server(after09b), PKG = { p09b:false, probed:false };
  const r = await pkgLazyRead(S.mk, "*", { count:"exact" }, PKG).eq("dept", "com_m").order("fri", { ascending:false }).range(0, 999);
  assert.equal(r.error, null); assert.equal(r.data[0].cols, SR_COLS); assert.equal(PKG.p09b, true);
  assert.deepEqual(S.reqs.map(q => q.c), ["*", SR_COLS]);
  assert.deepEqual(S.reqs[1].chain, [["eq", "dept", "com_m"], ["order", "fri", { ascending:false }], ["range", 0, 999]]);
  assert.deepEqual(S.reqs[1].o, { count:"exact" });
  const r2 = await pkgLazyRead(S.mk, "id,amount,fri", undefined, PKG);
  assert.equal(r2.data[0].cols, "id,fri"); assert.equal(S.reqs.length, 3, "بعد التثبيت طلب واحد بلا amount");
});

test("قراءة أثناء probe جارٍ: تنتظره فتخرج بطلب واحد آمن", async () => {
  const S = server(after09b), PKG = { p09b:false, probed:false };
  let done; PKG.ready = new Promise(r => { done = r; });
  const p = pkgLazyRead(S.mk, "*", undefined, PKG).order("fri");
  await new Promise(r => setTimeout(r, 5)); assert.equal(S.reqs.length, 0, "لا طلب قبل اكتمال الفحص");
  PKG.p09b = true; PKG.probed = true; done();
  const r = await p; assert.equal(r.error, null); assert.deepEqual(S.reqs.map(q => q.c), [SR_COLS]);
});

test("فحص غامض (انقطاع) ترك p09b=false والخادم مطبَّق عليه 09b: القراءة تصحّح نفسها", async () => {
  const S = server(after09b), PKG = { p09b:false, probed:true, ready:Promise.reject(new Error("net")) }; PKG.ready.catch(() => {});
  const r = await pkgLazyRead(S.mk, null, undefined, PKG);
  assert.equal(r.error, null); assert.equal(PKG.p09b, true);
});

test("قبل الحزمة: القراءة كما هي بطلب واحد ومعها amount", async () => {
  const S = server(() => null), PKG = { p09b:false, probed:true };
  const r = await pkgLazyRead(S.mk, "*", undefined, PKG);
  assert.equal(r.data[0].cols, "*"); assert.equal(S.reqs.length, 1); assert.equal(PKG.p09b, false);
});

test("الرجوع: الأعمدة الآمنة تُرفض لعمود غائب (42703) ⇒ الأعمدة الأصلية", async () => {
  const S = server(c => has(c, "dept") && c !== "*" ? { code:"42703", message:"column sermons.dept does not exist" } : null), PKG = { p09b:true, probed:true };
  const r = await pkgLazyRead(S.mk, "*", undefined, PKG);
  assert.equal(r.error, null); assert.equal(r.data[0].cols, "*"); assert.deepEqual(S.reqs.map(q => q.c), [SR_COLS, "*"]);
});

test("خطأ غير متعلق بالأعمدة لا يُعاد، والفشل المزدوج يعيد الخطأ الأصلي دون تثبيت p09b", async () => {
  const S = server(() => ({ code:"500", message:"خطأ خادم" })), PKG = { p09b:false, probed:true };
  const r = await pkgLazyRead(S.mk, "*", undefined, PKG); assert.equal(r.error.code, "500"); assert.equal(S.reqs.length, 1);
  const S2 = server(() => ({ code:"42501", message:"permission denied for table sermons" })), P2 = { p09b:false, probed:true };
  const r2 = await pkgLazyRead(S2.mk, "*", undefined, P2); assert.equal(r2.error.code, "42501"); assert.equal(S2.reqs.length, 2); assert.equal(P2.p09b, false);
});

test("الربط: sb.from(\"sermons\").select يمر بالقراءة المؤجلة، وpkgProbe يعرّض وعده PKG.ready", () => {
  assert.match(M, /if \(sel\) q\.select = \(c, o\) => pkgLazyRead\(\(\) => _from\("sermons"\), c, o, PKG\);/);
  assert.match(M, /PKG\.ready=execute\("reward_can_amount"\)/);
  assert.match(fs.readFileSync(path.join(__dirname, "../../src/modules/add81.js"), "utf8"), /void pkgProbe\(\);[^\n]*\n\s*await startUser\(session\);/);
});

test("من قال الخادم إنه غير مخوّل بالمبالغ لا تُطلب له، والجواب المتعذر وحده يُستكشف", async () => {
  const src = M.match(/function pkgProbe\(\)\{[\s\S]*?\n\}/)[0];
  const run = async (ans) => { const calls = [], PKG = { p09b:false }; const sb = { rpc: async f => { calls.push(f); return f === "reward_can_amount" ? ans : { error:{ code:"42501" } }; } };
    await new Function("PKG", "sb", src + "; return pkgProbe();")(PKG, sb); return [calls.length, PKG.canAmt, PKG.p09b, PKG.probed]; };
  assert.deepEqual(await run({ data:false }), [1, false, true, true]);
  assert.deepEqual(await run({ data:true }), [1, true, true, true]);
  assert.deepEqual(await run({ error:{ code:"PGRST202" } }), [2, null, true, true]);
});
