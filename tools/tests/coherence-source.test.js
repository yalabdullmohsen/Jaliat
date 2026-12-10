// COH-1 (11/12/2026): مصدر واحد مشترك في add400 لأفعال سجل التدقيق ووقت الكويت.
// يتحقق من سلوك المصدر، وأن المستهلكين يقرؤون منه ولا يعيدون تعريف الخرائط المكرَّرة.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const M = path.join(__dirname, "../../src/modules");
const read = f => fs.readFileSync(path.join(M, f), "utf8");

const A = (() => {
  const src = read("add400.js");
  return new Function(src + "; return { AX_LABEL, AX_TXT, axLabel, axColor, kwClock };")();
})();

test("أفعال التدقيق: تسمية ولون موحّدان من مصدر واحد", () => {
  assert.deepEqual(A.AX_LABEL, { INSERT: ["إضافة", "ok"], UPDATE: ["تعديل", "gold"], DELETE: ["حذف", "bad"] });
  assert.deepEqual(A.AX_TXT, { INSERT: "إضافة", UPDATE: "تعديل", DELETE: "حذف" });
  assert.equal(A.axLabel("INSERT"), "إضافة");
  assert.equal(A.axColor("DELETE"), "bad");
  assert.equal(A.axLabel("X"), "X");   // قيمة غير معروفة تُعرض كما هي
  assert.equal(A.axColor("X"), "");
});

test("kwClock: وقت الكويت 12 ساعة بأرقام لاتينية وص/م، ويقبل Date/نص/مللي", () => {
  const iso = "2026-12-11T09:30:00Z";   // 12:30 م بتوقيت الكويت (UTC+3)
  const want = new Date(iso).toLocaleTimeString("ar-KW-u-nu-latn", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kuwait" });
  assert.equal(A.kwClock(iso), want);
  assert.equal(A.kwClock(new Date(iso)), want);
  assert.equal(A.kwClock(new Date(iso).getTime()), want);
  assert.equal(A.kwClock(""), "");
  assert.equal(A.kwClock("نص غير صالح"), "");
  assert.match(A.kwClock(iso), /[صم]$/);   // ص أو م
});

test("المستهلكون يقرؤون من المصدر ولا يعيدون تعريف الخرائط المكرَّرة", () => {
  // خريطة أفعال التدقيق: لا تعريفات حرفية باقية؛ القراءة عبر axLabel() من المصدر الموحّد
  assert.ok(read("add234.js").includes("axLabel(a.action)"), "add234 يقرأ التسمية عبر axLabel");
  assert.ok(!read("add234.js").includes('INSERT:"إنشاء"') && !read("add234.js").includes('INSERT: "إنشاء"'), "اختفت تسمية «إنشاء» المتعارضة");
  assert.ok(!/const AX_ACT = \{/.test(read("add234.js")), "لا خريطة AX_ACT محلية في add234");
  assert.ok(read("add59.js").includes("axLabel(a)") && read("add59.js").includes("axLabel(i.act)"), "add59 يقرأ التسمية عبر axLabel");
  assert.ok(!/const SD_A = \{/.test(read("add59.js")), "لا خريطة SD_A محلية في add59");
  assert.ok(/const A = AX_LABEL/.test(fs.readFileSync(path.join(__dirname, "../../src/base/index.html"), "utf8")), "vAudit يقرأ من AX_LABEL");
  // وقت الكويت: لا نسخ حرفية باقية من صيغة toLocaleTimeString في المستهلكين الخمسة
  for (const f of ["add25.js", "add26.js", "add57.js", "add59.js", "add220.js"]) {
    assert.ok(!/toLocaleTimeString\("ar-KW-u-nu-latn", \{ hour:"numeric", minute:"2-digit", hour12:true, timeZone:"Asia\/Kuwait" \}\)/.test(read(f)), `${f} يستعمل kwClock لا نسخة حرفية`);
  }
});
