/* سفاري يرفض outerHTML لعنصر داخل template (أبوه ليس عنصرًا)، وكروم يقبله: كانت صفحة المساجد لا تفتح على الآيفون (v408) */
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), D = path.join(__dirname, "..", "..", "src", "modules");
test("لا outerHTML على عنصر من template", () => { const bad = []; for (const f of fs.readdirSync(D).filter(f => f.endsWith(".js"))) { const s = fs.readFileSync(path.join(D, f), "utf8");
  for (const m of s.matchAll(/createElement\("template"\)/g)) if (/\.outerHTML\s*=[^=]/.test(s.slice(m.index, m.index + 2500).split(/\n(?:async )?function |\nconst /)[0])) bad.push(f); } assert.deepEqual(bad, []); });
test("رسم مسار الكتاب لا يُستبدل بكائن", () => { const s = fs.readFileSync(path.join(D, "add317.js"), "utf8"); assert.ok(!/window\.wqPath\s*=/.test(s)); });
