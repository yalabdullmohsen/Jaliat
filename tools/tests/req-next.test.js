// الخطوة التالية في الطلب لا تخالف حالته، والبحث يجد الطلب برقم كتابه. بيانات وهمية
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const s = fs.readFileSync(path.join(__dirname, "../../src/modules/add359.js"), "utf8"), cut = (a, b) => s.slice(s.indexOf(a), s.indexOf(b));
const c = vm.createContext({ TODAY:"2026-12-27", dOf:d => new Date(d), arCount:n => n + " نشاط", arAgoDays:n => "منذ " + n, rqKind:r => r.data.kind, rqStep:() => -1, RQ_FLOW:{ "جديد":[] }, rq5Open:() => true, wqById:() => null, canPermit:() => false });
vm.runInContext(cut("const rq5Cut =", "const rq5Owner ="), c);
const run = letters => { c.r = { status:"بانتظار الموافقة", data:{ kind:"جديد", acts:[{}, {}], letters } }; return vm.runInContext("[rq5Let(r)[0], rq5Next(r)]", c); };
test("نشاط بلا كتاب: الإجراء إرسال كتابه لا انتظار الرد وحده", () => { const [st, nx] = run([{ no:"2612-0001", date:"2026-12-20", acts:[1] }]); assert.match(st, /بلا كتاب/); assert.match(nx, /إرسال كتاب النشاط الباقي/); });
test("كل الأنشطة لها كتاب: انتظار الرد", () => assert.match(run([{ no:"2612-0001", date:"2026-12-20", acts:[1, 2] }])[1], /^انتظار رد الجهة/));
test("رقم الكتاب داخل نص البحث", () => assert.match(cut("function rq5List", "const rq5When"), /letters \|\| \[\]\)\.map\(x => x\.no\)/));
