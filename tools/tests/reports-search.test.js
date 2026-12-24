// v235: البحث المؤسسي (فهرس مخزّن، تطبيع عربي، إبراز، إخفاء الرقم المدني والآيبان) ومنشئ التقارير (فترات، مقارنة، حفظ آمن، رفض الجلب الناقص)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const js = rd("src/modules/add235.js"), css = rd("src/modules/add235.css"), j97 = rd("src/modules/add97.js");
const j249 = fs.readFileSync(path.join(__dirname, "../../src/modules/add249.js"), "utf8"), PII = j249.slice(j249.indexOf("/*PII-PURE*/"), j249.indexOf("/*PII-END*/"));
const g = new Function(PII + js.slice(js.indexOf("/* RB-PURE-START"), js.indexOf("/* RB-PURE-END")) + "; return { sxHighlight, sxMask, rbPeriod, rbCompute, rbPct, rbParseSaved, rbClean };")();
const n97 = new Function(j97.slice(j97.indexOf("const AR_DIG"), j97.indexOf("/* 2)")) + "; return { sNorm, sWords };")();

test("التطبيع العربي: الهمزات والتاء المربوطة والياء والتشكيل والأرقام الهندية", () => {
  assert.equal(n97.sNorm("إبْرَاهِيمُ مَسْجِدُ الكبيرةِ ١٢٣ ۴"), "ابراهيم مسجد الكبيره 123 4");
  assert.equal(n97.sNorm("مُصطفى المؤذن"), "مصطفي الموذن");
  assert.deepEqual(n97.sWords("المسجد الكبيرة"), ["مسجد", "كبيره"]);
});

test("إبراز المطابقة يعيد المواضع للنص الأصلي مع التشكيل والهمزات", () => {
  const esc = s => s.replace(/</g, "&lt;");
  assert.equal(g.sxHighlight("مسجد الكبيرة", ["مسجد", "كبيره"], esc), '<mark class="sx-hl">مسجد</mark> ال<mark class="sx-hl">كبيرة</mark>');
  assert.equal(g.sxHighlight("إبْراهيم <x>", ["ابراهيم"], esc), '<mark class="sx-hl">إبْراهيم</mark> &lt;x>');
  assert.equal(g.sxHighlight("رقم ١٢٣", ["123"], esc), 'رقم <mark class="sx-hl">١٢٣</mark>');
  assert.equal(g.sxHighlight("بلا تطابق", ["zz"], esc), "بلا تطابق");
});

test("لا رقم مدني ولا آيبان كامل في النص المعروض", () => {
  assert.doesNotMatch(g.sxMask("منسق 299012345678 هاتف 50000000"), /299012345678/);
  assert.match(g.sxMask("هاتف 50000000"), /50000000/);
  assert.doesNotMatch(g.sxMask("٢٩٩٠١٢٣٤٥٦٧٨"), /[٠-٩]{12}/);
  const m = g.sxMask("KW81CBKU0000000000001234560101");
  assert.doesNotMatch(m, /CBKU0000000000001234560101/); assert.match(m, /0101$/);
  assert.equal(g.sxMask("P-124 الشيخ"), "P-124 الشيخ");
});

test("الفترات والمقارنة بالفترة السابقة", () => {
  assert.deepEqual(g.rbPeriod({ preset:"month" }, "2026-12-10"), { from:"2026-12-01", to:"2026-12-31", pfrom:"2026-11-01", pto:"2026-11-30" });
  assert.deepEqual(g.rbPeriod({ preset:"lastmonth" }, "2026-03-05"), { from:"2026-02-01", to:"2026-02-28", pfrom:"2026-01-01", pto:"2026-01-31" });
  assert.deepEqual(g.rbPeriod({ preset:"quarter" }, "2026-02-10"), { from:"2026-01-01", to:"2026-03-31", pfrom:"2025-10-01", pto:"2025-12-31" });
  assert.deepEqual(g.rbPeriod({ preset:"custom", from:"2026-12-10", to:"2026-12-01" }, "2026-12-10"), { from:"2026-12-01", to:"2026-12-10", pfrom:"2026-11-21", pto:"2026-11-30" });
});

test("التجميع والفلترة والمقارنة، والشهر يقابل شهره", () => {
  const rows = [
    { d1:"2026-12-03", comm:"الهندية", status:"ساري", txt:"a" }, { d1:"2026-12-20", comm:"الهندية", status:"منتهي", txt:"b" },
    { d1:"2026-11-15", comm:"الهندية", status:"ساري", txt:"c" }, { d1:"2026-12-05", comm:"الباكستانية", status:"ساري", txt:"d" },
    { d1:"2026-10-01", d2:"2026-12-31", comm:"", status:"ساري", txt:"e" }, { d1:"2025-01-01", comm:"الهندية", status:"ساري", txt:"f" }];
  const P = g.rbPeriod({ preset:"month" }, "2026-12-10");
  const R = g.rbCompute(rows, { grp:"comm" }, P);
  assert.equal(R.cur, 4); assert.equal(R.prev, 2);
  assert.deepEqual(R.groups.map(x => [x.k, x.cur.length, x.prev.length]), [["الهندية", 2, 1], ["غير محدد", 1, 1], ["الباكستانية", 1, 0]]);
  const F = g.rbCompute(rows, { grp:"status", comm:"الهندية", st:"ساري" }, P);
  assert.deepEqual(F.groups.map(x => [x.k, x.cur.length, x.prev.length]), [["ساري", 1, 1]]);
  const M = g.rbCompute(rows, { grp:"month" }, P);
  assert.deepEqual(M.groups.map(x => [x.k, x.cur.length, x.prev.length]), [["2026-12", 4, 2]]);
  assert.equal(g.rbPct(4, 2), 100); assert.equal(g.rbPct(3, 0), null); assert.equal(g.rbPct(0, 0), 0);
});

test("الحفظ آمن: إعدادات فقط، أنواع محددة، ونص تالف لا يكسر الصفحة", () => {
  assert.deepEqual(g.rbParseSaved("{bad json"), []);
  assert.deepEqual(g.rbParseSaved('{"a":1}'), []);
  const L = g.rbParseSaved(JSON.stringify([{ name:"x".repeat(200), src:"acts", grp:"evil", preset:"zz", from:"<script>", rows:[1, 2], iban:"KW81" }, { src:"rewards" }]));
  assert.equal(L.length, 1); assert.equal(L[0].name.length, 60); assert.equal(L[0].grp, "comm"); assert.equal(L[0].preset, "month"); assert.equal(L[0].from, "");
  assert.ok(!("rows" in L[0]) && !("iban" in L[0]));
  assert.equal(g.rbParseSaved(JSON.stringify(Array(30).fill({ src:"tasks" }))).length, 20);
});

test("الوحدة: أغلفة، جلب كامل يرفض الناقص، لا أعمدة مالية أو شخصية، وترويسة الجهة", () => {
  assert.match(js, /pageOn\("rbuild", \{/); assert.match(fs.readFileSync(path.join(ROOT, "src/modules/add.js"), "utf8"), /function openPal\(\)\{ SX\.sig = "";/);
  assert.match(js, /hookOn\("palAll", A => \{[\s\S]*?\}, "add235:_palAll235", \{ gate:/, "بوابة التخزين المؤقت عبر السجل (ARC-02)"); assert.match(js, /hookOn\("palAll", A0 => \{[\s\S]*?\}, "add235:_palAll235b"/);
  assert.match(js, /function palScore/); assert.match(js, /function palRender/);
  assert.match(js, /SX\.cache && SX\.sig === sig/, "الفهرس يُبنى مرة ويعاد عند التغير فقط");
  assert.match(js, /sbAll\(Q\.t/); assert.match(js, /r\.complete === false\) throw/);
  const Q = js.slice(js.indexOf("const RB_Q"), js.indexOf("const rbMos"));
  assert.doesNotMatch(Q, /iban|pid|amount|civil|phone|\bname\b/i);
  assert.match(js, /loadXLSX\(\)/); assert.match(js, /printArea\("#rb-sheet"\)/);
  for (const p of ["وزارة الشؤون الإسلامية", "إدارة العلاقات الخارجية", "قسم الجاليات ورعاية المهتدين وطلبة البعوث"]) assert.ok(js.includes(p), p);
  assert.match(js, /LSP\.set\("p", "jl-rb"/);   /* v248: مفتاح المستخدم والقسم عبر سياسة التخزين */
  assert.doesNotMatch(js, /<style/i);
  assert.match(css, /var\(--gold\)/); assert.match(css, /@media \(max-width:700px\)/);
});

test("app.js مبني من المصدر ويحوي الوحدة، وسطر سجل التحديثات", () => {
  const app = (rd("app.js") + rd("app-more.js")); assert.ok(app.includes("منشئ التقارير")); assert.ok(app.includes("sx-hl"));
  assert.ok(Object.keys(JSON.parse(rd("src/modules/chlog_ar.json"))).some(k => k.startsWith("v235:")));
});
