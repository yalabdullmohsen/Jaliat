// JL-PORTAL-CAL: التقويم في بوابة الجاليات (الشهر والأسبوع والخريطة) بكود مشترك مع إنجاز (brand/cal-core.js)، وأنشطة جالية الحساب فقط.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const K = require("../../brand/cal-core.js");
const PC = require("../../portal-cal.js");
const PN = require("../../portal-nav.js");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");
const iso = PC.iso;

test("المشترك: شبكة الشهر تبدأ بالسبت (5 أو 6 أسابيع)، وأحد الأسبوع، وإحداثيات المنطقة ثم المحافظة", () => {
  const c = K.monthCells(2026, 10); assert.equal(c.length, 35); assert.equal(c[0].getDay(), 6); assert.equal(iso(c[0]), "2026-10-31");
  assert.equal(K.monthCells(2026, 4).length, 42, "مايو 2026 يحتاج 6 أسابيع");
  assert.equal(iso(K.weekStartSun(new Date(2026, 10, 29), 0)), "2026-11-29"); assert.equal(iso(K.weekStartSun(new Date(2026, 11, 2), -1)), "2026-11-22");
  assert.ok(K.areaXY({ area: "الجابرية", name: "x" })); assert.ok(K.areaXY({ area: "منطقة مجهولة", gov: "حولي", name: "y" }), "بلا منطقة معروفة: المحافظة");
  assert.equal(K.areaXY({ area: "منطقة مجهولة", name: "z" }), null); assert.equal(Object.keys(K.GOV_C).length, 6);
});

test("إنجاز يستعمل المشترك نفسه بلا نسخة ثانية، والبناء يضمّنه أول الوحدات", () => {
  const a44 = rd("src/modules/add44.js"), b = rd("src/build.py"), base = rd("src/base/index.html"), a11 = rd("src/modules/add11.js");
  assert.match(a44, /const \{ AREA_XY, GOV_XY, GOV_C, areaXY \} = KWMAP;/); assert.doesNotMatch(a44, /const AREA_XY = \{/); assert.match(a44, /KWMAP\.loadMap\(lmapDraw\)/); /* v264: loadMap = Leaflet + بيانات خريطة الكويت المحلية */
  assert.match(base, /const cells = KWMAP\.monthCells\(y, m\)/); assert.match(a11, /return KWMAP\.weekStartSun\(dOf\(TODAY\), off\)/);
  assert.match(b, /'brand', 'cal-core\.js'/); assert.match((rd("app.js") + rd("app-more.js")), /KWMAP/);
  assert.match(rd("portal.html"), /<script src="brand\/cal-core\.js\?v=\d+"><\/script><script src="portal-cal\.js\?v=\d+"><\/script>/);
  assert.equal((rd("brand/cal-core.js").match(/vendor\/leaflet@1\.9\.4\/leaflet\.(?:js|css)"/g) || []).length, 2, "Leaflet نفسها فقط (مستضافة محليًا منذ v256)");
});

test("النشاط في اليوم: جارٍ، وضمن البداية والنهاية، وفي أيامه أو يومي؛ والملغى والمؤجل لا يظهران", () => {
  const a = PC.norm({ id: "a1", days: [2, 4], start: "2026-11-01", end: "2026-11-30", status: "" });
  assert.equal(PC.onDay(a, new Date(2026, 10, 24)), true); assert.equal(PC.onDay(a, new Date(2026, 10, 25)), false, "الأربعاء ليس من أيامه");
  assert.equal(PC.onDay(a, new Date(2026, 11, 1)), false, "بعد النهاية"); assert.equal(PC.onDay(a, new Date(2026, 9, 27)), false, "قبل البداية");
  assert.equal(PC.onDay(PC.norm({ id: "d", daily: true }), new Date(2026, 10, 25)), true);
  assert.equal(PC.onDay(PC.norm({ id: "x", days: [2], status: "ملغى" }), new Date(2026, 10, 24)), false);
  assert.equal(PC.norm({ id: "s", days: [1] }, { s: "2026-12-01" }).start, "2026-12-01", "البداية من starts في portal_me");
});

test("الخريطة: نقطة لكل مسجد بلون محافظته، والمنتهي خارجها، وما لا منطقة له يُعدّ ولا يُرسم", () => {
  const E = [PC.norm({ id: "1", mosque: "أ", area: "الجابرية", gov: "حولي", days: [1] }), PC.norm({ id: "2", mosque: "أ", area: "الجابرية", gov: "حولي", days: [2] }),
    PC.norm({ id: "3", mosque: "ب", area: "الجهراء القديمة", gov: "الجهراء", days: [3] }), PC.norm({ id: "4", mosque: "ج", area: "مجهولة", days: [3] }),
    PC.norm({ id: "5", mosque: "د", area: "حولي", gov: "حولي", days: [3], end: "2026-01-01" })];
  const P = PC.points(E, K, "2026-11-29");
  assert.equal(P.pts.length, 2); assert.equal(P.pts.find(x => x.m.name === "أ").L.length, 2);
  assert.equal(P.pts.find(x => x.m.name === "ب").color, K.GOV_C["الجهراء"]); assert.equal(P.miss.length, 1);
});

test("التنقل: «التقويم» تبويب داخل «أنشطتي» (الشريط باقٍ 5)، وروابط #calendar وأسبوع وخريطة", () => {
  assert.deepEqual(PN.parse("#calendar"), { tab: "acts", sub: "cal", view: "month" });
  assert.deepEqual(PN.parse("#calendar/week"), { tab: "acts", sub: "cal", view: "week" }); assert.deepEqual(PN.parse("#calendar/map"), { tab: "acts", sub: "cal", view: "map" });
  assert.equal(PN.parse("#calendar/x"), null); assert.equal(PN.tabsFor(false).length, 5);
  assert.match(rd("portal-cal.js"), /data-actd="' \+ e\(x\.id\) \+ '"/, "الضغط يفتح نافذة النشاط نفسها");
  assert.match(rd("portal-cal.js"), /location\.hash = "#activity\/" \+ encodeURIComponent\(x\.L\[0\]\.id\)/, "نقطة بنشاط واحد تفتحه");
});

test("الخادم: أنشطة جالية الحساب فقط بجلسة البوابة، بلا «كل الجاليات» ولا ملاحظات القسم", () => {
  const m = rd("docs/migrations/2026-11-30_portal_calendar.sql");
  assert.match(m, /declare a portal_accounts := pa_acc\(p_s, true\); me jsonb := portal_me\(p_s\);/); assert.match(m, /where ac\.id = any\(ids\)/);
  assert.doesNotMatch(m, /'notes'|'comm'|create table|alter table|insert |update |delete /i);
  assert.match(rd("docs/migrations/2026-11-30_portal_calendar.rollback.sql"), /drop function if exists public\.portal_me_calendar\(text\);/);
});
