// v264: فحص المرفقات قبل الرفع (upload-check.js): الحجم، التوقيع السحري، ZIP حقيقي لـdocx/xlsx، رفض الماكرو، ومطابقة الامتداد والنوع للمحتوى.
// الملفات النموذجية تُولَّد هنا (ZIP مخزَّن بلا ضغط يكتبه الاختبار، وملف xlsx/xlsm حقيقي مضغوط من مكتبة xlsx المحلية).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const U = require(path.join(ROOT, "upload-check.js")), X = require(path.join(ROOT, "vendor/xlsx@0.18.5/xlsx.full.min.js"));

/* كاتب ZIP بسيط (طريقة التخزين 0) */
function zip(parts){ const enc = s => Buffer.from(s, "utf8"), loc = [], cen = []; let off = 0;
  for (const [name, text] of parts) { const n = enc(name), d = enc(text), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    loc.push(h, n, d); cen.push(c, n); off += 30 + n.length + d.length; }
  const cd = Buffer.concat(cen), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(parts.length, 8); e.writeUInt16LE(parts.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...loc, cd, e]); }
const CT = main => `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="bin" ContentType="application/vnd.ms-office.vbaProject"/><Override PartName="/word/document.xml" ContentType="${main}"/></Types>`;
const W_MAIN = "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml", W_MACRO = "application/vnd.ms-word.document.macroEnabled.main+xml";
const docx = zip([["[Content_Types].xml", CT(W_MAIN)], ["word/document.xml", "<w:document/>"]]);
const docxVba = zip([["[Content_Types].xml", CT(W_MAIN)], ["word/document.xml", "<w:document/>"], ["word/vbaProject.bin", "VBA"]]);
const docmAsDocx = zip([["[Content_Types].xml", CT(W_MACRO)], ["word/document.xml", "<w:document/>"]]);
const wb = (() => { const b = X.utils.book_new(); X.utils.book_append_sheet(b, X.utils.aoa_to_sheet([["الاسم"], ["اختبار"]]), "ورقة"); return b; })();
const xlsx = X.write(wb, { type:"buffer", bookType:"xlsx", compression:true }), xlsm = X.write(wb, { type:"buffer", bookType:"xlsm", compression:true });
const PNG = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0]), JPG = Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, 0x4A, 0x46]);
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")]), HEIC = Buffer.concat([Buffer.alloc(3), Buffer.from([0x18]), Buffer.from("ftypheic"), Buffer.alloc(8)]);
const PDF = Buffer.from("%PDF-1.7\n%âãÏÓ\n1 0 obj\n");
const F = (buf, name, type) => new File([buf], name, { type:type || "" });
const chk = (f, o) => U.check(f, { strict:true, ...o });

test("docx وxlsx سليمان يُقبلان (ZIP مخزَّن ومضغوط)", async () => {
  assert.deepEqual(await chk(F(docx, "كتاب.docx", U.DOCX)), { ok:true, kind:"docx", msg:"" });
  assert.equal((await chk(F(docx, "كتاب.docx"))).ok, true, "نوع معلن فارغ (بعض المتصفحات)");
  assert.deepEqual(await chk(F(xlsx, "كشف.xlsx", U.XLSX)), { ok:true, kind:"xlsx", msg:"" });
  assert.ok(U.zipList(xlsx).some(e => e.method === 8), "ملف المكتبة مضغوط فعلًا: يُقرأ جدول الأنواع بعد فك الضغط");
});

test("الماكرو مرفوض: امتداد docm/xlsm، وvbaProject.bin داخل docx، ونوع macroEnabled بامتداد docx/xlsx", async () => {
  for (const [f, re] of [[F(docx, "a.docm"), /الماكرو/], [F(xlsx, "a.xlsm"), /الماكرو/], [F(docxVba, "a.docx", U.DOCX), /يحتوي ماكرو/], [F(docmAsDocx, "a.docx", U.DOCX), /macroEnabled/], [F(xlsm, "a.xlsx", U.XLSX), /macroEnabled/],
    [F(docx, "a.docx", "application/vnd.ms-word.document.macroEnabled.12"), /الماكرو/]]) {
    const r = await chk(f); assert.equal(r.ok, false, f.name); assert.match(r.msg, re); assert.match(r.msg, /[؀-ۿ]/); }
  assert.equal((await U.check(F(docx, "a.docm"), { strict:false })).ok, false, "الماكرو مرفوض حتى في المسارات غير الصارمة");
});

test("الامتداد والنوع يطابقان المحتوى: html بامتداد docx، PDF مزيف، صورة بامتداد آخر، Office قديم", async () => {
  const bad = async (f, re, code) => { const r = await chk(f); assert.equal(r.ok, false, f.name); assert.match(r.msg, re, r.msg); if (code) assert.equal(r.code, code, f.name); };
  await bad(F("<html><body>x</body></html>", "كتاب.docx", U.DOCX), /ليس مستند Word \(docx\) صالحًا/);
  await bad(F("hello, not a pdf", "a.pdf", "application/pdf"), /ليس ملف PDF صالحًا/);
  await bad(F(docx, "a.pdf", "application/pdf"), /مستند Office وليس ملف PDF/);
  await bad(F(PNG, "a.jpg", "image/jpeg"), /صورة PNG وامتداده أو نوعه صورة JPEG/);
  await bad(F(PNG, "a.png", "image/jpeg"), /لا يطابق نوعه المعلن/);
  await bad(F(xlsx, "a.docx", U.DOCX), /جدول Excel وامتداده docx/);
  await bad(F(zip([["a.txt", "x"]]), "a.docx"), /جدول المحتويات/);
  await bad(F(Buffer.from([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1, 0, 0]), "a.docx"), /صيغة Office قديمة أو ملف محمي/);
  await bad(F("x", "a.doc", "application/msword"), /Office قديمة/);
  await bad(F("x", "a.exe"), /غير مسموح/, "type");
  await bad(F("", "a.pdf", "application/pdf"), /فارغ/, "empty");
  await bad(F("hello", "b.pdf", "application/pdf"), /ليس ملف PDF/, "mismatch");
  assert.equal((await chk(F(docxVba, "a.docx"))).code, "macro"); assert.equal((await chk(F(Buffer.alloc(U.MAX_DOC + 1, 1), "a.png"))).code, "size");
});

test("الصور وPDF بتوقيعها السحري تُقبل", async () => {
  for (const [b, n, t, k] of [[JPG, "a.jpg", "image/jpeg", "jpeg"], [JPG, "a.JPEG", "", "jpeg"], [PNG, "a.png", "image/png", "png"], [WEBP, "a.webp", "image/webp", "webp"], [HEIC, "a.heic", "image/heic", "heic"], [HEIC, "a.HEIC", "", "heic"], [PDF, "a.pdf", "application/pdf", "pdf"]])
    assert.deepEqual(await chk(F(b, n, t)), { ok:true, kind:k, msg:"" }, n);
  assert.deepEqual(await chk(new Blob([JPG], { type:"image/jpeg" }), { name:"rid/1.jpg", type:"image/jpeg" }), { ok:true, kind:"jpeg", msg:"" }, "مسار المخزن بعد ضغط الصورة");
});

test("الحجم: 10 ميغابايت للمستندات والصور وPDF، و50 للصوت والفيديو", async () => {
  const big = (n, head) => { const b = Buffer.alloc(n); head.copy(b); return b; };
  assert.match((await chk(F(big(U.MAX_DOC + 1, PDF), "a.pdf", "application/pdf"))).msg, /أكبر من 10 ميغابايت/);
  assert.equal((await chk(F(big(U.MAX_DOC, PDF), "a.pdf", "application/pdf"))).ok, true);
  assert.match((await chk(F(big(U.MAX_DOC + 1, JPG), "a.jpg", "image/jpeg"))).msg, /أكبر من 10 ميغابايت/);
  assert.equal((await chk(F(Buffer.alloc(U.MAX_DOC + 1, 1), "تسجيل.webm", "audio/webm;codecs=opus"))).ok, true, "الصوت حتى 50");
  assert.match((await chk(F(Buffer.alloc(U.MAX_AV + 1, 1), "a.mp4", "video/mp4"))).msg, /أكبر من 50 ميغابايت/);
  assert.equal(U.MAX_DOC, 10 * 1024 * 1024); assert.equal(U.MAX_AV, 50 * 1024 * 1024);
});

test("غير الصارم: الأنواع غير المعروفة تمر دون فحص (تُقرأ على الجهاز)، والمعروفة تُفحص", async () => {
  assert.equal((await U.check(F("a,b", "a.csv", "text/csv"), {})).skipped, true);
  assert.equal((await U.check(F("<html>", "a.docx"), {})).ok, false);
  const r = await U.checkAll([F(PDF, "ok.pdf", "application/pdf"), F("x", "bad.pdf", "application/pdf"), F(docx, "m.docm")], { strict:true });
  assert.deepEqual(r.ok.map(f => f.name), ["ok.pdf"]); assert.equal(r.bad.length, 2); assert.ok(r.bad.every(b => b.msg));
});

test("الربط: النظام (طبقتان) والبوابة يمران بالفاحص، وبلا مكتبة خارجية", () => {
  const m = fs.readFileSync(path.join(ROOT, "src/modules/add264.js"), "utf8"), p = fs.readFileSync(path.join(ROOT, "portal.html"), "utf8"), lib = fs.readFileSync(path.join(ROOT, "upload-check.js"), "utf8");
  assert.match(m, /window\.addEventListener\("change", ev => \{[\s\S]*ev\.stopImmediatePropagation\(\);/);
  assert.match(m, /sb\.storage\.from = function\(bucket\)[\s\S]*UPCHK\.check\(body, \{ name:String\(path \|\| ""\), type:\(opt && opt\.contentType\) \|\| body\.type \|\| "", strict:true \}\)/);
  assert.match(m, /if \(!\(await upReady\(\)\)\) \{ toast\(UP_OFF\); return \{ data:null, error:/, "تعذّر الفاحص ⇒ لا رفع");
  assert.ok(p.indexOf('src="upload-check.js') > 0 && p.indexOf('src="upload-check.js') < p.indexOf("UPCHK.check(f0,{strict:true})"));
  assert.ok(p.indexOf("UPCHK.check(f0,{strict:true})") < p.indexOf("await fetch(FN,"), "الفحص قبل الرفع");
  assert.match(p, /if\(!await\(rdy\|\|\(rdy=upLoad\(\)\)\)\)\{bad\([^)]*\);continue\}\s*\{const c=await UPCHK\.check/, "تعذّر الفاحص في البوابة ⇒ لا رفع");
  for (const k of ["تعذّر رفع الملف، أعد المحاولة", "الملف يحتوي ماكرو، والمرفقات بماكرو مرفوضة", "محتوى الملف لا يطابق امتداده أو نوعه، فلم يُقبل", "الملف فارغ"]) { assert.ok(p.includes(`bad("${k}")`), k);
    for (const l of fs.readdirSync(path.join(ROOT, "portal-i18n"))) assert.ok(JSON.parse(fs.readFileSync(path.join(ROOT, "portal-i18n", l), "utf8"))[k], l + ": " + k); }
  assert.doesNotMatch(lib.replace(/\/\*[\s\S]*?\*\//g, ""), /https?:\/\/(?!schemas\.)|import\s|require\(/, "لا مكتبة ولا عنوان خارجي");
});

test("missing attachment is reported as empty rather than throwing", async () => {
  for (const file of [null, undefined]) {
    const r = await U.check(file, {strict:true});
    assert.equal(r.ok,false); assert.equal(r.code,"empty");
    const batch = await U.checkAll([file], {strict:true});
    assert.equal(batch.ok.length,0); assert.equal(batch.bad.length,1);
  }
});
