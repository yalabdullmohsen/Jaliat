// v696: حُذف 25 مستمعًا كانت تنتظر أزرارًا لم تعد تُرسم.
const { test } = require("node:test"), assert = require("node:assert/strict"), { scan } = require("../deadui.js");
test("لا مستمع ينتظر زرًّا لا يُرسم", () => assert.deepEqual(scan(), []));
test("الفاحص يميّز المرسوم من غيره", () => { const h = 'const D = t.dataset; if (D.zzq !== undefined) return 1;';
  assert.equal(scan([["a", h]]).length, 1); assert.equal(scan([["a", h + ' x = `<button data-zzq="1">`;']]).length, 0); });
