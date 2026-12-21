// JL-PERMIT-EPOCH: حالات التصاريح تُحتسب من settings.permit_epoch فقط، والتصاريح الصادرة لا تُمس، وإشعار نقص البيانات من الخادم
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const M = f => fs.readFileSync(path.join(__dirname, "../../src/modules", f), "utf8");
const a63 = M("add63.js"), a73 = M("add73.js");
const cut = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));

function load(S, aps){
  const src = cut(a63, "function permitSince(){", "/* أرقام منسقي الجالية") + "\n" + cut(a73, "function apPermit(e, a){", "function apBadge(");
  const addDays = (d, n) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  return new Function("S", "TODAY", "addDays", "apprCtx", "apprOf", "crsCovered", "crsGroup", src + "; return { permitSince, permitFresh, permitDue, permitNeeds, apPermit, apStage };")(
    S, "2026-12-10", addDays, () => ({}), e => aps[e.id], () => false, () => []);
}
const E = [{ id:"old", doc:"1-1", status:"قائم" }, { id:"new", doc:"2-2", status:"قائم" }, { id:"done", doc:"3-3", status:"قائم" }];
const aps = { old:{ k:"ok", date:"2026-11-26" }, new:{ k:"ok", date:"2026-12-02" }, done:{ k:"ok", date:"2026-12-05" } };

test("permitNeeds: الموافقات قبل permit_epoch لا تحتاج تصريحًا، وبعدها تحتاج", () => {
  const S = { E, permits:[{ act_id:"done", revoked:false }], grants:[], pdone:new Map(), permitEpoch:"2026-12-01T21:09:36+03:00" };
  const F = load(S, aps);
  assert.equal(F.permitSince(), "2026-12-01");
  assert.deepEqual(F.permitNeeds().map(x => x.e.id), ["new"]);
  assert.equal(F.permitFresh("2026-11-30"), false);
  assert.equal(F.permitFresh("2026-12-01"), true);
  assert.equal(F.permitDue(E[0]), false);
  assert.equal(F.permitDue(E[1]), true);
});

test("بلا permit_epoch يبقى السلوك القديم: آخر 45 يومًا", () => {
  const F = load({ E, permits:[], grants:[], pdone:new Map(), permitEpoch:"" }, aps);
  assert.equal(F.permitSince(), "2026-10-26");
  assert.deepEqual(F.permitNeeds().map(x => x.e.id).sort(), ["done", "new", "old"]);
});

test("صفحة الأنشطة: موافقة قديمة بلا تصريح لا تُعدّ «متبقي إصدار تصريح» ولا «صدر التصريح»", () => {
  const F = load({ E, permits:[{ act_id:"done", revoked:false }], grants:[], pdone:new Map(), permitEpoch:"2026-12-01T21:09:36+03:00" }, aps);
  assert.equal(F.apPermit(E[0], aps.old), "old");
  assert.equal(F.apPermit(E[1], aps.new), "need");
  assert.equal(F.apPermit(E[2], aps.done), "issued");
  assert.match(a73, /p === "old" \? "" : p === "need"/);
  assert.match(a73, /else if \(p !== "old"\) cnt\.ap_done\+\+/);
});

test("كل المؤشرات المبنية على التصاريح تمر بالمساعد نفسه", () => {
  assert.match(M("add96.js"), /RUN\(e\) && permitDue\(e, pc\)/, "«نشاط جارٍ بلا تصريح ساري»");
  assert.match(M("add91.js"), /permitNeeds\(\)\.some\(x => x\.e\.id === id\)/, "زر «إصدار تصريح» أعلى بطاقة النشاط");
  assert.match(a63, /S\.permitEpoch = \(data \|\| \[\]\)\.find\(r => r\.key === "permit_epoch"\)/, "يُحمَّل عند بدء التشغيل");
  assert.doesNotMatch(a63, /function permitNeeds\(\)\{ const since = addDays\(TODAY, -45\)/);
});

test("ترحيل الخادم: كشف الحقول الناقصة السبعة، منع التكرار، قاعدة من يملك الإصدار، ورجوع", () => {
  const D = path.join(__dirname, "../../docs/migrations");
  const up = fs.readFileSync(path.join(D, "2026-12-01_permit_epoch.sql"), "utf8"), down = fs.readFileSync(path.join(D, "2026-12-01_permit_epoch.down.sql"), "utf8");
  for (const f of ["اسم الشيخ", "المسجد", "التاريخ", "الأيام", "الوقت", "المنسق", "رقم هاتف المنسق"]) assert.ok(up.includes(`'${f}'::text`), f);
  assert.match(up, /miss_hash = h\) then return/, "لا يتكرر الإشعار لنفس النقص");
  assert.match(up, /role = 'admin' or coalesce\(can_permit, false\)/, "نفس canPermit()");
  assert.match(up, /ad < ep then return/, "لا إشعار لموافقة قبل permit_epoch");
  assert.match(up, /'#act:' \|\| p_id/, "رابط يفتح النشاط مباشرة");
  assert.match(up, /after insert or update of data on public\.acts/);
  assert.match(up, /after insert or update of approval on public\.watheqa_docs/);
  assert.doesNotMatch(up, /delete from public\.permits|delete from permits/i, "لا يُحذف أي تصريح");
  for (const x of ["acts_permit_miss", "watheqa_docs_permit_miss", "permit_miss_log", "permit_epoch"]) assert.ok(down.includes(x), x);
});
