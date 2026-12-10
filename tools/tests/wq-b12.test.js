// B12-watheqa: منطق الخادم المفصول (يعمل في Edge وفي Node): توقيع HMAC ومنع الإعادة، استخراج نص Word/Excel بعلامات الصفحات،
// صفحات PDF الممسوحة، تنظيف عيّنة HTML من النصوص، وتطابق upload-check.js مع نسخته في Edge. بيانات اصطناعية فقط.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), zlib = require("node:zlib");
const ROOT = path.join(__dirname, "../..");
const X = require(path.join(ROOT, "vendor/xlsx@0.18.5/xlsx.full.min.js"));
const load = f => import(path.join(ROOT, "supabase/functions/_shared", f));

/* كاتب ZIP مضغوط (deflate، الطريقة 8) كما يصنعه Word */
function zip(parts){ const loc = [], cen = []; let off = 0;
  for (const [name, text] of parts) { const n = Buffer.from(name), raw = Buffer.from(text), d = zlib.deflateRawSync(raw), h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    loc.push(h, n, d); cen.push(c, n); off += 30 + n.length + d.length; }
  const cd = Buffer.concat(cen), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(parts.length, 8); e.writeUInt16LE(parts.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat([...loc, cd, e])); }

test("HMAC: توقيع صحيح يُقبل بأي من الرمزين (التدوير المزدوج)", async () => {
  const S = await load("wq_sig.ts"), body = JSON.stringify({ docs: [{ id: "1" }] }), ts = String(Date.now()), nonce = "abcdefghijklmnop1234";
  const sig = await S.signBody("NEXT-KEY-0123456789", ts, nonce, body);
  const r = await S.verifySig(["OLD-KEY-0123456789xx", "NEXT-KEY-0123456789"], { ts, nonce, sig }, body);
  assert.equal(r.ok, true); assert.equal(r.nonce, nonce);
});
test("HMAC: جسم معدّل أو رمز خاطئ أو طابع قديم أو nonce قصير يُرفض", async () => {
  const S = await load("wq_sig.ts"), body = '{"docs":[]}', now = Date.now(), ts = String(now), nonce = "abcdefghijklmnop1234", K = ["KEY-0123456789abcdef"];
  const sig = await S.signBody(K[0], ts, nonce, body);
  assert.deepEqual(await S.verifySig(K, { ts, nonce, sig }, body + " "), { ok: false, why: "sig" });
  assert.deepEqual(await S.verifySig(["OTHER-0123456789abcd"], { ts, nonce, sig }, body), { ok: false, why: "sig" });
  assert.deepEqual(await S.verifySig(K, { ts, nonce, sig }, body, now + 6 * 60_000), { ok: false, why: "skew" });
  assert.deepEqual(await S.verifySig(K, { ts, nonce: "short", sig }, body), { ok: false, why: "nonce" });
  assert.deepEqual(await S.verifySig(K, { ts, nonce, sig: null }, body), { ok: false, why: "missing" });
  assert.deepEqual(await S.verifySig([], { ts, nonce, sig }, body), { ok: false, why: "sig" });
});
test("HMAC: التوقيع لا يحوي الرمز والمقارنة لا تعتمد على الطول", async () => {
  const S = await load("wq_sig.ts"), sig = await S.signBody("SECRET-0123456789ab", "1", "n", "b");
  assert.match(sig, /^[0-9a-f]{64}$/); assert.ok(!sig.includes("SECRET"));
  assert.equal(S.sameHex("abc", "abcd"), false); assert.equal(S.sameHex(sig, sig), true);
});

test("Word: نص عربي بالفقرات والجداول وعلامات الصفحات", async () => {
  const T = await load("wq_text.ts");
  const xml = `<w:document><w:body><w:p><w:r><w:t>لا مانع من إقامة الدرس في مسجد الرحمن &amp; الجمعة</w:t></w:r></w:p>
    <w:tbl><w:tr><w:tc><w:p><w:r><w:t>الشيخ</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>محمد أحمد</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
    <w:p><w:r><w:br w:type="page"/><w:t>الصفحة الثانية: بشرط التنسيق</w:t></w:r></w:p></w:body></w:document>`;
  const t = await T.docxText(zip([["[Content_Types].xml", "<Types/>"], ["word/document.xml", xml]]));
  assert.match(t, /^\[صفحة 1\]\nلا مانع من إقامة الدرس في مسجد الرحمن & الجمعة/);
  assert.match(t, /الشيخ \| محمد أحمد/);
  assert.match(t, /\[صفحة 2\]\nالصفحة الثانية: بشرط التنسيق/);
});
test("Excel: كشف حقيقي (مكتبة xlsx) بالأوراق والخلايا النصية والرقمية", async () => {
  const T = await load("wq_text.ts"), wb = X.utils.book_new();
  X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([["الشيخ", "المسجد", "اليوم", "الساعة"], ["عبد الله خان", "مسجد النور", "الجمعة", 20]]), "الدروس");
  X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([["ملاحظات"], ["بشرط التنسيق مع الإمام"]]), "ملاحظات");
  const t = await T.xlsxText(new Uint8Array(X.write(wb, { type: "buffer", bookType: "xlsx" })));
  assert.match(t, /\[صفحة 1\] الدروس\nالشيخ \| المسجد \| اليوم \| الساعة\nعبد الله خان \| مسجد النور \| الجمعة \| 20/);
  assert.match(t, /\[صفحة 2\] ملاحظات\nملاحظات\nبشرط التنسيق مع الإمام/);
});
test("ZIP: ملف تالف يُرفض، وقنبلة ضغط تتوقف عند الحد", async () => {
  const T = await load("wq_text.ts");
  await assert.rejects(T.docxText(new Uint8Array([80, 75, 3, 4, 0, 0])), /zip/);
  const bomb = zip([["word/document.xml", "<w:t>" + "ا".repeat(12 * 1024 * 1024) + "</w:t>"]]);
  await assert.rejects(T.docxText(bomb), /too large/);
});
test("PDF: الصفحات بعلاماتها، والصفحة بلا نص تُعدّ ممسوحة (تذهب إلى OCR)", async () => {
  const T = await load("wq_text.ts");
  const r = T.pdfPagesText(["نفيدكم بأنه لا مانع من إقامة الدورة", "  ", "كشف الأسماء المرفق بالجدول التالي"]);
  assert.deepEqual(r.scanned, [2]);
  assert.match(r.text, /\[صفحة 1\]\nنفيدكم/); assert.match(r.text, /\[صفحة 3\]\nكشف/);
});
test("عيّنة HTML: لا يبقى أي نص ظاهر ولا قيمة حقل، وتبقى الأصناف والروابط", async () => {
  const T = await load("wq_text.ts");
  const s = T.sanitizeProbe(`<div class="att-box" title="محمد أحمد"><a href="/Files/Get?id=55" data-x="سر">كشف محمد أحمد.pdf</a><input value="12345678901"><script>var t="x"</script></div>`);
  assert.ok(!/محمد|كشف|12345678901|سر|var t/.test(s), s);
  assert.match(s, /class="att-box"/); assert.match(s, /href="\/Files\/Get\?id=55"/);
});
test("upload-check.js في Edge نسخة مطابقة حرفيًا لملف المتصفح والبوابة (لا نسختان مختلفتان)", () => {
  assert.equal(fs.readFileSync(path.join(ROOT, "supabase/functions/_shared/upload-check.js"), "utf8"), fs.readFileSync(path.join(ROOT, "upload-check.js"), "utf8"));
});
test("watheqa-ingest v15/v16: يكمل بالمسار القديم إن غابت B12، ولا يعيد نص خطأ قاعدة البيانات", () => {
  const src = fs.readFileSync(path.join(ROOT, "supabase/functions/watheqa-ingest/index.ts"), "utf8") + fs.readFileSync(path.join(ROOT, "supabase/functions/_shared/wq_ingest.ts"), "utf8");
  assert.match(src, /PGRST202/); assert.match(src, /mode === "primary"/); assert.match(src, /sanitizeProbe/);
  assert.ok(!/new Response\(String\(e\)/.test(src), "لا يُعاد String(e) للمتصل");
  assert.ok(!/console\.(log|error)\([^)]*(body|subj|docs)\b/.test(src), "لا يُسجَّل محتوى كتاب");
});

test("wq-att-text: نص upload-check.js مضمَّن كوحدة مستوردة ومطابق للأصل (لا Deno.readTextFile)", () => {
  const gen = fs.readFileSync(path.join(ROOT, "supabase/functions/_shared/upload_check_src.ts"), "utf8");
  const src = JSON.parse(gen.slice(gen.indexOf("UPCHK_SRC = ") + 12, gen.lastIndexOf(";")));
  assert.equal(src, fs.readFileSync(path.join(ROOT, "upload-check.js"), "utf8"));
  const fn = fs.readFileSync(path.join(ROOT, "supabase/functions/wq-att-text/index.ts"), "utf8");
  assert.ok(fn.includes('from "../_shared/upload_check_src.ts"') && !fn.includes("Deno.readTextFile"));
});
