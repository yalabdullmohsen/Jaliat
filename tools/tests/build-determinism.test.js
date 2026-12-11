// v322: سبب جذري لرفض النشر «app.js لا يطابق ناتج البناء» من النسخ السطحية (shallow).
// esbuild يختار أسماء المتغيرات المختصرة بحسب تكرار الحروف في الملف كله، وكان نص سجل التحديثات (آخر 80 commit) داخل السكربت أثناء التصغير،
// فاختلف app.js باختلاف عمق تاريخ git. الحل: علامة ثابتة أثناء التصغير ثم حقن السجل بعده. هذا الاختبار يمنع رجوع الخلل.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const SRC = path.join(__dirname, "..", "..", "src");
test("سجل التحديثات لا يدخل التصغير: علامة ثابتة في البناء وحقن بعد esbuild", () => {
  const b = fs.readFileSync(path.join(SRC, "build.py"), "utf8"), m = fs.readFileSync(path.join(SRC, "minify.js"), "utf8");
  assert.match(b, /CHANGELOG_JS = 'const CHANGELOG = "__JL_CHANGELOG__";\\n'/, "build.py يجب أن يضع العلامة الثابتة لا نص السجل");
  assert.ok(!/CHANGELOG_JS\s*=\s*"const CHANGELOG = "\s*\+/.test(b), "لا يُدمج نص السجل في السكربت قبل التصغير");
  const iInject = m.indexOf("h.replace('\"__JL_CHANGELOG__\"'"), iTransform = m.indexOf("esbuild.transformSync(js");
  assert.ok(iInject > iTransform && iTransform > 0, "الحقن في minify.js بعد تصغير السكربت");
});
