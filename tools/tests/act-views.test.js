// v223 JL-ACT-VIEWS: مجموعات عرض الأنشطة (الحالية/القادمة/المنتهية/الملغاة والمؤجلة) موحّدة بين الخادم والنظام والبوابة،
// والافتراضي «الحالية والقادمة»، والمنتهية تبقى في التقويم بتمييز، و«انتهى موعده» لا يعني «نُفّذ».
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const MOD = rd("src/modules/add219.js"), CSS = rd("src/modules/add219.css"), MIG = rd("docs/migrations/2026-12-10_act_views.sql");
const PORTAL = rd("portal.html"), NAV = rd("portal-nav.js"), PC = require(path.join(ROOT, "portal-cal.js"));
const STATUSES = ["جارٍ", "ينتهي قريباً", "بلا تاريخ", "قادم", "منتهٍ", "مكتمل", "ملغى", "مؤجل", "", "غير معروف"];

/* actGroup الحقيقي من الوحدة */
const actGroup = new Function(MOD.slice(MOD.indexOf("function actGroup("), MOD.indexOf("/* قيم فلتر الحالة")) + "; return actGroup;")();
/* act_group في الخادم: يُقرأ جدول case من ملف الترحيل نفسه */
function sqlGroup(st){
  const body = MIG.slice(MIG.indexOf("create or replace function public.act_group"), MIG.indexOf("revoke execute on function public.act_group"));
  for (const m of body.matchAll(/when p_status (?:in \(([^)]*)\)|= '([^']*)') then '(\w+)'/g)) {
    const L = m[1] ? [...m[1].matchAll(/'([^']*)'/g)].map(x => x[1]) : [m[2]]; if (L.includes(st)) return m[3]; }
  return /else '(\w+)'/.exec(body)[1];
}

test("المجموعة نفسها في الخادم والنظام والبوابة لكل حالة مشتقة", () => {
  const exp = { "جارٍ":"now", "ينتهي قريباً":"now", "بلا تاريخ":"now", "قادم":"next", "منتهٍ":"past", "مكتمل":"past", "ملغى":"off", "مؤجل":"off" };
  for (const st of STATUSES) {
    const g = actGroup(st);
    if (exp[st]) assert.equal(g, exp[st], st);
    assert.equal(sqlGroup(st), g, "الخادم: " + st);
    assert.equal(PC.grp({ status: st }, "2026-12-10"), g, "البوابة: " + st);
  }
});

test("البوابة تأخذ grp من الخادم أولًا، وبلا حالة تشتقها من التواريخ", () => {
  assert.equal(PC.grp({ grp: "off", status: "جارٍ" }), "off");
  assert.equal(PC.grp({ end: "2026-12-01" }, "2026-12-10"), "past");
  assert.equal(PC.grp({ start: "2026-12-20", end: "2027-01-01" }, "2026-12-10"), "next");
  assert.equal(PC.grp({ start: "2026-12-01", end: "2027-01-01" }, "2026-12-10"), "now");
  const n = PC.norm({ id: "a", status: "منتهٍ", start: "2026-11-01", end: "2026-11-30", days: [0], exec: { n: 2 } });
  assert.equal(n.grp, "past"); assert.equal(n.live, true, "المنتهي يبقى في أيامه الأصلية في التقويم"); assert.deepEqual(n.exec, { n: 2 });
  assert.equal(PC.onDay(n, new Date(2026, 10, 29)), true);
  assert.equal(PC.norm({ id: "b", status: "ملغى", days: [0] }).live, false, "الملغى لا يظهر في التقويم");
});

test("الافتراضي «الحالية والقادمة» والفلاتر الواضحة في النظام", () => {
  assert.match(MOD, /: "active";/);
  for (const k of ["active", "now", "next", "past", "off"]) assert.match(MOD, new RegExp(`\\b${k}:\\[`));
  for (const t of ["الحالية والقادمة", "الحالية", "القادمة", "المنتهية", "الملغاة والمؤجلة", "الكل"]) assert.ok(MOD.includes(`"${t}"`), t);
  assert.match(rd("src/modules/add.js"), /st:"active", \.\.\.o/, "F0 الافتراضي active");
  assert.match(rd("src/build.py"), /def _auto\(ext\)/, "add219 تُضم تلقائيًا (v227)");
  assert.ok(!/<style/i.test(MOD), "لا <style> داخل JS");
  assert.match(CSS, /\.av-bar/); assert.match(CSS, /tr\[data-avg="past"\]/); assert.match(CSS, /\.av-all/);
});

/* محاكاة صغيرة لفلترة النظام عبر غلاف filterActs الحقيقي */
test("فلترة القوائم: الافتراضي يُخفي المنتهية والملغاة دون حذفها، وفلتر التنفيذ لا يستنتج من التاريخ", () => {
  const S = { view: "acts", f: {}, permits: [{ id: "p1", act_id: "x3" }], checkins: [{ permit_id: "p1", day: "2026-11-01", held: true }], srecs: [], aexec: null };
  const src = MOD.slice(MOD.indexOf("function actGroup("), MOD.indexOf("/* شريط المجموعات"))
    .replace("const _effAct219 = effAct;", "").replace(/effAct = function[\s\S]*?return e; \};/, "")
    .replace(/async function avExecLoad[\s\S]*?\n}\n/, "");
  const base = (L, f) => L.filter(e => !f.st || e.st === f.st);
  const filterActs = new Function("S", "_filterActs219", "fmt", "esc", src.replace("const _filterActs219 = filterActs;", "") + "; return { filterActs, actExec };")(S, base, x => x, x => x);
  const E = [["x1", "جارٍ"], ["x2", "قادم"], ["x3", "منتهٍ"], ["x4", "منتهٍ"], ["x5", "ملغى"], ["x6", "مؤجل"], ["x7", "بلا تاريخ"]].map(([id, st]) => ({ id, st, grp: actGroup(st) }));
  const ids = f => filterActs.filterActs(E, f).map(e => e.id).join(",");
  assert.equal(ids({}), "x1,x2,x7");
  assert.equal(ids({ st: "past" }), "x3,x4");
  assert.equal(ids({ st: "off" }), "x5,x6");
  assert.equal(ids({ st: "" }), "x1,x2,x3,x4,x5,x6,x7", "كل الحالات = الكل");
  assert.equal(ids({ st: "past_ok" }), "x3", "مؤكد فقط بمصدر حقيقي (تحقق الإمام)");
  assert.equal(ids({ st: "past_no" }), "x4", "المنتهي بلا مصدر = لم يُؤكد التنفيذ");
  assert.equal(ids({ st: "منتهٍ" }), "x3,x4", "القيم القديمة تعمل");
  S.checkins[0].held = false; assert.equal(filterActs.actExec("x3"), null, "تقرير «لم يُقم» ليس تأكيد تنفيذ");
});

test("الخادم: مصادر التنفيذ حقيقية فقط، ولا تعديل لبيانات acts ولا للصلاحيات القائمة", () => {
  const app = MIG.slice(MIG.indexOf("التطبيق"), MIG.indexOf("الاختبار ="));
  assert.match(app, /c\.held/); assert.match(app, /r\.kind = 'lesson'/);
  assert.match(app, /security invoker/); assert.match(app, /revoke execute on function public\.act_exec\(text\[\]\) from public, anon/);
  assert.ok(!/update\s+(public\.)?acts\b|insert\s+into\s+(public\.)?acts\b|alter\s+table|create\s+policy|drop\s+policy/i.test(app), "بلا تعديل بيانات أو سياسات");
  assert.match(MIG, /التراجع/); assert.match(MIG, /raise exception 'ROLLBACK_OK'/);
  assert.match(app, /'grp', public\.act_group/); assert.match(app, /'acts_off'/);
});

test("البوابة: فلاتر أنشطتي، والمنتهي «لم يُؤكد التنفيذ» ما لم يرد تأكيد، وتمييز التقويم", () => {
  assert.match(PORTAL, /let AVF="active"/);
  for (const k of ["active", "past", "off", "all"]) assert.ok(PORTAL.includes(`["${k}",`), k);
  assert.match(PORTAL, /I\.acts_off/);
  assert.match(PORTAL, /_t\("لم يُؤكد التنفيذ"\)/);
  assert.match(NAV, /تأكيد التنفيذ/);
  assert.match(rd("portal-cal.js"), /pc-past/); assert.match(rd("portal-cal.css"), /\.pc-d s\.e/);
  const langs = fs.readdirSync(path.join(ROOT, "portal-i18n")).filter(f => f.endsWith(".json"));
  for (const f of langs) { const d = JSON.parse(rd("portal-i18n/" + f));
    for (const k of ["الحالية والقادمة", "المنتهية", "الملغاة والمؤجلة", "الكل", "لم يُؤكد التنفيذ", "نُفّذ، {0} مرة مؤكدة", "تأكيد التنفيذ", "انتهت الموافقة في {0}", "{0} منتهٍ"]) assert.ok(d[k], f + ": " + k); }
});

test("v223b: شارة البوابة من الحالة المشتقة، والعدد من مصدر «الكل» بصيغة عربية، وخلية الموافقة تمتد بارتفاع الصف", () => {
  assert.match(PORTAL, /g==="next"\?'<span class="pill nx">'\+_t\("قادم"\)/, "القادم «قادم» لا «تنتهي قريباً»");
  assert.match(PORTAL, /const soon=a\.status\?a\.status==="ينتهي قريباً"/);
  assert.match(PORTAL, /const tot=G\.now\.length\+G\.next\.length\+G\.past\.length\+G\.off\.length;/);
  assert.ok(!PORTAL.includes('_t("{0} نشاط مسجّل لدى القسم",L.length)'));
  for (const k of ["نشاط واحد مسجّل لدى القسم", "نشاطان مسجّلان لدى القسم", "{0} أنشطة مسجّلة لدى القسم", "{0} نشاطًا مسجّلًا لدى القسم", "لا أنشطة مسجّلة لدى القسم"]) assert.ok(PORTAL.includes(`_t("${k}"`), k);
  assert.ok(!/\.ap-c\{[^}]*display:flex/.test(rd("src/modules/add66.css")), "td لا تكون flex");
  assert.match(rd("src/modules/add73.js"), /<td class="ap-c"><div class="ap-w">/);
});
