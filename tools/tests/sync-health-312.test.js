// v312/v313 (B17): بطاقات لوحة سلامة المزامنة من wq_sync_health وحدها، ودرجة ثقة ربط الردود والموافقات.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..", "..");
const { cards } = require(path.join(ROOT, "src/modules/add312.js"));
const { wqLinkConf, WQL_MIN } = require(path.join(ROOT, "src/modules/add313.js"));
const SRC = f => fs.readFileSync(path.join(ROOT, "src/modules", f), "utf8");

const H = { dept: "com_m", at: "2026-12-10T17:00:00Z", last_sync: "2026-12-10T16:00:00Z", mode: "shadow", schedule_enabled: false, docs: 701,
  last_run: { at: "2026-12-10T16:00:00Z", counts: { read: 40, inserted: 2, updated: 3, unchanged: 30, excluded: 4, incomplete: 1, denied_dept: 0, failed: 0, duplicate_in_batch: 0, held_review: 1 } },
  excluded_24h: { excluded: 4, incomplete: 1, held_review: 1, "../secret": 9 }, att_queue: { unchecked: 600, complete: 70, needs_review: 2, weird: 5 },
  att_quarantined: 6, held_review: 1, requests_open: 0, requests_24h: { superseded: 10, unverified: 1, auth_wait: 1 } };

test("v312: البطاقات من wq_sync_health فقط، بأعداد ومفاتيح معروفة؛ المجهول يُهمل", () => {
  const now = Date.parse("2026-12-10T17:00:00Z"), c = cards(H, null, now);
  assert.equal(c.mode, "مقارنة"); assert.equal(c.last.tone, "ok"); assert.equal(c.sched.on, false);
  assert.deepEqual(c.run.rows.map(r => r[1]), [2, 3, 30, 4, 1, 0, 0], "الأعداد السبعة"); assert.equal(c.run.held, 1);
  assert.deepEqual(c.queue.map(q => q[2]), ["unchecked", "in_progress", "complete", "none_verified", "temp_failed", "needs_review"], "الحالات الست");
  assert.equal(c.qBad, 2); assert.equal(c.quar, 6); assert.equal(c.held, 1);
  assert.ok(!JSON.stringify(c).includes("secret") && !JSON.stringify(c).includes("weird"));
  assert.deepEqual(c.req24, [["بانتظار الدخول", 1], ["مغطاة بمزامنة أخرى", 10], ["غير متحقق", 1]]);
  assert.equal(cards({ ...H, att_quarantined: null }, null, now).quar, null, "المعزول للمالك ورئيس القسم فقط (الخادم يعيد null لغيرهما)");
  assert.equal(cards(null), null);
  // الجدولة مفعّلة: الموعد القادم من wq_sync_schedule
  const s = cards({ ...H, schedule_enabled: true }, { enabled: true, work_every_min: 15, off_every_min: 60, work_days: [0, 1, 2, 3, 4], work_from: "07:00", work_to: "14:30", tz: "Asia/Kuwait" }, now);
  assert.equal(s.sched.on, true); assert.equal(s.sched.next, "2026-12-10T17:00:00.000Z", "خميس 8 م: كل 60 دقيقة بعد آخر مزامنة");
});

test("v312: اللوحة لا تعرض مسارات ولا نصوص كتب ولا رسائل أخطاء، وتختفي إن لم توجد الدالة أو رفضها الخادم", () => {
  const s = SRC("add312.js");
  assert.match(s, /sb\.rpc\("wq_sync_health", \{ p_dept:null \}\)/);
  assert.match(s, /\["PGRST202", "42883", "42501"\]\.includes\(error\.code\)[^\n]*WQS\.off = true/);
  const panel = s.slice(s.indexOf("function wqsPanel"), s.indexOf("const _vWatheqa312"));
  assert.doesNotMatch(panel, /\.path|att_meta|\.body|\.subj|error\.message|last_error/);
  assert.match(s, /sb\.rpc\("wq_review_release", \{ p_hold:\+b\.dataset\.wqshold, p_apply:apply \}\)/);
  assert.match(s, /const boss = c\.quar != null/, "أزرار القرار للمالك ورئيس القسم فقط");
});

test("v313: الثقة عالية للتسلسل والرقم المرجعي المطابق وقرار الموظف، ومنخفضة للنص وحده (بحاجة لمراجعة)", () => {
  const p = { id: "500", no: "1234-2026" }, w = o => ({ id: "900", parent: "500", refs: [], ...o });
  assert.equal(wqLinkConf(w({ parent_by: "thread" }), p).level, "high");
  for (const by of ["wqx_thread", "wqx_ref"]) assert.equal(wqLinkConf(w({ parent_by: by }), p).level, "high", "ربط مزامنة وثيقة بمعرّف");
  assert.equal(wqLinkConf(w({ parent_by: "ref", refs: ["2026-1234"] }), p).level, "high", "الرقم بأي ترتيب");
  assert.equal(wqLinkConf(w({ parent_by: "match", refs: ["1234 - 2026"] }), p).level, "high", "الرقم موجود فعلًا ولو كان الربط بالتشابه");
  const low = wqLinkConf(w({ parent_by: "match" }), p); assert.equal(low.level, "low"); assert.equal(low.review, true); assert.ok(low.score < WQL_MIN);
  assert.equal(wqLinkConf(w({ parent_by: "ref", refs: ["9999-2026"] }), p).review, true, "ref بلا رقم فعلي");
  assert.equal(wqLinkConf(w({ parent_by: "match" }), p, true).review, false, "تأكيد الموظف في جلسته");
  assert.equal(wqLinkConf(w({ parent_by: "human" }), p).score, 1);
  assert.equal(wqLinkConf(w({}), { id: "1" }), null); assert.equal(wqLinkConf(null, p), null);
});

test("v313: wqParent/wqKids (أساس الموافقة والتصاريح والأنشطة) لا تعيد إلا الربط الموثوق", () => {
  const s = SRC("add62.js");
  assert.match(s, /const wqParent = w => \{ const p = wqParentAny\(w\); return p && wqLinkOk\(w, p\) \? p : null; \};/);
  assert.match(s, /const wqKids = o => S\.wq\.filter\(x => x\.parent === o\.id && wqLinkOk\(x, o\)\);/);
  assert.match(SRC("add17.js"), /reply\.has\(w\.parent\) && wqParent\(w\)\) reply\.set/); /* wqIndex دُمج غلافه في add17 (D-02) */
  const s3 = SRC("add313.js");
  assert.doesNotMatch(s3, /sb\.from\(/, "لا كتابة مباشرة على الجداول من الواجهة");
  assert.deepEqual([...s3.matchAll(/sb\.rpc\("([a-z_]+)"/g)].map(m => m[1]), ["wq_link_confirm"], "الكتابة الوحيدة: تأكيد الربط عبر دالة B18 المدققة");
});
