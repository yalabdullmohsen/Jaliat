// الجسر 2.8 والتوقيع (B12 م4): طلبات watheqa-ingest من الجسر تحمل x-ts وx-nonce بلا رمز مشترك ولا x-sig،
// ومرسل الرمز المشترك يوقّع بما تتحقق منه wq_sig.ts فعلًا.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), zlib = require("node:zlib");
const ROOT = path.join(__dirname, "..", "..");
const SW = fs.readFileSync(path.join(ROOT, "bridge/sw.js"), "utf8");
const sig = () => import(path.join(ROOT, "supabase/functions/_shared/wq_sig.ts"));
const signer = () => import(path.join(ROOT, "tools/wq-signed-post.mjs"));
function hdr() { // يقتطع الدالتين من sw.js ويشغّلهما في سياق معزول بـ Web Crypto
  const src = SW.split("\n").filter(l => /^const (wqNonce|wqIngestHeaders) =/.test(l)).join("\n");
  assert.equal(src.split("\n").length, 2, "الدالتان موجودتان في sw.js");
  const ctx = { crypto: globalThis.crypto, Date }; vm.createContext(ctx); vm.runInContext(src + "\nthis.H = wqIngestHeaders;", ctx); return ctx.H;
}

test("الجسر: x-ts وx-nonce بصيغة يقبلها الخادم، بلا x-sig ولا x-key", async () => {
  const S = await sig(), H = hdr(), now = Date.now(), h = H("JWT", "ANON", now);
  assert.equal(h.Authorization, "Bearer JWT"); assert.equal(h.apikey, "ANON");
  assert.equal(h["x-ts"], String(now)); assert.match(h["x-nonce"], S.NONCE_RE);
  assert.ok(!("x-sig" in h) && !("x-key" in h), "x-sig يحوّل الطلب لمسار الرمز المشترك");
  // كما يقرؤها caller() في watheqa-ingest (المسار بجلسة المستخدم)
  const t = new Date(/^\d+$/.test(h["x-ts"]) ? +h["x-ts"] : Date.parse(h["x-ts"]));
  assert.ok(Math.abs(Date.now() - t.getTime()) < S.MAX_SKEW_MS);
});
test("الجسر: الرقم الفريد لا يتكرر (5000 طلب)", () => {
  const H = hdr(), seen = new Set(); for (let i = 0; i < 5000; i++) seen.add(H("t", "a")["x-nonce"]); assert.equal(seen.size, 5000);
});
test("الجسر: طلب الإرسال إلى watheqa-ingest يستعمل الترويسات الموقّعة دائمًا، و409 يعاد مرة واحدة بطابع مصحَّح لا بلا توقيع", () => {
  // 3.0: الإرسال عبر ingestPost ← postRetry بترويسات جديدة لكل محاولة، وإلى INGEST الثابت (لا رابط من الصفحة)
  assert.match(SW, /const r = await postRetry\(INGEST, \(\) => wqIngestHeaders\(s\.job\.token, s\.job\.anon, Date\.now\(\) \+ skew\), payload\);/);
  assert.doesNotMatch(SW, /delete h\["x-ts"\]|delete h\["x-nonce"\]/, "لا إعادة بلا توقيع");
  assert.equal((SW.match(/Bearer \$\{s\.job\.token\}/g) || []).length, 1, "رفع المرفقات فقط؛ الكتب عبر wqIngestHeaders");
  assert.doesNotMatch(SW.split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n"), /x-sig|x-key|watheqa_ingest/, "لا رمز مشترك في كود الجسر");
});
test("الإصدار 3.0.2 في manifest وpage.js، وZIP التوزيع يطابق مجلد bridge", () => {
  assert.equal(JSON.parse(fs.readFileSync(path.join(ROOT, "bridge/manifest.json"), "utf8")).version, "3.0.2");
  assert.match(fs.readFileSync(path.join(ROOT, "bridge/page.js"), "utf8"), /copilotBridgeV = "3\.0\.2"/);
  const z = fs.readFileSync(path.join(ROOT, "jaliyat-copilot.zip"));
  for (const f of ["sw.js", "manifest.json", "page.js", "wq.js", "upload-check.js", "sched.js"]) { // يقرأ مدخلات ZIP المحلية مباشرة
    const name = Buffer.from("jaliyat-copilot/" + f); let i = z.indexOf(name), found = false;
    while (i > 0) { if (z.readUInt32LE(i - 30) === 0x04034b50) { const h = i - 30, m = z.readUInt16LE(h + 8), cs = z.readUInt32LE(h + 18), nl = z.readUInt16LE(h + 26), xl = z.readUInt16LE(h + 28);
        const data = z.subarray(h + 30 + nl + xl, h + 30 + nl + xl + cs), out = m === 8 ? zlib.inflateRawSync(data) : data;
        assert.equal(out.toString("utf8"), fs.readFileSync(path.join(ROOT, "bridge", f), "utf8"), f + " في ZIP"); found = true; break; }
      i = z.indexOf(name, i + 1); }
    assert.ok(found, f + " موجود في ZIP");
  }
  assert.equal(z.indexOf(Buffer.from("jaliyat-copilot/copilot.js")), -1, "copilot.js ليس في ZIP");
});
test("مرسل الرمز المشترك: التوقيع يجتاز verifySig، ويُرفض بمفتاح أو جسم أو طابع مختلف", async () => {
  const S = await sig(), { signedHeaders } = await signer(), K = "KEY-0123456789abcdef", body = JSON.stringify({ docs: [{ id: "7820102" }] });
  const h = signedHeaders(K, body), v = await S.verifySig([K, "OTHER-0123456789abcd"], { ts: h["x-ts"], nonce: h["x-nonce"], sig: h["x-sig"] }, body);
  assert.equal(v.ok, true); assert.ok(!("x-key" in h));
  assert.equal((await S.verifySig(["WRONG-0123456789abcd"], { ts: h["x-ts"], nonce: h["x-nonce"], sig: h["x-sig"] }, body)).ok, false);
  assert.equal((await S.verifySig([K], { ts: h["x-ts"], nonce: h["x-nonce"], sig: h["x-sig"] }, body + " ")).ok, false);
  const old = signedHeaders(K, body, Date.now() - 10 * 60_000);
  assert.deepEqual(await S.verifySig([K], { ts: old["x-ts"], nonce: old["x-nonce"], sig: old["x-sig"] }, body), { ok: false, why: "skew" });
  assert.throws(() => signedHeaders("short", body));
});
