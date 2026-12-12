// v325: سبب جذري لخطأ «[wq_att] unsupported Unicode escape sequence» (51 مرة في 3 أيام): نص المرفق يحوي NUL أو نصف حرف بعد القص.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "..", "..", "src", "modules", "add201.js"), "utf8");
const wqAttClean = new Function(src.match(/function wqAttClean\(s\)\{[\s\S]*?\n  return [^\n]*\}/)[0] + "; return wqAttClean;")();
test("لا NUL ولا محارف تحكم ولا أنصاف حروف، والأسطر باقية", () => {
  const r = wqAttClean("كتاب\u0000 رقم\u0007 1\nسطر\t2 \uD83D");
  assert.equal(r, "كتاب رقم  1\nسطر\t2 "); assert.doesNotThrow(() => JSON.parse(JSON.stringify({ t:r })));
  assert.ok(!/[\u0000\uD800-\uDFFF]/.test(r.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, "")));
});
test("القص على 20000 لا يقسم حرفًا مركبًا", () => {
  const r = wqAttClean("أ".repeat(19999) + "😀😀");
  assert.equal(Array.from(r).length, 20000); assert.ok(r.endsWith("😀"));
});
test("الحفظ يمر عبر التنظيف", () => { assert.match(src, /out = wqAttClean\(out\);\s*const \{ data:ok, error \} = await sb\.rpc\("wq_set_att_text", \{ p_id:w\.id, p_text:out \}\)/); });
