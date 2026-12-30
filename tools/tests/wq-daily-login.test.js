// المزامنة اليومية تنتظر الدخول إلى وثيقة: الرئيسية تقولها للموظف حين يحين الموعد، ولا تقولها لقسم آخر ولا بعد اكتمال اليوم
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs");
const s = fs.readFileSync("src/modules/add95.js", "utf8"), i = s.indexOf("function wqSyncInfo("), src = s.slice(i, s.indexOf("function wqSyncLine(", i));
const run = S => { const C = { S:{ wqSync:{ last:new Date(Date.now() - 36e5).toISOString() }, ...S }, WQ_LATE_H:30, wqOn:() => true, arCount:n => String(n), jlSec:() => "com_m", jlDept:() => "com_m" }; return new Function(...Object.keys(C), src + "\nreturn wqSyncInfo();")(...Object.values(C)); };
test("حان الموعد والجسر ينتظر الدخول: يظهر السبب وزر الفتح", () => { const r = run({ brSched:{ state:"login", due:true } }); assert.equal(r.late, true); assert.match(r.why, /ادخل وثيقة/); });
test("اكتملت مزامنة اليوم أو الجسر داخل وثيقة: لا تنبيه", () => { for (const b of [{ state:"login", due:false }, { state:"ok", due:false }, undefined]) assert.equal(run({ brSched:b }).late, false); });
