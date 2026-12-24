// JL-KHT: جدول خطباء الجاليات: التطبيع والبحث والإبراز والفرز وكشف النقص، وتطابق الحقول الإلزامية مع الخادم
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const src197 = fs.readFileSync(path.join(ROOT, "src/modules/add197.js"), "utf8");
/* fixRows صارت دالة واحدة في add191 (دُمج غلاف الخطباء فيها في D-02) */
const a191 = fs.readFileSync(path.join(ROOT, "src/modules/add191.js"), "utf8");
const src = a191.slice(a191.indexOf("function fixRows(){"), a191.indexOf("\nfunction vFix")) + "\n" + src197;
const load = khatibs => {
  const S = { khatibs:new Map(Object.entries(khatibs)), f:{} }, FX_K = {}, NK = [];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const document = { addEventListener(){} }, commNames = [], fxOpenAct = () => true;
  return new Function("S", "FX_K", "NK", "esc", "document", "commNames", "fxOpenAct", "GOVS", src + "; return { khNorm, khQ, khHit, khHl, khMiss, khRows, KH_REQ, fixRows, FX_K, NK };")
    (S, FX_K, NK, esc, document, commNames, fxOpenAct, ["العاصمة", "حولي", "الفروانية", "الأحمدي", "الجهراء", "مبارك الكبير"]);
};
const K = (o = {}) => ({ pri:"خطيب أ", pph:"5000 1111", pid:"200000000001", bak:"خطيب ب", bph:"60002222", bid:"200000000002", area:"منطقة", mosque:"مسجد", gov:"حولي", comm:"جالية", ...o });

test("التطبيع يتجاهل الهمزات والتاء المربوطة والألف المقصورة والتشكيل والأرقام الهندية", () => {
  const { khNorm } = load({});
  assert.equal(khNorm("أإآء"), "اااا");
  assert.equal(khNorm("مؤمن"), khNorm("مومن"));
  assert.equal(khNorm("الأئمة"), "الايمه");
  assert.equal(khNorm("مصطفى"), "مصطفي");
  assert.equal(khNorm("مُحَمَّدٌ"), "محمد");
  assert.equal(khNorm("عبـــد"), "عبد");
  assert.equal(khNorm("  أحمد   علي "), "احمد علي");
  assert.equal(khNorm("٥١٠٨٧"), "51087");
});

test("البحث يشمل كل الأعمدة ويقبل جزءًا من الرقم مع المسافات", () => {
  const { khHit, khQ } = load({}), k = K({ note:"ملاحظة مهمة", label:"اسم الجالية" });
  for (const q of ["خطيب ا", "خطيب ب", "مسجد", "جاليه", "منطقه", "حولي", "ملاحظه", "اسم الجاليه", "0001111", "٦٠٠٠٢", "2000000000", "50001111"]) assert.ok(khHit(k, khQ(q)), q);
  assert.ok(!khHit(k, khQ("غير موجود")));
  assert.ok(khHit(k, khQ("")));
});

test("الإبراز يحيط النص الأصلي بعلامة mark ويهرّب HTML", () => {
  const { khHl, khQ } = load({});
  assert.equal(khHl("الأئمة", khQ("الائمه")), '<mark class="kh-hl">الأئمة</mark>');
  assert.equal(khHl("5000 1111", khQ("01111"), true), '500<mark class="kh-hl">0 1111</mark>');
  assert.equal(khHl("<b>", khQ("x")), "&lt;b&gt;");
  assert.equal(khHl("مسجد <x>", khQ("مسجد")), '<mark class="kh-hl">مسجد</mark> &lt;x&gt;');
});

test("كشف النقص والتصفية والعداد والفرز الافتراضي", () => {
  const T = load({ a:K({ gov:"الفروانية", mosque:"ب" }), b:K({ bph:"", bid:" ", area:"" }), c:K({ gov:"العاصمة", mosque:"ج" }), d:K({ mosque:"أ" }) });
  assert.deepEqual(T.khMiss(K()), []);
  assert.deepEqual(T.khMiss(K({ bph:"", bid:" ", area:"" })), ["bph", "bid", "area"]);
  const r = T.khRows({});
  assert.equal(r.rows.length, 4); assert.equal(r.miss, 1);
  assert.deepEqual(r.rows.map(([id]) => id), ["c", "d", "b", "a"], "المحافظة ثم المنطقة ثم المسجد، والفارغ آخرًا");
  assert.equal(T.khRows({ kmiss:"1" }).rows.length, 1);
  assert.equal(T.khRows({ kgov:"حولي" }).rows.length, 2);
  assert.equal(T.khRows({ kgov:"حولي", kmiss:"1" }).rows.length, 1);
  assert.equal(T.khRows({ kgov:"العاصمة", kmiss:"1" }).miss, 0);
  assert.deepEqual(T.khRows({ ksort:"area", kdir:-1 }).rows.map(([id]) => id).at(-1), "b", "الفارغ آخرًا في كل اتجاه");
});

test("fixRows تضيف صفوف الخطباء الناقصة فيبقى العدد واحدًا في كل مكان", () => {
  const T = load({ a:K(), b:K({ pid:"" }) });
  const R = T.fixRows();
  assert.equal(R.length, 1);
  assert.deepEqual(R[0], { kind:"kh", key:"b", name:"مسجد", sub:"خطيب جمعة · جالية · حولي", k:["kh_pid"] });
  assert.equal(T.FX_K.kh_pid.f, "k-pid");
  assert.ok(T.NK.some(([k]) => k === "kh_missing"));
});

test("الحقول الإلزامية في الواجهة هي نفسها في دالة الخادم، والترحيل له ملف تراجع", () => {
  const sql = fs.readFileSync(path.join(ROOT, "docs/migrations/2026-12-01_kh_missing_notify.sql"), "utf8");
  const arr = sql.match(/unnest\(array\[([^\]]+)\]\)/)[1].split(",").map(s => s.trim().replace(/'/g, ""));
  assert.deepEqual(arr, load({}).KH_REQ);
  assert.match(sql, /notify_team\('kh_missing'/);
  assert.ok(fs.existsSync(path.join(ROOT, "docs/migrations/2026-12-01_kh_missing_notify.down.sql")));
  assert.match(fs.readFileSync(path.join(ROOT, "src/base/index.html"), "utf8"), /function vKhatibs0\(\)\{ return khView\(\); \}/);
  assert.ok(fs.readFileSync(path.join(ROOT, "src/build.py"), "utf8").includes('"add197.js"'));
  assert.ok(["app.js", "app-more.js"].map(f => fs.readFileSync(path.join(ROOT, f), "utf8")).join("").includes("بيانات ناقصة: "), "app.js مبني من المصدر");
});
