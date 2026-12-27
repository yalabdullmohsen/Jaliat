// واقعة 27/12/2026: «إصدار الكل» أصدر تصريحًا لدرس استثنته الجهة. ما لم تحسمه القاعدة «موافق» لا يدخل في الإصدار الجماعي
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), src = fs.readFileSync(path.join(__dirname, "../../src/modules/add65.js"), "utf8");
test("إصدار الكل يتخطى المستثنى والملتبس والمتعارض والملغى", () => { const m = /const dec = i => [^\n]*?, skip = (i => \{.*?\}); *\n/.exec(src); assert.ok(m, "دالة التخطي");
  const run = x => new Function("dec", "S", `return (${m[1]})(0)`)(() => x, { permits:[{ id:"p", act_id:"a" }] });
  for (const x of [{ state:"excluded" }, { state:"skipped" }, { state:"review", detail:{ dec:"unclear" } }, { state:"review", detail:{ dec:"ok" }, reason:"تعارض: النشاط 1" }, { state:"review", detail:{ dec:"ok" }, reason:"ألغى موظف تصريحه JL" }, { state:"issued", permit_id:"p" }]) assert.equal(run(x), true, JSON.stringify(x));
  for (const x of [undefined, { state:"review", detail:{ dec:"ok" }, reason:"جالية المحاضر غير محددة" }]) assert.equal(run(x), false); });
