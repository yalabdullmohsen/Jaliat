// DATA-10 (v219): حالة النشاط المشتقة في الخادم (act_effective_core) تطابق effAct في الواجهة.
// جدول SERVER أدناه ناتج فعلي من public.act_effective_core(a, doc, '2026-12-10') على قاعدة البيانات (10/12/2026)،
// والاختبار يشغّل effAct الحقيقي من src/base/index.html على الحالات نفسها ويقارن الحالة والبداية والنهاية والفاعلية.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const base = fs.readFileSync(path.join(ROOT, "src/base/index.html"), "utf8");
const MIG = fs.readFileSync(path.join(ROOT, "docs/migrations/2026-12-10_act_effective.sql"), "utf8");
const cut = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));

function loadEffAct(today, docs){
  const src = cut(base, "function effAct0(id, a){", "function sameLect(");
  const dOf = s => { if (!s) return null; const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const diffDays = (a, b) => Math.round((dOf(b) - dOf(a)) / 864e5);
  const docBy = Object.fromEntries(docs.map(d => [d.no, d]));
  return new Function("docBy", "mosBy", "TODAY", "WARN_DAYS", "diffDays", "slot", "lectNames", src + "; return effAct0;")(
    docBy, {}, today, 30, diffDays, () => null, () => []);
}

const CASES = {
  running_own_dates:        [{ status:"مجدول", start:"2026-11-01", end:"2027-03-01" }],
  ending_soon_own:          [{ status:"مجدول", start:"2026-11-01", end:"2027-01-09" }],
  ending_soon_edge31:       [{ status:"مجدول", start:"2026-11-01", end:"2027-01-10" }],
  ends_today:               [{ status:"مجدول", start:"2026-11-01", end:"2026-12-10" }],
  ended_yesterday:          [{ status:"مجدول", start:"2026-11-01", end:"2026-12-09" }],
  starts_today:             [{ status:"مجدول", start:"2026-12-10", end:"2027-06-01" }],
  upcoming:                 [{ status:"مجدول", start:"2026-12-11", end:"2027-06-01" }],
  finished_from_doc:        [{ status:"مجدول", doc:"D1" }, { no:"D1", start:"2026-01-01", end:"2026-06-30" }],
  running_from_doc:         [{ status:"مجدول", doc:"D2" }, { no:"D2", start:"2026-01-01", end:"2027-06-30" }],
  own_end_over_doc:         [{ status:"مجدول", doc:"D3", end:"2026-11-30" }, { no:"D3", start:"2026-01-01", end:"2027-06-30" }],
  own_start_over_doc:       [{ status:"مجدول", doc:"D4", start:"2027-01-01" }, { no:"D4", start:"2026-01-01", end:"2027-06-30" }],
  empty_strings_fallback:   [{ status:"مجدول", doc:"D5", start:"", end:"" }, { no:"D5", start:"2026-01-01", end:"2026-03-01" }],
  no_dates:                 [{ status:"مجدول" }],
  only_start:               [{ status:"مجدول", start:"2026-01-01" }],
  doc_missing:              [{ status:"مجدول", doc:"NOPE" }],
  cancelled_past:           [{ status:"ملغى", start:"2026-01-01", end:"2026-02-01" }],
  postponed:                [{ status:"مؤجل", start:"2026-01-01", end:"2027-02-01" }],
  completed_future:         [{ status:"مكتمل", start:"2026-01-01", end:"2027-02-01" }],
  stored_ongoing_but_ended: [{ status:"جارٍ", start:"2026-01-01", end:"2026-02-01" }],
  no_status:                [{ start:"2026-01-01", end:"2027-02-01" }],
  end_before_start:         [{ status:"مجدول", start:"2026-12-01", end:"2026-11-01" }],
  suspended_stored:         [{ status:"موقوف", start:"2026-01-01", end:"2027-02-01" }],
};

// ناتج الخادم: [status, start, end, live]
const SERVER = {
  running_own_dates:        ["جارٍ", "2026-11-01", "2027-03-01", true],
  ending_soon_own:          ["ينتهي قريباً", "2026-11-01", "2027-01-09", true],
  ending_soon_edge31:       ["جارٍ", "2026-11-01", "2027-01-10", true],
  ends_today:               ["ينتهي قريباً", "2026-11-01", "2026-12-10", true],
  ended_yesterday:          ["منتهٍ", "2026-11-01", "2026-12-09", true],
  starts_today:             ["جارٍ", "2026-12-10", "2027-06-01", true],
  upcoming:                 ["قادم", "2026-12-11", "2027-06-01", true],
  finished_from_doc:        ["منتهٍ", "2026-01-01", "2026-06-30", true],
  running_from_doc:         ["جارٍ", "2026-01-01", "2027-06-30", true],
  own_end_over_doc:         ["منتهٍ", "2026-01-01", "2026-11-30", true],
  own_start_over_doc:       ["قادم", "2027-01-01", "2027-06-30", true],
  empty_strings_fallback:   ["منتهٍ", "2026-01-01", "2026-03-01", true],
  no_dates:                 ["بلا تاريخ", "", "", false],
  only_start:               ["بلا تاريخ", "2026-01-01", "", false],
  doc_missing:              ["بلا تاريخ", "", "", false],
  cancelled_past:           ["ملغى", "2026-01-01", "2026-02-01", false],
  postponed:                ["مؤجل", "2026-01-01", "2027-02-01", false],
  completed_future:         ["مكتمل", "2026-01-01", "2027-02-01", true],
  stored_ongoing_but_ended: ["منتهٍ", "2026-01-01", "2026-02-01", true],
  no_status:                ["جارٍ", "2026-01-01", "2027-02-01", true],
  end_before_start:         ["منتهٍ", "2026-12-01", "2026-11-01", false],
  suspended_stored:         ["جارٍ", "2026-01-01", "2027-02-01", true],
};

test("effAct في الواجهة يطابق act_effective_core في الخادم لكل الحالات الاصطناعية", () => {
  assert.deepEqual(Object.keys(SERVER).sort(), Object.keys(CASES).sort());
  for (const [k, [a, doc]] of Object.entries(CASES)) {
    const e = loadEffAct("2026-12-10", doc ? [doc] : [])("x", a);
    assert.deepEqual([e.st, e.start, e.end, !!e.live], SERVER[k], k);
  }
});

test("الترحيل: الدالة المساعدة والدوال التسع تستخدم الحالة المشتقة، والتراجع يحفظ النصوص الأصلية", () => {
  const [up, down] = MIG.split("-- ======================= التراجع =======================");
  assert.ok(down, "قسم التراجع موجود");
  assert.match(up, /create or replace function public\.act_effective_core\(p_data jsonb, p_doc jsonb, p_today date\)/);
  assert.match(up, /revoke execute on function public\.act_effective_status\(jsonb, text, date\) from public, anon, authenticated;/);
  const fns = ["portal_me_calendar", "portal_info", "jlp_portal_me", "jlm_portal_lesson_start", "jlm_portal_me_reclink", "jlm_portal_me_rec_ctx", "jlm_acts_no_approval", "jln_daily_notify", "permit_check_act"];
  for (const f of fns) {
    const body = cut(up, `CREATE OR REPLACE FUNCTION public.${f}(`, "$function$;");
    assert.ok(body.length > 50, f);
    assert.match(body, /public\.act_effective(_status)?\(/, f + " يستخدم الحالة المشتقة");
    assert.ok(down.includes(`CREATE OR REPLACE FUNCTION public.${f}(`), f + " أصله في التراجع");
  }
  // التقويم لم يعد يعيد الحالة المخزنة ولا نهاية النشاط الخام
  const cal = cut(up, "CREATE OR REPLACE FUNCTION public.portal_me_calendar(", "$function$;");
  assert.doesNotMatch(cal, /'status', ac\.data->>'status'/);
  assert.doesNotMatch(cal, /'end', ac\.data->>'end'/);
  assert.doesNotMatch(up, /update\s+(public\.)?acts\b/i, "لا تعديل لبيانات acts");
});

test("تقويم البوابة: نشاط منتهٍ بالنهاية الفعلية لا يظهر في اليوم الحالي (PC.onDay)", () => {
  const PC = require(path.join(ROOT, "portal-cal.js"));
  const today = new Date(2026, 11, 10);
  // قبل v219: النهاية من النشاط فقط (فارغة) فيظهر؛ بعده: النهاية من الموافقة
  const before = PC.norm({ id:"1", status:"مجدول", start:"", end:"", days:[4] });
  const after = PC.norm({ id:"1", status:SERVER.finished_from_doc[0], start:SERVER.finished_from_doc[1], end:SERVER.finished_from_doc[2], days:[4] });
  assert.equal(PC.onDay(before, today), true);
  assert.equal(PC.onDay(after, today), false);
});

/* v388: النتائج من act_effective_core بعد ترحيل 2026-12-16_act_ends_with_approval */
test("النشاط لا يبقى جاريًا بعد انتهاء موافقته ولو كُتبت له نهاية أبعد", () => {
  const f = loadEffAct("2026-12-16", [{ no:"X1", start:"2026-06-01", end:"2026-12-10" }, { no:"X2", start:"2026-06-01", end:"2027-12-10" }]);
  const a = f("a", { status:"مجدول", doc:"X1", end:"2027-06-01" }), b = f("b", { status:"مجدول", doc:"X2", end:"2026-12-01" }), c = f("c", { status:"مجدول", doc:"X2" });
  assert.deepEqual([a.st, a.end, a.now], ["منتهٍ", "2026-12-10", false]); assert.deepEqual([b.st, b.now], ["منتهٍ", false]); assert.deepEqual([c.st, c.now], ["جارٍ", true]);
});

/* v396: قرار رئيس القسم بالاستمرار المؤقت؛ يطابق act_effective_core بعد ترحيل v393_owner_decisions */
test("الاستمرار المؤقت ext.until يمد النشاط بعد نهاية موافقته، والإيقاف لا يغيّر النهاية", () => {
  const src = cut(base, "function effAct0(id, a){", "function sameLect("), f = a => new Function("docBy", "mosBy", "TODAY", "WARN_DAYS", "diffDays", "slot", "lectNames", src + "; return effAct0;")({ D:{ start:"2026-06-01", end:"2026-12-01" } }, {}, "2026-12-16", 30, (x, y) => Math.round((new Date(y) - new Date(x)) / 864e5), () => null, () => [])("i", a);
  assert.equal(f({ doc:"D", status:"مجدول" }).st, "منتهٍ"); assert.equal(f({ doc:"D", status:"مجدول", ext:{ until:"2027-01-10" } }).st, "ينتهي قريباً"); assert.equal(f({ doc:"D", status:"مجدول", ext:{ stop:true } }).st, "منتهٍ");
});

