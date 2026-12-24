// JL-MISSING: «البيانات الناقصة» مصدر واحد للحقيقة، والوقت المكتوب بـ ص/م يُفهم فلا يُعدّ ناقصًا
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const SRC = path.join(__dirname, "../../src");
const base = fs.readFileSync(path.join(SRC, "base/index.html"), "utf8");
const slot = new Function(base.slice(base.indexOf("function slot0(t){"), base.indexOf("\nconst slotName")) + "; return slot0;")();

test("slot يفهم الوقت المكتوب بـ ص/م بعد كل وقت", () => {
  assert.deepEqual(slot("كل جمعة، من 8:00 ص إلى 11:00 ص"), [480, 660]);
  assert.deepEqual(slot("من 7:00 إلى 8:00 م"), [1140, 1200]);
  assert.deepEqual(slot("11 ص - 1 م"), [660, 780]);
  assert.deepEqual(slot("8:30 - 9:30 مساءً"), [1230, 1290]);
  assert.deepEqual(slot("7-8"), [420, 480]);
  assert.deepEqual(slot("بعد صلاة العشاء"), [1140, 1260]);
});

test("كل مداخل «البيانات الناقصة» تعدّ بـ fixRows وتفتح صفحة fix", () => {
  const m = f => fs.readFileSync(path.join(SRC, "modules", f), "utf8");
  for (const f of ["add.js", "add15.js", "add16.js", "add96.js"]) assert.match(m(f), /fixRows\(\)/, f);
  assert.doesNotMatch(m("add96.js"), /"ناقصة البيانات", miss, "acts"/);
  const fx = m("add191.js");
  assert.match(m("add29.js"), /const fixCount = \(\) => fixRows\(\)\.length/);
  assert.match(fx, /c\.pending/, "الجاليات المشتركة القديمة لا تُعدّ جاليات بلا منسق");
  assert.match(fx, /e\.st !== "منتهٍ"/, "الأنشطة المنتهية لا تُعدّ");
  assert.ok(fs.readFileSync(path.join(SRC, "build.py"), "utf8").includes('"add191.js"'));
  assert.ok(["app.js", "app-more.js"].map(f => fs.readFileSync(path.join(__dirname, "../..", f), "utf8")).join("").includes("البيانات الناقصة"), "app.js مبني من المصدر");
});
