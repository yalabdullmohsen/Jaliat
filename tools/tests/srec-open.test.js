/* التسجيلات تُعرض في صفحتين. من يسأل عن «sermrec» وحدها ليعيد الرسم يترك تبويب البوابة على «جارٍ تحميل» أبدًا (31/12/2026) */
const test = require("node:test"), a = require("node:assert"), fs = require("fs"), path = require("path"), D = path.join(__dirname, "../../src/modules");
test("تحديث التسجيلات يسأل srecOpen لا صفحة بعينها", () => { const bad = [];
  for (const f of fs.readdirSync(D).filter(x => x.endsWith(".js"))) fs.readFileSync(path.join(D, f), "utf8").split("\n").forEach((l, i) => { if (/^function srecOpen\(/.test(l) || /add440:sermonReference/.test(l)) return;
    if (/S\.view\s*[!=]==?\s*"sermrec"|"sermrec"[^\]]*\]\.includes\(S\.view\)/.test(l)) bad.push(`${f}:${i + 1}`); });
  a.deepEqual(bad, []); });
