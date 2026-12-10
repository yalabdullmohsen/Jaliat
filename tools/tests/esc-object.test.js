// قاعدة عامة: esc() المشتركة في src/base/index.html لا تُظهر «[object Object]» أبدًا.
// أي كائن يُمرَّر خطأً للعرض (مثل كائن كتاب في منطقة الكتب المرتبطة/المضمّنة داخل نافذة الكتاب)
// يظهر عنوانه (subj) أو رقمه (no) أو اسمه/وسمه أو لا شيء، مع بقاء سلوك النصوص والأرقام كما هو.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const base = fs.readFileSync(path.join(ROOT, "src/base/index.html"), "utf8");
const line = base.split("\n").find(l => /^const esc = /.test(l.trim()));
assert.ok(line, "تعريف esc موجود في src/base/index.html");
const esc = new Function(line + "; return esc;")();

test("النصوص والهروب كما هو", () => {
  assert.equal(esc("مرحبا"), "مرحبا");
  assert.equal(esc('<a title="x">'), "&lt;a title=&quot;x&quot;&gt;");
  assert.equal(esc("a&b"), "a&amp;b");
});

test("القيم الفارغة والأرقام بلا تغيير", () => {
  assert.equal(esc(null), "");
  assert.equal(esc(undefined), "");
  assert.equal(esc(0), "0");
  assert.equal(esc(2611), "2611");
});

test("كائن كتاب: يظهر العنوان (subj) لا [object Object]", () => {
  assert.equal(esc({ id: "x", no: "2611-4810", subj: "طلب تجديد" }), "طلب تجديد");
});

test("كائن كتاب بلا عنوان: يسقط إلى الرقم", () => {
  assert.equal(esc({ id: "x", no: "2611-4810" }), "2611-4810");
});

test("كائن عام بلا حقول معروفة: لا شيء بدل [object Object]", () => {
  assert.equal(esc({ foo: 1 }), "");
  assert.ok(!esc({ foo: 1 }).includes("[object"));
});

test("name/label/title/text مدعومة", () => {
  assert.equal(esc({ name: "أحمد" }), "أحمد");
  assert.equal(esc({ label: "موافقة" }), "موافقة");
  assert.equal(esc({ title: "عنوان" }), "عنوان");
  assert.equal(esc({ text: "نص" }), "نص");
});

test("لا يكسر المصفوفات ولا التواريخ (toString غير [object Object])", () => {
  assert.equal(esc(["2611-1", "2611-2"]), "2611-1,2611-2");
  assert.equal(esc(new Date("2026-12-11T00:00:00Z")).includes("[object"), false);
});
