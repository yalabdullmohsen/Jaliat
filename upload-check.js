/* upload-check.js (v264): فحص المرفقات قبل الرفع، مشترك بين النظام (src/modules/add264.js) والبوابة (portal.html). بلا مكتبات خارجية.
   القاعدة: (1) الحجم: 10 ميغابايت للمستندات والصور وPDF، و50 للصوت والفيديو. (2) docx/xlsx: ملف ZIP حقيقي فيه [Content_Types].xml والجزء الرئيس،
   ويُرفض إن حوى ماكرو (vbaProject.bin أو نوع macroEnabled) أو كان امتداده من أنواع الماكرو. (3) PDF يبدأ بـ %PDF-، والصور بتوقيعها (JPEG/PNG/WebP/HEIC).
   (4) الامتداد والنوع المعلن يطابقان المحتوى. (5) رسالة عربية واضحة عند الرفض.
   الاستعمال: await UPCHK.check(file, { name, type, strict }) ⇒ { ok, kind, msg } ومع الرفض code (size، macro، type، empty، mismatch) لواجهة مترجمة. strict=true: قائمة السماح فقط (مخزن requests)؛
   strict=false: الأنواع غير المعروفة تمر دون فحص (لمسارات تقرأ الملف على الجهاز ولا ترفعه). */
var UPCHK = (() => {
  const MB = 1024 * 1024, MAX_DOC = 10 * MB, MAX_AV = 50 * MB;
  const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document", XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const EXT = { jpg:"jpeg", jpeg:"jpeg", jfif:"jpeg", png:"png", webp:"webp", heic:"heic", heif:"heic", pdf:"pdf", docx:"docx", xlsx:"xlsx",
    webm:"av", ogg:"av", oga:"av", m4a:"av", aac:"av", mp3:"av", wav:"av", mp4:"av", mov:"av" };
  const MIME = { "image/jpeg":"jpeg", "image/jpg":"jpeg", "image/pjpeg":"jpeg", "image/png":"png", "image/webp":"webp", "image/heic":"heic", "image/heif":"heic",
    "application/pdf":"pdf", [DOCX]:"docx", [XLSX]:"xlsx" };
  const MACRO_EXT = /^(docm|dotm|xlsm|xltm|xlsb|xlam|pptm|potm|ppsm|ppam|sldm)$/, LEGACY_EXT = /^(doc|dot|xls|xlt|ppt|pptx|rtf)$/;
  const NAMES = { jpeg:"صورة JPEG", png:"صورة PNG", webp:"صورة WebP", heic:"صورة HEIC", pdf:"ملف PDF", docx:"مستند Word (docx)", xlsx:"جدول Excel (xlsx)", av:"ملف صوت أو فيديو" };
  const ALLOWED = "المسموح: صور (JPEG، PNG، WebP، HEIC)، PDF، Word بصيغة docx، Excel بصيغة xlsx، وتسجيلات الصوت والفيديو";
  const extOf = n => { const m = /\.([a-z0-9]{1,8})$/i.exec(String(n || "")); return m ? m[1].toLowerCase() : ""; };
  const mimeOf = t => String(t || "").split(";")[0].trim().toLowerCase();
  const kindOfMime = t => MIME[t] || (/^(audio|video)\//.test(t) ? "av" : "");
  const u8 = b => b instanceof Uint8Array ? b : new Uint8Array(b);
  const ascii = (b, o, n) => { let s = ""; for (let i = o; i < o + n && i < b.length; i++) s += String.fromCharCode(b[i]); return s; };
  const u16 = (b, o) => b[o] | (b[o + 1] << 8), u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
  /* التوقيع السحري من أول البايتات */
  function sniff(bytes){ const b = u8(bytes);
    if (b.length >= 3 && b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return "jpeg";
    if (b.length >= 8 && b[0] === 0x89 && ascii(b, 1, 3) === "PNG" && b[4] === 0x0D && b[5] === 0x0A && b[6] === 0x1A && b[7] === 0x0A) return "png";
    if (b.length >= 12 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "webp";
    if (b.length >= 12 && ascii(b, 4, 4) === "ftyp" && /^(heic|heix|hevc|hevx|heim|heis|hevm|hevs|mif1|msf1)$/.test(ascii(b, 8, 4))) return "heic";
    if (b.length >= 5 && ascii(b, 0, 5) === "%PDF-") return "pdf";
    if (b.length >= 4 && b[0] === 0x50 && b[1] === 0x4B && b[2] === 0x03 && b[3] === 0x04) return "zip";
    if (b.length >= 8 && b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0) return "ole";   /* Office القديم أو ملف مشفّر بكلمة مرور */
    return ""; }
  /* قارئ بسيط لدليل ZIP المركزي: أسماء الأجزاء ومواضعها (بلا فك ضغط). يعيد null إن لم يكن ZIP سليمًا */
  function zipList(bytes){ const b = u8(bytes); if (b.length < 22 || sniff(b) !== "zip") return null;
    let e = -1; for (let i = b.length - 22, stop = Math.max(0, b.length - 22 - 65535); i >= stop; i--) if (u32(b, i) === 0x06054b50) { e = i; break; }
    if (e < 0) return null;
    const n = u16(b, e + 10), size = u32(b, e + 12); let p = u32(b, e + 16); if (p + size > b.length || n === 0xFFFF) return null;
    const out = []; const dec = typeof TextDecoder !== "undefined" ? new TextDecoder("utf-8") : null;
    for (let i = 0; i < n; i++) { if (p + 46 > b.length || u32(b, p) !== 0x02014b50) return null;
      const method = u16(b, p + 10), csize = u32(b, p + 20), nl = u16(b, p + 28), xl = u16(b, p + 30), cl = u16(b, p + 32), lho = u32(b, p + 42);
      if (p + 46 + nl > b.length) return null;
      const raw = b.subarray(p + 46, p + 46 + nl); out.push({ name: dec ? dec.decode(raw) : ascii(raw, 0, nl), method, csize, lho }); p += 46 + nl + xl + cl; }
    return out; }
  /* نص جزء من ZIP (مخزَّن أو مضغوط deflate). يعيد null إن تعذّرت قراءته */
  async function zipText(bytes, ent){ const b = u8(bytes); const o = ent.lho; if (o + 30 > b.length || u32(b, o) !== 0x04034b50) return null;
    const start = o + 30 + u16(b, o + 26) + u16(b, o + 28), data = b.subarray(start, start + ent.csize); if (start + ent.csize > b.length) return null;
    let raw = null;
    if (ent.method === 0) raw = data;
    else if (ent.method === 8 && typeof DecompressionStream !== "undefined") {
      try { const rs = new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))); raw = new Uint8Array(await rs.arrayBuffer()); } catch (e) { return null; } }
    if (!raw) return null; return new TextDecoder("utf-8").decode(raw); }
  /* فحص مستند Office (docx أو xlsx) من بايتاته: يعيد "" إن كان سليمًا وإلا سبب الرفض */
  async function ooxml(bytes, want){
    const L = zipList(bytes); const what = NAMES[want];
    if (!L) return sniff(bytes) === "ole" ? `الملف ليس ${what}: صيغة Office قديمة أو ملف محمي بكلمة مرور. احفظه بصيغة ${want} ثم ارفعه` : `الملف ليس ${what} صالحًا (محتواه لا يطابق امتداده)`;
    const names = L.map(x => x.name.replace(/\\/g, "/")), low = names.map(x => x.toLowerCase());
    if (low.some(x => /(^|\/)vbaproject\.bin$/.test(x) || /(^|\/)vbadata\.xml$/.test(x) || /\/macrosheets\//.test(x) || /(^|\/)attachedtoolbars\.bin$/.test(x))) return "الملف يحتوي ماكرو (تعليمات برمجية)، والمرفقات بماكرو مرفوضة. احفظه بلا ماكرو ثم ارفعه";
    const ci = low.indexOf("[content_types].xml"); if (ci < 0) return `الملف ليس ${what} صالحًا (ينقصه جدول المحتويات)`;
    const main = want === "docx" ? "word/document.xml" : "xl/workbook.xml", other = want === "docx" ? "xl/workbook.xml" : "word/document.xml";
    if (!low.includes(main)) return low.includes(other) ? `محتوى الملف ${want === "docx" ? "جدول Excel" : "مستند Word"} وامتداده ${want}؛ الامتداد لا يطابق المحتوى` : `الملف ليس ${what} صالحًا (محتواه لا يطابق امتداده)`;
    const ct = await zipText(bytes, L[ci]);
    if (ct == null) return `تعذّر فحص ${what} للتأكد من خلوّه من الماكرو، فلم يُقبل. جرّب متصفحًا أحدث أو أعد حفظ الملف`;
    /* الحكم من أنواع الأجزاء الموجودة فعلًا (Override) لا من قائمة الامتدادات الافتراضية (Default) التي تكتبها بعض المكتبات كاملةً في كل ملف */
    const ov = []; ct.replace(/<Override\b[^>]*>/gi, t => { const pn = /PartName\s*=\s*"([^"]*)"/i.exec(t), c = /ContentType\s*=\s*"([^"]*)"/i.exec(t); if (pn && c) ov.push([pn[1].replace(/^\//, "").toLowerCase(), c[1].toLowerCase()]); return t; });
    const mt = (ov.find(x => x[0] === main) || [])[1] || "";
    if (ov.some(x => /macroenabled|vbaproject/.test(x[1]) && low.includes(x[0])) || /macroenabled|\.binary\./.test(mt)) return "الملف من نوع يدعم الماكرو (macroEnabled)، والمرفقات بماكرو مرفوضة. احفظه بصيغة docx أو xlsx العادية";
    return ""; }
  const sizeMsg = (max, name) => `حجم «${name}» أكبر من ${max / MB} ميغابايت`;
  async function head(file, n){ const s = file.slice ? file.slice(0, n) : file; return u8(await s.arrayBuffer()).subarray(0, n); }
  /* الفحص الكامل لملف (File أو Blob) */
  async function check(file, opt){
    const o = opt || {}, name = String(o.name || (file && file.name) || "الملف"), short = name.split("/").pop().slice(-60), ext = extOf(name), mime = mimeOf(o.type != null ? o.type : (file && file.type)), strict = !!o.strict;
    const bad = (msg, code) => ({ ok:false, kind:"", msg, code:code || "mismatch" });   /* code: size | macro | type | empty | mismatch */
    if (!file || !(file.size > 0)) return bad(`«${short}» ملف فارغ`, "empty");
    if (MACRO_EXT.test(ext) || /macroenabled/i.test(mime)) return bad(`«${short}» ملف يدعم الماكرو، والمرفقات بماكرو مرفوضة. احفظه بصيغة docx أو xlsx العادية`, "macro");
    const kExt = EXT[ext] || "", kMime = kindOfMime(mime);
    if (!kExt && !kMime) {
      if (!strict) return { ok:true, kind:"", msg:"", skipped:true };
      return bad(LEGACY_EXT.test(ext) ? `«${short}» بصيغة Office قديمة أو غير مسموحة. احفظه بصيغة docx أو xlsx ثم ارفعه` : `نوع «${short}» غير مسموح. ${ALLOWED}`, "type"); }
    if (kExt && kMime && kExt !== kMime) return bad(`امتداد «${short}» لا يطابق نوعه المعلن`);
    const kind = kExt || kMime;
    if (kind === "av") return file.size > MAX_AV ? bad(sizeMsg(MAX_AV, short), "size") : { ok:true, kind, msg:"" };
    if (file.size > MAX_DOC) return bad(sizeMsg(MAX_DOC, short), "size");
    const sig = sniff(await head(file, 16));
    if (kind === "docx" || kind === "xlsx") {
      if (sig !== "zip" && sig !== "ole") return bad(`«${short}» ليس ${NAMES[kind]} صالحًا (محتواه لا يطابق امتداده)`);
      const why = await ooxml(await file.arrayBuffer(), kind); return why ? bad(`«${short}»: ${why}`, /ماكرو/.test(why) ? "macro" : "mismatch") : { ok:true, kind, msg:"" }; }
    if (sig !== kind) return bad(sig && NAMES[sig] ? `محتوى «${short}» ${NAMES[sig]} وامتداده أو نوعه ${NAMES[kind]}؛ الامتداد لا يطابق المحتوى` : sig === "zip" || sig === "ole" ? `محتوى «${short}» مستند Office وليس ${NAMES[kind]}؛ الامتداد لا يطابق المحتوى` : `«${short}» ليس ${NAMES[kind]} صالحًا (محتواه لا يطابق امتداده)`);
    return { ok:true, kind, msg:"" }; }
  /* يفحص قائمة ملفات ويعيد المقبول والمرفوض */
  async function checkAll(files, opt){ const ok = [], bad = []; for (const f of Array.from(files || [])) { let r; try { r = await check(f, opt); } catch (e) { r = { ok:false, code:"mismatch", msg:`تعذّر فحص «${String(f && f.name || "الملف").slice(-60)}»، فلم يُقبل` }; } (r.ok ? ok : bad).push(r.ok ? f : { file:f, msg:r.msg }); } return { ok, bad }; }
  return { check, checkAll, sniff, zipList, zipText, ooxml, extOf, MAX_DOC, MAX_AV, DOCX, XLSX };
})();
if (typeof module !== "undefined") module.exports = UPCHK;
