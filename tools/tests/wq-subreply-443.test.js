// 21/12/2026: الرد الفرعي في وثيقة (‎?id=<الأصلي>&archive=<الفرعي>) يُقرأ ويُربط، والتصريح لا يتجاوز نهاية موافقته.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..", ".."), R = f => fs.readFileSync(path.join(ROOT, f), "utf8");
test("الجسر: رابط الكتاب الفرعي بـarchive يصير معرّفه رقم الأرشيف ويُقرأ من صفحة الأصلي", () => {
  const W = R("bridge/wq.js"), src = W.slice(W.indexOf("const subOf"), W.indexOf("async function readView"));
  const subOf = new Function("txt", src + "; return subOf;")(a => a.text);
  const a = (href, text) => ({ getAttribute: () => href, text });
  assert.deepEqual(subOf(a("/Documents/View?id=162404&archive=844613&viewAs=85488", "كتاب فرعي 2612-5373-02")), { id:"844613", parent:"162404", archive:"844613", no:"2612-5373-02" });
  assert.deepEqual(subOf(a("/Documents/View?id=162404&viewAs=85488", "الكتاب الأصلي 2612-5373")), { id:"162404", parent:"", archive:"", no:"2612-5373" });
  assert.match(W, /View\?id=\$\{encodeURIComponent\(d\.parent \|\| d\.id\)\}\$\{d\.archive \?/);
});
test("التصريح: المدة ذات النهاية الثابتة لا تتحرك بتغيير البداية، ولا يتجاوز نهاية الموافقة", () => {
  const S = R("src/modules/add63.js");
  assert.match(S, /const durEnd = \(k, from\) => k\[3\] \|\| addDays\(from, k\[2\] - 1\);/);
  assert.match(S, /pCap\(durEnd\(dur, v\("p-date"\)\)\)/); assert.match(S, /e\.value = pCap\(durEnd\(k, d\)\);/);
  assert.doesNotMatch(S, /addDays\(v\("p-date"\), dur\[2\] - 1\)/, "لا حساب للنهاية من عدد الأيام وحده");
  assert.match(R("src/modules/add65.js"), /_edit:true/, "تعديل التصريح لا يعيد تعبئته من النشاط");
});
test("كتاب التجديد يُربط بالموافقة التي يجددها", () => {
  const RN = /تجديد[^0-9]{0,40}(\d{4}\s*[-ـ–]\s*\d{4})/;
  assert.equal(("طلب تجديد الموافقة على إقامة درس ديني، الجالية الهندية، محافظة الفروانية (تجديد 2607-4729)".match(RN) || [])[1], "2607-4729");
  assert.match(R("src/modules/add443.js"), /const RN443 = \/تجديد\[\^0-9\]\{0,40\}/);
});
