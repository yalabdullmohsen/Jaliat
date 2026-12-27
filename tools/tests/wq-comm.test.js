// v748: جالية الكتاب تُستنتج من اسمها الصريح لا من كلمة تشبهه، وما التبس يُترك فارغًا. الأسماء وهمية
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const R = path.join(__dirname, "..", ".."), base = fs.readFileSync(path.join(R, "src/base/index.html"), "utf8"), src = fs.readFileSync(path.join(R, "src/modules/add17.js"), "utf8");
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); }, k = src.indexOf("return P.length === 1"), blk = src.slice(src.indexOf("const WQ_FAM"), src.indexOf("}", k) + 1);
const C = ["مركز النور - منسق واحد", "المليبارية - منسق اثنان", "مالايالم - منسق ثلاثة", "الأوردية - منسق أربعة", "الأوردية - منسق خمسة", "الفارسية - منسق ستة", "التلغو - منسق سبعة", "النيبالية - منسق ثمانية", "الغربية - منسق تسعة"];
const S = { comms:C.map(name => ({ name })), coords:C.map(c => ({ comm:c, name:c.split(" - ")[1] + " التجريبي" })), E:[{ status:"جارٍ", comm:C[2], lect:"محاضر تجريبي أول" }, { status:"جارٍ", comm:C[1], lect:"محاضر تجريبي ثان" }] };
const ctx = vm.createContext({ S, commNames:C }); vm.runInContext(cut(base, "const norm = s =>", "const lectNames") + blk + ";this.f = wqComm; this.all = wqCommAll", ctx);
const f = (subj, body = "") => ctx.f({ subj, body });
test("كلمات عامة لا تُنسب إلى مركز", () => { for (const b of ["علمًا بأن الدروس علمية ومن نور الإسلام فيما يلي", "نأمل الموافقة، والمركز غير مذكور"]) assert.equal(f("طلب إقامة دروس دينية", b), ""); });
test("المركز باسمه الكامل", () => assert.equal(f("طلب موافقة لمركز النور"), C[0]));
test("اللغة الصريحة", () => { assert.equal(f("درس للجالية الناطقة بلغة التلغو"), C[6]); assert.equal(f("درس باللغة الفارسية"), C[5]); assert.equal(f("طلب درس", "للجالية النيبالية"), C[7]); });
test("أكثر من منسق للغة: الاسم أو المحاضر، وإلا فارغ", () => { assert.equal(f("درس باللغة الأردية"), ""); assert.equal(f("درس باللغة الأوردو", "المنسق: منسق خمسة التجريبي"), C[4]); assert.equal(f("درس للجالية الكيرلاوية"), ""); assert.equal(f("درس للجالية المليبارية", "المحاضر: محاضر تجريبي أول"), C[2]); });
test("اسم يشبه منسقًا لا يخالف لغة الموضوع", () => assert.equal(f("درس للجالية بلغة التلغو", "المحاضر منسق ثمانية التجريبي"), C[6]));
test("أسماء أشخاص وشوارع ومراكز مشابهة لا تُقرأ كجالية", () => { for (const b of ["مسجد الفلاح، الشارع الغربي", "المحاضر أحمد الفارسي", "دروس في الموروث الإسلامي", "مركز النورية الصحي"]) assert.equal(f("طلب إقامة درس ديني", b), "", b); assert.equal(f("طلب درس", "باللغة الإنجليزية"), C[8]); assert.equal(f("طلب درس", "بلغة التلغو، الجنسية: نيبالي"), C[6]); assert.equal(f("درس للجالية الغربية"), C[8]); assert.equal(f("درس باللغة الفارسيَّة"), C[5]); });
test("رمز في اسم الجالية لا يعطل الاستنتاج", () => { C.push("اللغة (التركية والكردية) - منسق عشرة"); assert.doesNotThrow(() => f("طلب نص جديد")); assert.equal(f("درس باللغة التركية"), C[9]); C.pop(); });
