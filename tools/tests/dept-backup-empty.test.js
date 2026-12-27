// v259: نسخة قسم فارغة تُنزَّل ملف Excel صالحًا بورقة «لا بيانات لهذا القسم» بدل تعطل writeFile على مصنف بلا أوراق.
const test = require("node:test"), assert = require("node:assert");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..", "..");
const XLSX = require(path.join(ROOT, "vendor/xlsx@0.18.5/xlsx.full.min.js"));
const src = fs.readFileSync(path.join(ROOT, "src/modules/add82.js"), "utf8");
const ensure = new Function(src.match(/function dpBkEnsureSheet\(X, wb\)\{[^\n]+\}/)[0] + "\nreturn dpBkEnsureSheet;")();

test("مصنف بلا أوراق كان يتعطل عند الكتابة (سبب العطل)", () => {
  assert.throws(() => XLSX.write(XLSX.utils.book_new(), { type: "buffer", bookType: "xlsx" }));
});

test("النسخة الفارغة: ملف صالح بورقة «لا بيانات لهذا القسم» يُقرأ من جديد", () => {
  const wb = ensure(XLSX, XLSX.utils.book_new());
  const back = XLSX.read(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }), { type: "buffer" });
  assert.deepStrictEqual(back.SheetNames, ["لا بيانات لهذا القسم"]);
  assert.strictEqual(back.Sheets[back.SheetNames[0]].A1.v, "لا بيانات لهذا القسم");
});

test("نسخة فيها بيانات لا تُضاف لها الورقة", () => {
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ a: 1 }]), "السجلات");
  assert.deepStrictEqual(ensure(XLSX, wb).SheetNames, ["السجلات"]);
});

test("مسارا التنزيل (القديم والمحروس) يمرّان بالحارس ولا يتوقفان عند النسخة الفارغة", () => {
  const n257 = fs.readFileSync(path.join(ROOT, "src/modules/add257.js"), "utf8");
  assert.match(src, /dpBkEnsureSheet\(XLSX, wb\);[^\n]*\n\s*XLSX\.writeFile/);
  /* ملف واحد يبنيه dpBkFile للمسارين */
  assert.match(src, /async function dpBkXlsxLegacy\(id\)\{[\s\S]*?return dpBkFile\(data\)/); assert.match(n257, /return dpBkFile\(r\.data\)/); assert.doesNotMatch(n257, /XLSX\.writeFile/);
  assert.doesNotMatch(n257, /toast\("النسخة فارغة"\)/);
});
