// لا تتجاوز فحص الطبقات الميتة: عدم تثبيت المحلّل خطأ في بيئة الاختبار.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const D = require("../deadlayers.js");
test("لا دوال أعيد تعريفها وبقيت نسختها القديمة", () => assert.deepEqual(D.dead().map(d => d.n + " " + d.f), []));
test("حفظ الخطيب يمر بالتعريف المعتمد دون نسخة قديمة", () => {
  const root = path.join(__dirname, "../..");
  const base = fs.readFileSync(path.join(root, "src/base/index.html"), "utf8");
  const mod = fs.readFileSync(path.join(root, "src/modules/add204.js"), "utf8");
  assert.doesNotMatch(base, /(?:async\s+)?function\s+saveKh\s*\(/);
  assert.match(base, /\bvar saveKh;/);
  const fn = mod.match(/saveKh\s*=\s*async function\(\)\{[\s\S]*?\n\};/);
  assert.ok(fn);
  assert.match(fn[0], /return khSave204\(/);
});
