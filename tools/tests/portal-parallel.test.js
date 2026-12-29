// ملفات البوابة تُحمَّل معًا لا واحدًا بعد الآخر: التتابع كان يؤخر شاشة الدخول ثانية ونصفًا على شبكة الجوال (29/12/2026)
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("كل ملف في ذيل البوابة يحمل defer", () => {
  const h = fs.readFileSync(path.join(__dirname, "../../portal.html"), "utf8"), tail = h.slice(h.lastIndexOf('src="portal-nav.js') - 60), all = tail.match(/<script[^>]*src=[^>]*>/g);
  assert.ok(all.length >= 10); assert.deepEqual(all.filter(x => !/ defer /.test(x)), []);
});
