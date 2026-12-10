// v317: مكوّن «مسار المعاملة» المشترك. اختبار الدوال النقية (الاستخراج والتاريخ) بلا بيانات حقيقية.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..", "..");
const P = require(path.join(ROOT, "src/modules/add317.js"));
const SRC = fs.readFileSync(path.join(ROOT, "src/modules/add317.js"), "utf8");
const TODAY = "2026-12-11";

test("الحائز والإدارة: من sender وto_whom، وتنظيف الشرطة والرقم", () => {
  const r = P.wqPathParts({ sender: "إدارة مساجد محافظة حولي / #28105", to_whom: "مدير إدارة مساجد محافظة حولي", action_state: "لم يُتخذ إجراء" }, { today: TODAY });
  assert.match(r.holder, /إدارة مساجد محافظة حولي/);
  assert.ok(!r.holder.includes("#"));
  assert.match(r.admin, /إدارة مساجد/);
  assert.equal(r.state, "لم يُتخذ إجراء");
});

test("الحائز: إن كان sender تاريخًا يسقط إلى to_whom", () => {
  const r = P.wqPathParts({ sender: "2026/11/01", to_whom: "قسم الجاليات", status: "قيد الدراسة" }, { today: TODAY });
  assert.equal(r.holder, "قسم الجاليات");
  assert.equal(r.state, "قيد الدراسة"); // لا action_state → يسقط إلى status
});

test("منذ متى: من آخر إجراء (yyyy/mm/dd) ثم الإنشاء ثم تاريخ الكتاب", () => {
  assert.equal(P.wqPathSinceDays({ last_action: "2026/12/01 10:30" }, TODAY), 10);
  assert.equal(P.wqPathSinceDays({ created: "2026/12/09" }, TODAY), 2);
  assert.equal(P.wqPathSinceDays({ doc_date: "01/12/2026" }, TODAY), 10);
  assert.equal(P.wqPathSinceDays({}, TODAY), null);
  assert.equal(P.wqPathSinceDays({ last_action: "2026/12/15" }, TODAY), 0); // مستقبلي لا يصير سالبًا
});

test("wqPathDate يقبل الصيغ الثلاث ويرفض ما ليس تاريخًا", () => {
  assert.ok(P.wqPathDate("2026/11/03") instanceof Date);
  assert.ok(P.wqPathDate("03/11/2026") instanceof Date);
  assert.ok(P.wqPathDate("2026-11-03") instanceof Date);
  assert.equal(P.wqPathDate("90000000"), null);
});

test("مكوّن مشترك للاطلاع فقط: لا كتابة ولا اعتماد في مصدر الوحدة", () => {
  // لا استدعاءات كتابة في الدوال النقية ولا في طبقة الواجهة لهذا المكوّن
  assert.ok(!/\.rpc\(|\.insert\(|\.update\(|\.upsert\(|\.delete\(/.test(SRC), "المكوّن لا يكتب في القاعدة");
  assert.match(SRC, /للاطلاع فقط|تحليل للاطلاع/);
});
