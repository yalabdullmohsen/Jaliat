// 21/12/2026: رسالة الآيبان الخاطئ تقول السبب بالضبط (طلب يوسف: آيبان ناقص ظهرت له رسالة عامة)
const t = require("node:test"), a = require("node:assert"), fs = require("fs");
const src = fs.readFileSync(__dirname + "/../../src/modules/add38.js", "utf8");
const ibanOk = new Function(src.match(/function ibanOk\(i\)[\s\S]*?return m === 1; }/)[0] + "; return ibanOk;")();
const ibanWhy = new Function("ibanOk", src.match(/function ibanWhy[\s\S]*?رقم التحقق؛ فيه خانة مكتوبة خطأ"; }/)[0] + "; return ibanWhy;")(ibanOk);
t.test("آيبان ناقص يذكر العدد", () => a.match(ibanWhy("KW05KFHO0000000000871050"), /30 خانة، والمكتوب 24 خانة؛ ناقص 6/));
t.test("آيبان سليم بلا سبب", () => a.strictEqual(ibanWhy("KW81CBKU0000000000001234560101"), ""));
t.test("بلا KW", () => a.match(ibanWhy("SA03"), /يبدأ بـ KW/));
