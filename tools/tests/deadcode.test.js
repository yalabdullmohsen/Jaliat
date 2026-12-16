// لا كود ميت: كل دالة يستدعيها شيء، وكل قاعدة تنسيق لها عنصر (node tools/deadcode.js --fix)
const { test } = require("node:test"), assert = require("node:assert/strict"), { deadNames, deadCss } = require("../deadcode.js");
test("لا دوال ولا ثوابت بلا مستدعٍ في الوحدات", () => assert.deepEqual(deadNames().map(x => x.f + ": " + x.n), []));
test("لا قواعد تنسيق بلا عنصر في الوحدات", () => assert.deepEqual(deadCss().map(x => x.f + ": " + x.sel.slice(0, 80)), []));
