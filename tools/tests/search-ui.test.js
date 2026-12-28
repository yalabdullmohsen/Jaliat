// البحث العام: اسم المحاضر يُعرض كما كُتب لا بمفتاح المطابقة الملتصق
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const rd = f => fs.readFileSync(path.join(__dirname, "../..", f), "utf8"), base = rd("src/base/index.html");
const line = re => base.match(re)[0];

test("أسماء المحاضرين المعروضة بمسافاتها وهمزاتها، وتقابل مفاتيح المطابقة واحدًا بواحد", () => {
  const f = new Function(line(/^const norm = .*$/m) + "\n" + line(/^const nkey = .*$/m) + "\n" + line(/^const lectNames = .*$/m) + "\n" + line(/^const lectShow = .*$/m) + "\nreturn { nkey, lectNames, lectShow };")();
  const s = "الشيخ أحمد  عبدالله التجريبي / خالد يوسف التجريبي، د. إبراهيم التجريبي";
  assert.deepEqual(f.lectShow(s), ["أحمد عبدالله التجريبي", "خالد يوسف التجريبي", "إبراهيم التجريبي"]);
  assert.deepEqual(f.lectShow(s).map(f.nkey), f.lectNames(s)); assert.deepEqual(f.lectShow(null), []);
  assert.match(rd("src/modules/add97.js"), /lectShow\(e\.lect\)/);
});
