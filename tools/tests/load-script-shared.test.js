// v614: loadScript يشارك وعدًا واحدًا لكل مصدر؛ الطالب الثاني لا ينجح قبل انتهاء تحميل الأول (سبب «pdfjsLib is not defined»).
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "..", "..", "src", "modules", "add11.js"), "utf8");
const body = src.slice(src.indexOf("const LS_PENDING"), src.indexOf("async function pdfText"));
function env() { const tags = []; const doc = { scripts: tags, head: { appendChild(t) { tags.push(t); } }, createElement() { const t = { dataset: {}, remove() { tags.splice(tags.indexOf(t), 1); }, addEventListener() {} }; return t; } };
  const f = new Function("document", "vendorUrl", "sriApply", "sriHeal", body + "; return loadScript0;")(doc, p => "http://x/" + p, s => s, () => Promise.resolve()); return { tags, f }; }
test("طالبان متزامنان لا يكتمل أيهما قبل onload", async () => { const { tags, f } = env(); let done = 0;
  const a = f("vendor/a.js").then(() => done++), b = f("vendor/a.js").then(() => done++);
  await new Promise(r => setTimeout(r, 10)); assert.equal(done, 0); assert.equal(tags.length, 1); tags[0].onload(); await Promise.all([a, b]); assert.equal(done, 2); });
test("الفشل يُمسح فيُعاد الطلب لاحقًا", async () => { const { tags, f } = env(); const a = f("vendor/b.js"); tags[0].onerror(); await assert.rejects(a); const b = f("vendor/b.js"); assert.equal(tags.length, 1); tags[0].onload(); await b; });
