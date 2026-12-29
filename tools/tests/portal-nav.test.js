// JL-PORTAL-NAV: التصاريح، والتنقل بخمسة أزرار، والروابط العميقة، والبحث بالتطبيع العربي في بوابة الجاليات (portal-nav.js)،
// وضمانات دالتي الخادم الجديدتين، ونقر الإشعار في sw.js.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const PN = require("../../portal-nav.js");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");

test("الروابط العميقة: التبويبات والتفاصيل، وما سواها (ومنه #s= للجلسة) لا يُعدّ رابطًا", () => {
  assert.deepEqual(PN.parse(""), { tab: "home" }); assert.deepEqual(PN.parse("#permits"), { tab: "permits" }); assert.deepEqual(PN.parse("#acts"), { tab: "acts", sub: "list" });
  assert.deepEqual(PN.parse("#activity/a17"), { tab: "acts", kind: "activity", id: "a17" });
  assert.deepEqual(PN.parse("#permit/5f0c-11"), { tab: "permits", kind: "permit", id: "5f0c-11" });
  // JL-BOOKS: روابط الكتب القديمة تفتح الأنشطة، ولا يُعرض كتاب
  assert.deepEqual(PN.parse("#approval/2611-6148"), { tab: "acts", sub: "list" });
  assert.deepEqual(PN.parse("#approvals"), { tab: "acts", sub: "list" });
  for (const h of ["#s=abc123", "#r=x", "#permit/", "#unknown", "#activity"]) assert.equal(PN.parse(h), null, h);
  for (const [k, id] of [["permit", "a b/ج"], ["activity", "a1"]]) assert.deepEqual(PN.parse(PN.href(k, id)).id, id, "ذهاب وإياب " + k);
});

test("التطبيع العربي: الهمزات والتاء المربوطة والألف المقصورة والتشكيل والتطويل والأرقام الهندية", () => {
  assert.equal(PN.norm("الإِمَامُ"), "الامام"); assert.equal(PN.norm("الصلاة"), "الصلاه"); assert.equal(PN.norm("مصطفى"), "مصطفي");
  assert.equal(PN.norm("مؤذن  ـ  جزائري"), "موذن جزايري"); assert.equal(PN.norm("٢٦١١-٦١٤٨"), "2611-6148"); assert.equal(PN.norm("آمنة"), "امنه");
});

test("البحث: بالرقم (بشرطة أو بدونها أو بأرقام هندية) وبالاسم بعد التطبيع، والمطابقة التامة للرقم أولًا", () => {
  const D = { acts: [{ id: "a1", type: "درس ديني", title: "تفسير", mosque: "مسجد الإمام أحمد", lect: "الشيخ مصطفى", doc: "2611-6148" }],
    approvals: [{ no: "2611-6148", subj: "دروس الجالية", acts: [{ mosque: "مسجد الإمام أحمد", title: "تفسير" }] }],
    permits: [{ id: "p1", no: "JL-20261030-002", kind: "حلقة تحفيظ", place: "مسجد الصلاة", sheikh: "عبد الله" }] };
  // JL-BOOKS: الموافقات (الكتب) لا تظهر في البحث، والنشاط يبقى
  assert.deepEqual(PN.search("مسجد الامام", D).map(r => r.kind).sort(), ["activity"]);
  assert.equal(PN.search("٢٦١١٦١٤٨", D)[0].kind, "activity", "رقم بلا شرطة وبأرقام هندية");
  assert.ok(!PN.search("2611-6148", D).some(r => r.kind === "approval"));
  assert.equal(PN.search("JL-20261030-002", D)[0].exact, true);
  assert.deepEqual(PN.search("الصلاة", D).map(r => r.id), ["p1"]); assert.deepEqual(PN.search("مصطفي", D).map(r => r.id), ["a1"]);
  assert.deepEqual(PN.search("ا", D), [], "حرف واحد لا يبحث"); assert.deepEqual(PN.search("غير موجود", D), []);
});

test("الشريط: 5 أزرار بحد أقصى، و«التصاريح» بجانب «أنشطتي»، و«حسابي» خارج الشريط (في الصورة الرمزية)", () => {
  const T = PN.tabsFor(false).map(t => t[0]); assert.ok(T.length <= 5); assert.equal(T.length, PN.MAX_TABS);
  assert.equal(T.indexOf("permits"), T.indexOf("acts") + 1); assert.ok(!T.includes("me"));
  assert.deepEqual(PN.tabsFor(true).map(t => t[0]), ["home", "acts", "permits"]);
  assert.match(rd("portal.html"), /id="av" hidden data-tab="me"/, "الصورة الرمزية تفتح «حسابي»");
});

test("التصاريح: النوع والحالة وتنبيه ما ينتهي خلال 14 يومًا", () => {
  assert.equal(PN.kindTitle("درس ديني"), "تصريح إلقاء درس"); assert.equal(PN.kindTitle("حلقة تحفيظ"), "تصريح حلقة"); assert.equal(PN.kindTitle("دورة علمية"), "تصريح دورة علمية"); assert.equal(PN.kindTitle(""), "تصريح إلقاء درس");
  const t = "2026-11-29";
  assert.deepEqual(PN.pstate({ until: "2026-12-05" }, t), { st: "ساري", d: 6, soon: true });
  assert.equal(PN.pstate({ until: "2027-01-30" }, t).soon, false); assert.equal(PN.pstate({ until: "2026-11-01" }, t).st, "منتهٍ");
  assert.equal(PN.pstate({ until: "2026-12-05", status: "ملغى" }, t).soon, false);
});

test("الدخول والإشعارات والتثبيت: الرابط لا يُمسح إلا رابط الجلسة، والإشعار يفتح الرابط في البوابة المفتوحة، والنطاق يشمل الروابط", () => {
  const p = rd("portal.html");
  assert.match(p, /if\(hs\|\|oldR\)history\.replaceState\(null,"",location\.pathname\);/);
  assert.match(p, /<script defer src="portal-nav\.js\?v=\d+"><\/script>/);
  const sw = rd("sw.js"); assert.match(sw, /c\.url\.includes\(link\.split\('#'\)\[0\]\)/); assert.match(sw, /if\(!pg\|\|link\.includes\('#'\)\)c\.postMessage\(\{type:'open',link\}\)/);
  const m = JSON.parse(rd("portal.webmanifest")); assert.equal(m.start_url, "portal.html"); assert.equal(m.scope, "./");
  const nav = rd("portal-nav.js"); assert.match(nav, /sessionStorage\.setItem\("pc-route"/, "الرابط يُحفظ حتى الدخول"); assert.match(nav, /addEventListener\("hashchange", route\)/);
});

test("الخادم: قراءة مقيّدة بجلسة البوابة وجالية الحساب، بلا رقم مدني ولا رمز تحقق، وإخفاء الأرقام الطويلة في نص الكتاب", () => {
  const m = rd("docs/migrations/2026-11-30_portal_permits_approval.sql");
  assert.match(m, /declare a portal_accounts := pa_acc\(p_s, true\); me jsonb := portal_me\(p_s\);/);
  assert.match(m, /p\.act_id = any\(ids\) or \(a\.role = 'شيخ'/);
  assert.match(m, /x->>'comm' = a\.comm/); assert.match(m, /raise exception 'الموافقة غير موجودة'/);
  assert.match(m, /regexp_replace\(coalesce\(w\.body, ''\), '\[0-9٠-٩\]\{12\}', '••••••••••••', 'g'\)/);
  assert.doesNotMatch(m, /'code'|civil|'notes'/, "لا رمز تحقق ولا رقم مدني ولا ملاحظات داخلية");
  assert.doesNotMatch(m, /create table|alter table|create policy|insert |update |delete /i, "إضافي للقراءة فقط");
  assert.match(rd("docs/migrations/2026-11-30_portal_permits_approval.rollback.sql"), /drop function if exists public\.portal_me_permits\(text\);/);
});
