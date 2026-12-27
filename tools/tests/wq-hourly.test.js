// قرار 27/12/2026: مزامنة وثيقة كل ساعة من 7 إلى 2 في أيام العمل، بالجسر المثبّت كما هو
const test = require("node:test"), assert = require("node:assert/strict"), { hour, plan } = require("../../src/modules/add312.js"), { plan: bridge } = require("../../bridge/sched.js");
const S = { enabled:true, tz:"Asia/Kuwait", daily_at:"07:00", hourly_to:"14:00", work_days:[0, 1, 2, 3, 4] }, k = s => Date.parse(s + ":00+03:00"), iso = s => new Date(k(s)).toISOString();
test("كل ساعة وقت الدوام، ولا شيء في الجمعة والسبت", () => { const due = (last, now) => { const s = hour(S, iso(last), k(now)), a = plan(s, iso(last), k(now)), b = bridge(s, iso(last), k(now)); assert.equal(a.due, b.due); return a; };
  assert.equal(due("2026-12-27T09:05", "2026-12-27T10:01").due, true); assert.equal(due("2026-12-27T10:02", "2026-12-27T10:40").due, false); assert.equal(due("2026-12-27T10:02", "2026-12-27T10:40").next, k("2026-12-27T11:00"));
  assert.equal(due("2026-12-27T14:03", "2026-12-27T20:00").due, false); assert.equal(due("2026-12-27T14:03", "2026-12-28T06:30").due, false); assert.equal(due("2026-12-27T14:03", "2026-12-28T07:01").due, true);
  assert.equal(due("2026-12-31T14:03", "2027-01-01T10:00").due, false, "الجمعة"); assert.equal(due("2026-12-31T14:03", "2027-01-02T10:00").due, false, "السبت"); assert.equal(due("2026-12-31T14:03", "2027-01-03T07:01").due, true, "الأحد"); });
test("بلا hourly_to تبقى مرة واحدة يوميًا", () => { const s = { ...S, hourly_to:undefined }; assert.equal(hour(s, "", k("2026-12-27T10:00")), s); });
