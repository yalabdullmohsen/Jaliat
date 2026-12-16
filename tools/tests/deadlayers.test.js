// لا طبقات ميتة: كل إعادة تعريف كاملة لدالة تحذف سابقتها (tools/deadlayers.js --fix)
const test = require("node:test"), assert = require("node:assert"); let D = null; try { D = require("../deadlayers.js"); } catch (_) { /* acorn غير متاح في بيئة الفحص */ }
test("لا دوال أعيد تعريفها وبقيت نسختها القديمة", { skip:!D && "acorn غير متاح" }, () => assert.deepEqual(D.dead().map(d => d.n + " " + d.f), []));
