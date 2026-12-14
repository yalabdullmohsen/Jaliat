// (14/12/2026) سبب جذري: خطأ صياغة في ملف بوابة (portal-*.js) يوقف «ما ينتظرك» بصمت، ولا يمر عبر بناء app.js.
// كل ملف JS في جذر المستودع، وكل <script> مضمّن في portal.html، يجب أن يُحلَّل بلا خطأ صياغة.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const root = path.join(__dirname, "..", "..");
test("ملفات البوابة بلا أخطاء صياغة", () => {
  const files = fs.readdirSync(root).filter(f => /^portal.*\.js$/.test(f));
  assert.ok(files.length >= 5);
  for (const f of files) assert.doesNotThrow(() => new vm.Script(fs.readFileSync(path.join(root, f), "utf8"), { filename: f }), f);
});
test("السكربتات المضمنة في portal.html بلا أخطاء صياغة", () => {
  const h = fs.readFileSync(path.join(root, "portal.html"), "utf8"); let n = 0;
  for (const m of h.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) { if (!m[1].trim() || /type="application\/(ld\+)?json"/.test(m[0])) continue; n++; assert.doesNotThrow(() => new vm.Script(m[1]), "inline #" + n); }
  assert.ok(n >= 1);
});
