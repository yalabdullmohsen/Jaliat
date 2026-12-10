// watheqa-ingest v16 (B12q): ترويسات الجسر 2.8 (x-ts + x-nonce مع Bearer) تُقبل ويُرفض المكرر، وprimary بميزانية وقت.
// يحاكي مسار الطلب كاملًا: ترويسات sw.js الحقيقية ← userNonce (Edge) ← قيود wqx_ingest_raw (nonce: الصيغة، نافذة 300 ث، فريد) ← rawError ← الرد.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.join(__dirname, "..", "..");
const ING = () => import(path.join(ROOT, "supabase/functions/_shared/wq_ingest.ts"));
function bridgeHeaders() {
  const SW = fs.readFileSync(path.join(ROOT, "bridge/sw.js"), "utf8");
  const src = SW.split("\n").filter(l => /^const (wqNonce|wqIngestHeaders) =/.test(l)).join("\n");
  const ctx = { crypto: globalThis.crypto, Date }; vm.createContext(ctx); vm.runInContext(src + "\nthis.H = wqIngestHeaders;", ctx); return ctx.H;
}
// نسخة من قيود wqx_ingest_raw (B12_04) على الرقم الفريد، برسائل الخطأ نفسها ورمز 22023
function fakeDb() {
  const seen = new Set();
  return (nonce, ts, now = Date.now()) => {
    if (nonce == null) return { data: { new: 1 }, error: null };
    if (!/^[A-Za-z0-9_-]{16,80}$/.test(nonce)) return { data: null, error: { code: "22023", message: "wqx: nonce غير صالح" } };
    if (!ts || Math.abs(now - ts.getTime()) > 300_000) return { data: null, error: { code: "22023", message: "wqx: طابع زمني خارج النافذة" } };
    if (seen.has(nonce)) return { data: null, error: { code: "22023", message: "wqx: إعادة طلب مرفوضة" } };
    seen.add(nonce); return { data: { new: 1 }, error: null };
  };
}
async function serve(headers, db) { // مسار المستخدم في index.ts بعد التحقق من Bearer
  const { userNonce, rawError } = await ING();
  const h = { ts: headers["x-ts"] ?? null, nonce: headers["x-nonce"] ?? null };
  const who = { via: "user", ...userNonce(h) };
  const r1 = db(who.nonce ?? null, who.ts);
  if (r1.error) { const k = rawError(r1.error); if (k === "replay") return 409; return 200; } // no_b12/other: المسار القديم يكمل
  return 200;
}

test("الجسر 2.8: ترويساته (Bearer + x-ts + x-nonce) تُقبل ويُسجَّل الرقم الفريد والطابع", async () => {
  const { userNonce } = await ING();
  const h = bridgeHeaders()("tok", "anon");
  assert.match(h.Authorization, /^Bearer tok$/); assert.ok(!("x-sig" in h) && !("x-key" in h));
  const w = userNonce({ ts: h["x-ts"], nonce: h["x-nonce"] });
  assert.equal(w.nonce, h["x-nonce"]); assert.ok(Math.abs(w.ts.getTime() - Date.now()) < 5000);
  assert.equal(await serve(h, fakeDb()), 200);
});
test("الجسر 2.8: الطلب نفسه مكررًا يُرفض 409 (إعادة)، وطلب جديد بعده يُقبل", async () => {
  const H = bridgeHeaders(), db = fakeDb(), h = H("tok", "anon");
  assert.equal(await serve(h, db), 200);
  assert.equal(await serve(h, db), 409);
  assert.equal(await serve({ ...h }, db), 409);
  assert.equal(await serve(H("tok", "anon"), db), 200);
});
test("الجسر 2.8: طابع قديم يُرفض في القاعدة (22023) فيُعامَل كخطأ آخر لا كإعادة، والجسر القديم بلا nonce يُقبل", async () => {
  const { rawError, userNonce } = await ING();
  const h = bridgeHeaders()("tok", "anon", Date.now() - 600_000), db = fakeDb();
  const w = userNonce({ ts: h["x-ts"], nonce: h["x-nonce"] });
  const r = db(w.nonce, w.ts); assert.equal(r.error.code, "22023"); assert.equal(rawError(r.error), "replay"); // «طابع» ضمن نمط الرفض: 409
  assert.deepEqual(userNonce({ ts: null, nonce: null }), {});
  assert.deepEqual(userNonce({ ts: String(Date.now()), nonce: "short" }), {});
  assert.equal(await serve({ Authorization: "Bearer x" }, db), 200);
});
test("rawError: غياب B12 = no_b12، وغيره لا يوقف المسار القديم", async () => {
  const { rawError } = await ING();
  assert.equal(rawError({ code: "PGRST202" }), "no_b12"); assert.equal(rawError({ code: "42883" }), "no_b12");
  assert.equal(rawError({ code: "22023", message: "wqx: إعادة طلب مرفوضة" }), "replay");
  assert.equal(rawError({ code: "57014", message: "canceling statement" }), "other");
});
test("primary: دفعات صغيرة بميزانية وقت، والبقية لـ pg_cron (لا wqx_process(500))", async () => {
  const { runPrimary, PRIMARY_BATCH } = await ING();
  let t = 0, q = 500; const calls = [];
  const rpc = async (l) => { calls.push(l); const n = Math.min(l, q); q -= n; t += n * 250; return { data: { taken: n, done: n, ms: n * 250 }, error: null }; }; // 250 مث/كتاب (أسوأ من قبل B12q)
  const s = await runPrimary(rpc, { now: () => t });
  assert.ok(calls.every(l => l === PRIMARY_BATCH)); assert.ok(t <= 15_000, `المدة ${t}`); assert.equal(s.more, true); assert.ok(q > 0);
  t = 0; q = 7; calls.length = 0;
  const s2 = await runPrimary(rpc, { now: () => t }); assert.equal(s2.done, 7); assert.equal(s2.more, false); assert.equal(calls.length, 1);
  const s3 = await runPrimary(async () => ({ data: { busy: true }, error: null })); assert.equal(s3.busy, true); assert.equal(s3.calls, 1);
  const s4 = await runPrimary(async () => ({ data: null, error: { code: "57014" } })); assert.equal(s4.error, "57014");
  const src = fs.readFileSync(path.join(ROOT, "supabase/functions/watheqa-ingest/index.ts"), "utf8");
  assert.ok(!/p_limit:\s*500/.test(src) && /runPrimary\(/.test(src));
});
test("watheqa-ingest: كل ملف تقرؤه الدالة مستورد (لا Deno.readTextFile ولا قراءة قرص)", () => {
  const dir = path.join(ROOT, "supabase/functions");
  const files = ["watheqa-ingest/index.ts", "_shared/wq_sig.ts", "_shared/wq_text.ts", "_shared/wq_ingest.ts"];
  for (const f of files) assert.ok(!/Deno\.(readTextFile|readFile|open)|fs\.read/.test(fs.readFileSync(path.join(dir, f), "utf8")), f);
  const imp = [...fs.readFileSync(path.join(dir, "watheqa-ingest/index.ts"), "utf8").matchAll(/from "\.\.\/_shared\/([^"]+)"/g)].map(m => m[1]).sort();
  assert.deepEqual(imp, ["wq_ingest.ts", "wq_sig.ts", "wq_text.ts"]);
});

// v17 (جسر 3.0): رد 409 بوقت الخادم، وrequire_user_sig يرفض مسار الجلسة بلا توقيع
test("v17: userSigOk مقبول بلا علَم، ومرفوض بلا x-ts/x-nonce متى فُعّل require_user_sig", async () => {
  const { userSigOk, userNonce } = await ING();
  const signed = userNonce({ ts: String(Date.now()), nonce: "a".repeat(48) }), bare = userNonce({ ts: null, nonce: null });
  assert.equal(userSigOk({}, bare), true); assert.equal(userSigOk(null, bare), true); assert.equal(userSigOk({ require_user_sig: "true" }, bare), true, "القيمة المنطقية true فقط");
  assert.equal(userSigOk({ require_user_sig: true }, bare), false);
  assert.equal(userSigOk({ require_user_sig: true }, userNonce({ ts: null, nonce: "a".repeat(48) })), false, "رقم بلا طابع = بلا توقيع");
  assert.equal(userSigOk({ require_user_sig: true }, signed), true);
});
test("v17: رد 409 يحمل وقت الخادم ورمزًا عامًا بلا تفاصيل", async () => {
  const { replayBody } = await ING();
  const r = replayBody("abcd1234", 1765370000000);
  assert.deepEqual(r, { ok: false, error: "replay", ref: "abcd1234", now: 1765370000000 });
  const IDX = fs.readFileSync(path.join(ROOT, "supabase/functions/watheqa-ingest/index.ts"), "utf8");
  assert.match(IDX, /if \(k === "replay"\) return json\(replayBody\(/); assert.match(IDX, /if \(!userSigOk\(await wqxCfg\(\), n\)\) return null;/);
});
