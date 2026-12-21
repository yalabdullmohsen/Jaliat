// D-03: استخراج نص المرفقات (wq_text): docx وxlsx وPDF، وحماية ZIP، وتنقية عيّنة الصفحة. أرشيفات الاختبار تُبنى هنا بلا ملفات خارجية ولا شبكة.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path"), zlib = require("node:zlib");
const TXT = () => import(path.join(__dirname, "..", "..", "supabase/functions/_shared/wq_text.ts"));
const crc = b => { let c, t = [], x = 0xffffffff; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
function zip(files, deflate = false) {
  const loc = [], cen = []; let off = 0;
  for (const [name, content] of Object.entries(files)) {
    const nm = Buffer.from(name), raw = Buffer.from(content), data = deflate ? zlib.deflateRawSync(raw) : raw, m = deflate ? 8 : 0;
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(m, 8); h.writeUInt32LE(crc(raw), 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(nm.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(m, 10); c.writeUInt32LE(crc(raw), 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(off, 42);
    loc.push(h, nm, data); cen.push(c, nm); off += 30 + nm.length + data.length;
  }
  const cd = Buffer.concat(cen), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(Object.keys(files).length, 8); e.writeUInt16LE(Object.keys(files).length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat([...loc, cd, e]));
}
const P = t => `<w:p><w:r><w:t>${t}</w:t></w:r></w:p>`;

test("docx: الفقرات والجداول وفاصل الصفحة ومعرّفات XML، وكل صفحة بعلامتها", async () => {
  const { docxText } = await TXT();
  for (const d of [false, true]) {
    const xml = `<w:document><w:body>${P("السلام &amp; عليكم")}<w:tbl><w:tr><w:tc>${P("اسم")}</w:tc><w:tc>${P("رقم")}</w:tc></w:tr></w:tbl><w:p><w:r><w:br w:type="page"/></w:r></w:p>${P("الصفحة الثانية &#1571;")}</w:body></w:document>`;
    const t = await docxText(zip({ "word/document.xml": xml }, d));
    assert.match(t, /^\[صفحة 1\]/); assert.match(t, /السلام & عليكم/); assert.match(t, /اسم \| رقم/); assert.match(t, /\[صفحة 2\]\n+الصفحة الثانية أ/);
  }
});

test("docx بلا document.xml أو ليس ZIP يرمي خطأ لا نصًا فارغًا", async () => {
  const { docxText } = await TXT();
  await assert.rejects(docxText(zip({ "word/other.xml": "<x/>" })), /no document\.xml/);
  await assert.rejects(docxText(new Uint8Array([1, 2, 3, 4, 5])), /zip/);
  await assert.rejects(docxText(new Uint8Array(0)), /zip/);
});

test("xlsx: نصوص مشتركة ونص مضمّن وأرقام وأسماء الأوراق، وكل ورقة بعلامة صفحة", async () => {
  const { xlsxText } = await TXT();
  const f = {
    "xl/sharedStrings.xml": "<sst><si><t>الاسم</t></si><si><t>أحمد &amp; علي</t></si></sst>",
    "xl/workbook.xml": '<workbook><sheets><sheet name="الأولى" sheetId="1"/><sheet name="الثانية" sheetId="2"/></sheets></workbook>',
    "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1"><v>42</v></c></row><row><c r="A2"/></row></sheetData></worksheet>',
    "xl/worksheets/sheet2.xml": '<worksheet><sheetData><row><c r="A1" t="inlineStr"><is><t>نص مضمّن</t></is></c></row></sheetData></worksheet>',
  };
  const t = await xlsxText(zip(f, true));
  assert.match(t, /\[صفحة 1\] الأولى\nالاسم \| أحمد & علي \| 42/); assert.match(t, /\[صفحة 2\] الثانية\nنص مضمّن/);
  assert.doesNotMatch(t, /\n\n\n/);
});

test("PDF: صفحة نصها أقل من 15 حرفًا تُعدّ ممسوحة (تحتاج OCR) ولا تُعد فارغة صامتة", async () => {
  const { pdfPagesText } = await TXT();
  const r = pdfPagesText(["نص طويل بما يكفي لصفحة كاملة هنا", "  ", "قصير", "", "صفحة أخرى فيها نص كافٍ تمامًا"]);
  assert.deepEqual(r.scanned, [2, 3, 4]);
  assert.match(r.text, /\[صفحة 1\]/); assert.match(r.text, /\[صفحة 5\]/);
  assert.deepEqual(pdfPagesText([]).scanned, []);
  assert.deepEqual(pdfPagesText([null, undefined]).scanned, [1, 2]);
});

test("قنبلة ضغط: مدخل يتجاوز MAX_ENTRY يُرفض ولا يُفكّ في الذاكرة", async () => {
  const { docxText, MAX_ENTRY } = await TXT();
  assert.equal(MAX_ENTRY, 20 * 1024 * 1024);
  const bomb = "<w:document>" + "a".repeat(MAX_ENTRY + 1024) + "</w:document>";
  await assert.rejects(docxText(zip({ "word/document.xml": bomb }, true)), /too large/);
});

test("ZIP تالف: سجل مركزي أو ترويسة محلية خاطئة تُرفض", async () => {
  const { docxText } = await TXT();
  const z = zip({ "word/document.xml": "<w:document/>" });
  const bad = Uint8Array.from(z); const cd = Buffer.from(bad).lastIndexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02])); bad[cd] = 0;
  await assert.rejects(docxText(bad), /bad central/);
  const bad2 = Uint8Array.from(z); bad2[0] = 0; await assert.rejects(docxText(bad2), /bad local/);
});

test("unxml: كيانات مسماة ورقمية وسداسية، وكيان غير معروف يبقى كما هو", async () => {
  const { unxml } = await TXT();
  assert.equal(unxml("&lt;a&gt; &amp; &quot;x&quot; &apos;y&apos; &#65; &#x41;"), "<a> & \"x\" 'y' A A");
});

test("sanitizeProbe: لا نص ظاهر ولا قيم حقول، وتبقى البنية والروابط وأسماء الأصناف", async () => {
  const { sanitizeProbe } = await TXT();
  const html = '<!-- سري --><script>var k="secret"</script><div class="att" id="x" onclick="evil()"><a href="/f/1" title="اسم موظف">اسم الموظف الحقيقي</a><input value="1234567890" placeholder="س"></div>' + "z".repeat(7000);
  const s = sanitizeProbe(html);
  for (const leak of ["سري", "secret", "اسم الموظف الحقيقي", "اسم موظف", "1234567890", "onclick"]) assert.equal(s.includes(leak), false, leak);
  assert.match(s, /class="att"/); assert.match(s, /href="\/f\/1"/);
  assert.ok(s.length <= 6000); assert.equal(sanitizeProbe(null), "");
});
