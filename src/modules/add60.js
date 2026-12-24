/* قراءة نص الملف على الجهاز (إكسل، وورد، نص): يستعملها قارئ مرفقات وثيقة ومساعد إنجاز */
const attKind = f => /^image\//.test(f.type) ? "img" : (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) ? "pdf"
  : /\.(xlsx|xls|csv)$/i.test(f.name) ? "sheet" : /\.docx$/i.test(f.name) ? "word" : (/^text\//.test(f.type) || /\.(txt|md)$/i.test(f.name)) ? "text" : "";
/* D-12: قراءة الإكسل وWord في عامل معزول (xlsx-read.worker.js وdocx-read.worker.js) بمهلة؛ لا يعود منه إلا نص */
function xlsxText(buf, ms = 20000, word){ return new Promise((ok, no) => { const w = new Worker(new URL(word ? "docx-read.worker.js" : "xlsx-read.worker.js", document.baseURI)); let t = 0;
  const end = (fn, v) => { clearTimeout(t); w.terminate(); fn(v); };
  t = setTimeout(() => end(no, new Error("تعذّرت قراءة الملف: استغرق وقتًا أطول من المسموح")), ms);
  w.onmessage = e => e.data?.ok === true && typeof e.data.text === "string" ? end(ok, e.data.text) : end(no, new Error("تعذّرت قراءة الملف"));
  w.onerror = () => end(no, new Error("تعذّرت قراءة الملف")); w.postMessage(buf, [buf]); }); }
/* استخراج النص من الإكسل والوورد والنصوص */
async function attText(f){ const k = attKind(f);
  if (k === "text" || (k === "sheet" && /\.csv$/i.test(f.name))) return await f.text();
  if (k === "sheet") return await xlsxText(await f.arrayBuffer());
  if (k === "word") return await xlsxText(await f.arrayBuffer(), 20000, true);
  return ""; }
