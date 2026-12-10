// استخراج نص مرفقات وثيقة على الخادم (B12) بلا أي خدمة خارجية: Word وExcel (ZIP + XML) وPDF النصي (بمكتبة تُمرَّر من الدالة).
// الصور والـPDF الممسوح لا نص لهما هنا: تُعاد needs_ocr فيقرؤها متصفح الموظف (OCR محلي) كما كان.
// كل صفحة/ورقة تبدأ بعلامة «[صفحة N]» ليعرف محرك الاستخراج (wqx_hits) رقم الصفحة لكل حقل.
// دوال نقية تعمل في Deno وNode 22 (DecompressionStream متاح في الاثنين).

const td = new TextDecoder();
const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
export const MAX_ENTRY = 20 * 1024 * 1024; // حماية من قنابل الضغط

async function inflateRaw(data: Uint8Array, limit: number): Promise<Uint8Array> {
  const ds = new DecompressionStream("deflate-raw");
  const w = ds.writable.getWriter(); w.write(data as Uint8Array<ArrayBuffer>).catch(() => {}); w.close().catch(() => {});
  const r = ds.readable.getReader(); const parts: Uint8Array[] = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > limit) { await r.cancel(); throw new Error("zip: entry too large"); } parts.push(value); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}

// قارئ ZIP من الدليل المركزي (يكفي docx/xlsx): الأسماء المطلوبة فقط
export async function unzip(bytes: Uint8Array, want: (name: string) => boolean): Promise<Map<string, Uint8Array>> {
  const b = bytes, out = new Map<string, Uint8Array>();
  let e = -1; for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(b, i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error("zip: no end record");
  let p = u32(b, e + 16); const count = u16(b, e + 10);
  for (let k = 0; k < count && p + 46 <= b.length; k++) {
    if (u32(b, p) !== 0x02014b50) throw new Error("zip: bad central record");
    const method = u16(b, p + 10), csize = u32(b, p + 20), nlen = u16(b, p + 28), xlen = u16(b, p + 30), clen = u16(b, p + 32), lho = u32(b, p + 42);
    const name = td.decode(b.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    if (!want(name)) continue;
    if (u32(b, lho) !== 0x04034b50) throw new Error("zip: bad local header");
    const start = lho + 30 + u16(b, lho + 26) + u16(b, lho + 28), data = b.subarray(start, start + csize);
    if (method === 0) out.set(name, data.slice());
    else if (method === 8) out.set(name, await inflateRaw(data, MAX_ENTRY));
  }
  return out;
}

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
export const unxml = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, x: string) =>
  x[0] === "#" ? String.fromCodePoint(x[1] === "x" || x[1] === "X" ? parseInt(x.slice(2), 16) : +x.slice(1)) : ENT[x.toLowerCase()]);
const clean = (s: string) => s.replace(/[ \t ]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();

export async function docxText(bytes: Uint8Array): Promise<string> {
  const z = await unzip(bytes, (n) => /^word\/(document|header\d*|footer\d*)\.xml$/.test(n));
  const doc = z.get("word/document.xml"); if (!doc) throw new Error("docx: no document.xml");
  // فاصل الصفحة اليدوي في Word علامة صفحة جديدة؛ وإلا صفحة 1
  let page = 1;
  const x = td.decode(doc)
    .replace(/<w:br [^>]*w:type="page"[^>]*\/>|<w:lastRenderedPageBreak\/>/g, () => `\n[صفحة ${++page}]\n`)
    .replace(/<w:tc[ >][\s\S]*?<\/w:tc>/g, (m) => m.replace(/<\/w:p>/g, " ")).replace(/<\/w:tc>\s*(?=<\/w:tr>)/g, "").replace(/<\/w:tc>/g, " | ")
    .replace(/<\/w:tr>/g, "\n").replace(/<w:tab\/>/g, "\t").replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "");
  return clean(`[صفحة 1]\n${unxml(x)}`);
}

export async function xlsxText(bytes: Uint8Array): Promise<string> {
  const z = await unzip(bytes, (n) => n === "xl/sharedStrings.xml" || n === "xl/workbook.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const ss = [...td.decode(z.get("xl/sharedStrings.xml") || new Uint8Array()).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => unxml(m[1].replace(/<[^>]+>/g, "")));
  const names = [...td.decode(z.get("xl/workbook.xml") || new Uint8Array()).matchAll(/<sheet [^>]*name="([^"]*)"/g)].map((m) => unxml(m[1]));
  const sheets = [...z.keys()].filter((n) => n.startsWith("xl/worksheets/")).sort((a, b) => +a.replace(/\D/g, "") - +b.replace(/\D/g, ""));
  const out: string[] = [];
  sheets.forEach((n, i) => {
    const rows = [...td.decode(z.get(n)!).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((r) =>
      [...r[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map((c) => {
        const t = /t="(\w+)"/.exec(c[1])?.[1], v = /<v>([\s\S]*?)<\/v>/.exec(c[2] || "")?.[1], is = /<is>([\s\S]*?)<\/is>/.exec(c[2] || "")?.[1];
        return t === "s" && v != null ? ss[+v] ?? "" : t === "inlineStr" && is ? unxml(is.replace(/<[^>]+>/g, "")) : v != null ? unxml(v) : "";
      }).filter((x) => x !== "").join(" | ")).filter(Boolean);
    out.push(`[صفحة ${i + 1}]${names[i] ? " " + names[i] : ""}\n${rows.join("\n")}`);
  });
  return clean(out.join("\n"));
}

// نص PDF بطبقة نصية: pages = نص كل صفحة (من unpdf/pdf.js). صفحة نصها أقل من 15 حرفًا تُعدّ ممسوحة.
export function pdfPagesText(pages: string[]): { text: string; scanned: number[] } {
  const scanned: number[] = [];
  const text = pages.map((t, i) => { const c = clean(String(t || "")); if (c.replace(/\s/g, "").length < 15) scanned.push(i + 1); return `[صفحة ${i + 1}]\n${c}`; }).join("\n");
  return { text: clean(text), scanned };
}

// عيّنة صفحة وثيقة لإصلاح محدِّد المرفقات: بنية الوسوم وأسماء الأصناف والروابط فقط، بلا أي نص ظاهر ولا قيم حقول (ض14)
export function sanitizeProbe(html: string): string {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, "")
    .replace(/>[^<]+</g, "><")
    .replace(/\s(?!class=|href=|data-[\w-]*url=|data-href=|data-src=)[\w:-]+="[^"]*"/gi, "")
    .replace(/\s(value|title|alt|aria-label|placeholder)='[^']*'/gi, "")
    .slice(0, 6000);
}
