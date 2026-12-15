// JL-LINK: «طلباتي» في البوابة بكل أنواع الطلبات وحالاتها. بيانات وهمية فقط.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const PR = require("../../portal-reqs.js");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");

test("الدمج: الطلبات العامة والبقية في قائمة واحدة، الأحدث أولًا، وثمانية حدًا", () => {
  const R = [{ no: 5, at: "2026-11-25T08:00:00Z" }, { no: 6, date: "2026-11-30" }];
  const X = [{ k: "renew", id: "2026-0001", at: "2026-11-28T08:00:00Z", st: "w" }, { k: "creport", id: 3, at: "2026-11-29T08:00:00Z", st: "ok" }];
  assert.deepEqual(PR.merge(R, X).map(x => x.k + (x.q ? x.q.no : "")), ["request6", "creport", "renew", "request5"]);
  assert.equal(PR.merge(Array.from({ length: 12 }, (_, i) => ({ no: i, at: "2026-11-0" + (i % 9 + 1) }))).length, 8);
});

test("الحالة الموحّدة لكل نوع", () => {
  assert.deepEqual(PR.pill({ k: "profile", st: "w" }), ["قيد المراجعة", null, "w"]);
  assert.deepEqual(PR.pill({ k: "creport", st: "w" }), ["بانتظار اطّلاع القسم", null, "w"]);
  assert.deepEqual(PR.pill({ k: "renew", st: "ok", no: 41 }), ["أُحيل إلى الطلب {0}", 41, ""]);
  assert.deepEqual(PR.pill({ k: "sreport", st: "note" }), ["ملاحظة من القسم", null, "w"]);
  assert.deepEqual(PR.pill({ k: "profile", st: "no" }), ["مرفوض", null, "no"]);
  assert.deepEqual(PR.pill({ k: "profile", st: "mu" }), ["ملغى", null, "mu"]);
  assert.equal(PR.pending([{ st: "w" }, { st: "ok" }, { st: "w" }]), 2);
});

test("العنوان: التجديد وعدمه بالموافقة، وتحديث بياناتي بالحقول", () => {
  assert.deepEqual(PR.title({ k: "renew", id: "2026-0001", answer: "نعم" }), ["تجديد الموافقة {0}", "2026-0001"]);
  assert.deepEqual(PR.title({ k: "renew", id: "2026-0001", answer: "لا" }), ["عدم تجديد الموافقة {0}", "2026-0001"]);
  assert.deepEqual(PR.title({ k: "profile", fields: ["phone", "iban"] }), ["تحديث بياناتي", null, ["رقم الهاتف", "الآيبان"]]);
});

test("التحميل: الفشل يظهر شريط «غير محدّث» ولا يُبتلع، والتحديث حي كل 60 ثانية", () => {
  const S = rd("portal-reqs.js");
  assert.match(S, /catch \(x\) \{ staleSet\("reqs", x/);
  assert.match(S, /setInterval\(\(\) => \{ if \(S_ && !document\.hidden && tab === "home"\) load\(true\); \}, 60e3\)/);
  assert.match(rd("portal.html"), /<script src="portal-reqs\.js\?v=3"><\/script>/);
  assert.match(rd("tools/check-portal-i18n.py"), /'portal-reqs\.js'/);
});

test("الشارة «قيد المراجعة» (.pill.w) لا ترث حشو حاوية الصفحة .w", () => {
  const css = rd("portal.html") + rd("portal-nav.css");
  assert.doesNotMatch(css, /(^|[}\s,])\.w\{/m, "حاوية الصفحة main.w فقط");
  assert.match(css, /main\.w\{max-width:680px/);
});

test("صف الطلب القابل للضغط (.rowb) بعرض البطاقة كاملًا", () => {
  assert.match(rd("portal.html"), /\.rowb\{all:unset;display:block;width:100%;box-sizing:border-box;cursor:pointer\}/);
});

test("التجديد: إذا أكّد الموظف الطلب يرى المنسق «جاري عمل اللازم»، وقبله «قيد المراجعة»", () => {
  assert.equal(PR.pill({ k: "renew", answer: "نعم", st: "w", staff: "جاري عمل اللازم" })[0], "جاري عمل اللازم");
  assert.equal(PR.pill({ k: "renew", answer: "نعم", st: "w" })[0], "قيد المراجعة");
});
