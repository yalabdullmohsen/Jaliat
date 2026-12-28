// v614: loadScript يشارك وعدًا واحدًا لكل مصدر؛ الطالب الثاني لا ينجح قبل انتهاء تحميل الأول (سبب «pdfjsLib is not defined»).
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "..", "..", "src", "modules", "add11.js"), "utf8");
const body = src.slice(src.indexOf("const LS_PENDING"), src.indexOf("async function pdfText"));
function env() { const tags = []; const doc = { scripts: tags, head: { appendChild(t) { tags.push(t); } }, createElement() { const t = { dataset: {}, remove() { tags.splice(tags.indexOf(t), 1); }, addEventListener() {} }; return t; } };
  const f = new Function("document", "vendorUrl", "sriApply", "sriHeal", body + "; const loadScript = loadScript0; return loadScript0;")(doc, p => "http://x/" + p, s => s, () => Promise.resolve()); return { tags, f }; }
test("طالبان متزامنان لا يكتمل أيهما قبل onload", async () => { const { tags, f } = env(); let done = 0;
  const a = f("vendor/a.js").then(() => done++), b = f("vendor/a.js").then(() => done++);
  await new Promise(r => setTimeout(r, 10)); assert.equal(done, 0); assert.equal(tags.length, 1); tags[0].onload(); await Promise.all([a, b]); assert.equal(done, 2); });
const tick = ms => new Promise(r => setTimeout(r, ms));
test("انقطاع لحظي: يُعاد مرة واحدة وحدها فينجح دون إبلاغ الموظف", async () => { const { tags, f } = env(); const a = f("upload-check.js?v=1"); tags[0].onerror(); assert.equal(tags.length, 0); await tick(1100); assert.equal(tags.length, 1); tags[0].onload(); await a; });
test("فشل المحاولتين يُبلَّغ ويُمسح فيُعاد الطلب لاحقًا", async () => { const { tags, f } = env(); const a = f("vendor/b.js"); a.catch(() => {}); tags[0].onerror(); await tick(1100); tags[0].onerror(); await assert.rejects(a); await tick(0); assert.equal(tags.length, 0); const b = f("vendor/b.js"); assert.equal(tags.length, 1); tags[0].onload(); await b; });
