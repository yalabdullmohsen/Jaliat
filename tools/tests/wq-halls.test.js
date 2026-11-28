// JL-HALLS: لوحة «يحتاج مراجعة» (HREV في src/modules/add185.js). المحلّل نفسه مختبَر داخل القاعدة: select wq_hall_selftest() ⇒ 'ok'
// (7 حالات: وقت صريح، علامة النهاية تسري على البداية، لا تخمين بلا ص/م، قاعة خارج القائمة، قاعتان، صباحًا إلى ظهرًا، تاريخ مرجعي قبل الكتاب).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const H = require("../../src/modules/add185.js");

test("المتجاهل لا يظهر، والتعارض أولًا ثم الأحدث", () => {
  const v = H.view([
    { doc_id: "1", no: "2608-4004", reason: "لا وقت صريح" },
    { doc_id: "2", no: "2611-1953", reason: "تعارض", conflict_ids: ["b1"] },
    { doc_id: "3", no: "2611-6149", reason: "قاعة خارج القائمة" },
    { doc_id: "4", no: "2611-9999", reason: "x", dismissed: true },
  ]);
  assert.deepEqual(v.map(r => r.doc_id), ["2", "3", "1"]);
  assert.equal(H.isConflict(v[0]), true); assert.equal(H.isConflict(v[1]), false);
  assert.deepEqual(H.view(null), []);
});

test("الترحيل: لا كتابة فوق حجز قائم، ولا تخمين للوقت، والتراجع يحذف المولّد من وثيقة فقط", () => {
  const m = fs.readFileSync(require.resolve("../../docs/migrations/2026-11-28_wq_halls.sql"), "utf8");
  const rb = fs.readFileSync(require.resolve("../../docs/migrations/2026-11-28_wq_halls.rollback.sql"), "utf8");
  assert.match(m, /exception when exclusion_violation then/);
  assert.match(m, /تعارض مع حجز قائم \(لم يُكتب فوقه\)/);
  assert.match(m, /p2 := m\[6\]; if p2 is null then continue; end if;/, "وقت بلا علامة ص/م على نهايته يُترك للمراجعة");
  assert.match(m, /data->>'src' = 'watheqa' and data->>'watheqa_no' = root/, "الرفض يلغي حجوزات الكتاب المولّدة فقط");
  assert.match(rb, /delete from public\.bookings where data->>'src' = 'watheqa';/);
  assert.doesNotMatch(rb, /delete from public\.bookings;/);
});

test("JL-HALLS-2: الحالة من الرد الوارد (موافقة، رفض، تحويل، غير واضح) بنصوص حقيقية، والرفض قبل الموافقة", () => {
  const m = fs.readFileSync(require.resolve("../../docs/migrations/2026-11-28_wq_halls_replies.sql"), "utf8");
  assert.match(m, /if t ~ no_re then return 'no'; end if;\s*if t ~ ok_re then return 'ok'; end if;/, "«غير متاح» تُفحص قبل «متاح»");
  for (const no of ["2611-5137-03", "2610-2239", "2611-4785-02", "2601-6066", "2611-5137-02"]) assert.ok(m.includes(no), `مثال حقيقي ${no} في الاختبار الذاتي`);
  assert.match(m, /st := 'مبدئي';/, "لا رد بعد = مبدئي");
  assert.match(m, /update watheqa_hall_review set dismissed = true, reason = 'رُفض بالرد '/, "الرفض يحسم سؤال الطلب");
});

test("JL-HALLS-3: حجوزات وثيقة مرتبة بالتاريخ ثم الوقت، وعليها علامة التعارض، واليدوية خارجها", () => {
  const bks = [
    { id: "a", day: "2026-11-13", t_from: "16:00:00", data: { src: "watheqa" } },
    { id: "b", day: "2026-09-11", t_from: "15:00:00", data: { src: "watheqa" } },
    { id: "c", day: "2026-09-11", t_from: "09:00:00", data: { src: "watheqa" } },
    { id: "m", day: "2026-01-01", t_from: "08:00:00", data: { title: "يدوي" } },
  ];
  const T = H.timeline(bks, [{ conflict_ids: ["b"] }, { conflict_ids: ["a"], dismissed: true }]);
  assert.deepEqual(T.map(b => b.id), ["c", "b", "a"]);
  assert.deepEqual(T.map(b => b.conflict), [false, true, false]);
});

test("JL-HALLS-3: قائمة القاعات من الكتب بدليلها، والقاعتان الجديدتان في الواجهة", () => {
  const m = fs.readFileSync(require.resolve("../../docs/migrations/2026-11-28_wq_halls_list.sql"), "utf8");
  for (const s of ["'مسرح الجاليات'", "'صالة المحاضرات'", "'الخيمة الكبرى'", "'tic-omar'", "'tic-othman'"]) assert.ok(m.includes(s), s);
  for (const n of ["2609-6868", "2609-0815", "2601-4887", "2607-4734"]) assert.ok(m.includes(n), `الدليل ${n}`);
  assert.match(m, /selftest 8 \(لكل تاريخ وقته/); assert.match(m, /selftest 9 \(القاعة المنفية لا تُعدّ/);
  const ui = fs.readFileSync(require.resolve("../../src/modules/add12.js"), "utf8");
  assert.match(ui, /id:"tic-omar"/); assert.match(ui, /id:"tic-othman"/);
});

test("JL-HALLS (جواب يوسف على السؤال 9): حجز مسجد لا قاعة وتاريخه مضى يُتجاهل بلا حجز ولا حذف", () => {
  const m = fs.readFileSync(require.resolve("../../docs/migrations/2026-11-29_wq_halls_mosque.sql"), "utf8");
  assert.match(m, /حجز\\s\+\(ال\)\?\(مسجد\|جامع\)/, "المسجد بعد «حجز» مباشرة، فمسرح المسجد الكبير لا يدخل");
  assert.match(m, /dismissed = true/); assert.doesNotMatch(m, /delete from/i); assert.doesNotMatch(m, /insert into bookings/);
  assert.match(m, /< current_date/, "لا يُتجاهل ما لم يمض تاريخه");
  assert.match(m, /fail 2 \(مسرح المسجد الكبير\)/);
});

test("JL-HALLS-4: الحجز من الموافقة فقط ومن اليوم وقادمًا؛ الطلب بلا موافقة والمنتهي لا يظهران ولا يحجزان القاعة", () => {
  const bks = [
    { id: "ok", day: "2026-12-02", t_from: "16:00:00", status: "مؤكد", data: { src: "watheqa" } },
    { id: "req", day: "2026-12-05", t_from: "16:00:00", status: "طلب بلا موافقة", data: { src: "watheqa" } },
    { id: "old", day: "2026-11-01", t_from: "16:00:00", status: "منتهٍ", data: { src: "watheqa" } },
    { id: "past", day: "2026-11-28", t_from: "16:00:00", status: "مؤكد", data: { src: "watheqa" } },
  ];
  assert.deepEqual(H.timeline(bks, [], "2026-11-29").map(b => b.id), ["ok"]);
  const m = fs.readFileSync(require.resolve("../../docs/migrations/2026-11-29_wq_halls_approvals.sql"), "utf8");
  assert.match(m, /if d\.dir is not distinct from 'out' then[\s\S]*?return 'request';/, "الطلب الصادر لا يُنشئ حجزًا");
  assert.doesNotMatch(m.slice(m.indexOf("if d.dir is not distinct from 'out'"), m.indexOf("return 'request'")), /insert into bookings/);
  assert.match(m, /if cls is distinct from 'ok' then/, "الحجز من الموافقة فقط");
  assert.match(m, /at time zone 'Asia\/Kuwait'/); assert.match(m, /return 'past';/, "لا حجز لموعد مضى");
  assert.match(m, /where \(status in \('مبدئي', 'مؤكد'\)\)/, "طلب بلا موافقة/منتهٍ لا يحجزان القاعة");
  assert.match(m, /b\.status = 'مؤكد'/, "التعارض بين المؤكدة فقط");
  assert.doesNotMatch(m, /delete from public\.bookings/);
  const ui = fs.readFileSync(require.resolve("../../src/modules/add12.js"), "utf8");
  assert.match(ui, /BK_OFF = \["ملغى", "طلب بلا موافقة", "منتهٍ"\]/);
});
