// JL-SREPORT: تقرير الخطبة الإلكتروني. سلوك التحقق والمسودة ومنع التكرار في البوابة (portal-sreport.js)،
// واللوحة الشهرية في إنجاز (src/modules/add186.js)، وضمانات الخادم في الـmigration (التحقق، RLS، إخفاء الرقم المدني).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const SR = require("../../portal-sreport.js");
const SRP = require("../../src/modules/add186.js");
const TODAY = "2026-11-29"; // أحد؛ آخر جمعة 2026-11-27

const full = () => Object.assign(SR.blank(TODAY), { khatib: "محمد عبد الله", civil: "290010112345", mosque: "مسجد الفاروق", gov: "حولي", title: "فضل بر الوالدين",
  axis: "أخلاق وأسرة", first: ["منزلة الوالدين"], second: ["صور من البر"], attend: "250", trans: "ملخص", trans_lang: "الإنجليزية", r_time: "5", r_prep: "4", r_inter: "4" });
const mem = () => { const m = {}; return { m, g: k => m["pc-" + k] || "", s: (k, v) => { if (v) m["pc-" + k] = v; else delete m["pc-" + k]; } }; };

test("الرقم المدني: 12 رقمًا، أوله 1-3، وتاريخ ميلاد صحيح؛ والأرقام العربية تُحوَّل", () => {
  assert.equal(SR.civilOk("290010112345"), true);
  for (const bad of ["29001011234", "2900101123456", "490010112345", "290133112345", "290230112345", "abc", ""]) assert.equal(SR.civilOk(bad), false, bad);
  assert.equal(SR.digits("٢٩٠٠١٠١١٢٣٤٥"), "290010112345");
  const R = full(); R.civil = "12345"; assert.equal(SR.check(R, 0, TODAY).civil, "الرقم المدني 12 رقمًا");
  R.civil = "290230112345"; assert.equal(SR.check(R, 0, TODAY).civil, "الرقم المدني غير صحيح، راجعوه");
});

test("لا إرسال بلا عنوان ولا بلا عنصر في كل خطبة، والنشاط يكفيه محور واحد", () => {
  const R = full(); assert.equal(SR.firstBad(R, TODAY), -1);
  R.title = " "; assert.equal(SR.firstBad(R, TODAY), 1); assert.ok(SR.check(R, 1, TODAY).title);
  R.title = "فضل بر الوالدين"; R.second = ["  "]; assert.equal(SR.check(R, 1, TODAY).second, "أضيفوا عنصرًا واحدًا على الأقل");
  R.first = [""]; assert.ok(SR.check(R, 1, TODAY).first);
  const A = full(); A.kind = "نشاط"; A.second = [""]; A.day = "2026-11-25"; assert.equal(SR.firstBad(A, TODAY), -1); assert.deepEqual(SR.payload(A).second, []);
});

test("التاريخ: الجمعة لخطبة الجمعة، ولا مستقبل، ولا أقدم من 120 يومًا؛ والافتراضي آخر جمعة", () => {
  assert.equal(SR.blank(TODAY).day, "2026-11-27"); assert.equal(SR.lastFri("2026-11-27"), "2026-11-27");
  const R = full();
  R.day = "2026-11-26"; assert.equal(SR.check(R, 0, TODAY).day, "تاريخ خطبة الجمعة يوافق يوم جمعة");
  R.day = "2026-12-04"; assert.equal(SR.check(R, 0, TODAY).day, "التاريخ بعد اليوم");
  R.day = "2026-07-03"; assert.equal(SR.check(R, 0, TODAY).day, "التاريخ أقدم من 120 يومًا");
});

test("الحضور والجودة: الأعداد في حدودها، ولغة الترجمة عند الترجمة، والتقييم 1-5", () => {
  const R = full(); R.attend = ""; R.lang_pct = "140"; R.trans = "كاملة"; R.trans_lang = ""; R.r_prep = "";
  const E2 = SR.check(R, 2, TODAY); assert.ok(E2.attend); assert.ok(E2.lang_pct); assert.ok(E2.trans_lang);
  assert.ok(SR.check(R, 3, TODAY).r_prep);
  R.attend = "٣٠٠"; assert.equal(SR.payload(R).attend, 300);
});

test("المسودة على الجهاز: تُحفظ وتُستعاد بالمفتاح نفسه (لا تضيع بانقطاع الشبكة)، والمرفقات غير المرفوعة لا تُحفظ", () => {
  const st = mem(), R = full(); R.step = 3; R.files = [{ path: "portal/a/b.jpg", t: "image/jpeg", thumb: "blob:x" }, { path: "", t: "audio/webm" }];
  SR.saveDraft(st, "الفلبينية", R);
  const D = SR.loadDraft(st, "الفلبينية");
  assert.equal(D.key, R.key); assert.equal(D.step, 3); assert.equal(D.title, R.title); assert.deepEqual(D.files, [{ path: "portal/a/b.jpg", t: "image/jpeg" }]);
  assert.equal(SR.loadDraft(st, "أخرى"), null, "مسودة كل جالية منفصلة");
  SR.clearDraft(st, "الفلبينية"); assert.equal(SR.loadDraft(st, "الفلبينية"), null);
  st.s("sr:x", "{bad json"); assert.equal(SR.loadDraft(st, "x"), null);
  const U = full(); U.files = [{ path: "" }]; assert.ok(SR.check(U, 4, TODAY).files, "لا إرسال قبل اكتمال الرفع");
});

test("منع التكرار: مفتاح واحد لكل مسودة يُرسل في كل محاولة، ومسودة جديدة مفتاحها مختلف", () => {
  const R = full(), p1 = SR.payload(R), p2 = SR.payload(R);
  assert.equal(p1.key, p2.key); assert.match(p1.key, /^[A-Za-z0-9-]{16,64}$/);
  assert.notEqual(SR.blank(TODAY).key, SR.blank(TODAY).key);
  const m = fs.readFileSync(require.resolve("../../docs/migrations/2026-11-29_sermon_reports.sql"), "utf8");
  assert.match(m, /client_key text not null unique/);
  assert.match(m, /select \* into ex from sermon_reports where client_key = k;\s*if found then/, "إعادة الإرسال تعيد التقرير نفسه");
  assert.match(m, /exception when unique_violation then/);
  assert.match(m, /sermon_reports_one_friday on public\.sermon_reports \(comm, mosque, day\) where kind = 'خطبة جمعة'/);
});

test("النسخ من خطبة سابقة: المحتوى بلا تاريخ ولا حضور ولا مرفقات، والرقم المدني يكمله الخادم ما دام الخطيب نفسه", () => {
  const P = { id: 7, kind: "خطبة جمعة", khatib: "محمد عبد الله", civil_tail: "2345", mosque: "مسجد الفاروق", gov: "حولي", title: "فضل بر الوالدين", data: { axis: "عبادات", first: ["أ"], second: ["ب"], attend: 300 } };
  const R = SR.fromPrev(P, TODAY);
  assert.equal(R.attend, ""); assert.deepEqual(R.files, []); assert.equal(R.day, "2026-11-27"); assert.deepEqual(R.first, ["أ"]);
  assert.equal(SR.check(R, 0, TODAY).civil, undefined); assert.equal(SR.payload(R).civil, ""); assert.equal(SR.payload(R).copy_of, 7);
  R.khatib = "خطيب آخر جديد"; assert.ok(SR.check(R, 0, TODAY).civil, "خطيب مختلف يحتاج رقمه");
});

test("التذكير: الجمعة والسبت فقط، ويختفي بعد تقرير تلك الجمعة", () => {
  assert.equal(SR.remindDue("2026-11-27", []), true); assert.equal(SR.remindDue("2026-11-28", []), true); assert.equal(SR.remindDue("2026-11-29", []), false);
  assert.equal(SR.remindDue("2026-11-28", [{ kind: "خطبة جمعة", day: "2026-11-27" }]), false);
  assert.equal(SR.remindDue("2026-11-28", [{ kind: "نشاط", day: "2026-11-27" }]), true);
});

test("الخادم: تحقق إلزامي، RLS بلا وصول مباشر، والرقم المدني للمشرف فقط، والمرفقات من مجلد الحساب", () => {
  const m = fs.readFileSync(require.resolve("../../docs/migrations/2026-11-29_sermon_reports.sql"), "utf8");
  assert.match(m, /alter table public\.sermon_reports enable row level security;/);
  assert.match(m, /revoke all on table public\.sermon_reports from public, anon, authenticated;/);
  assert.doesNotMatch(m, /create policy/i, "لا سياسة = لا قراءة مباشرة");
  assert.match(m, /declare a portal_accounts := pa_acc\(p_s\);/);
  for (const s of ["if not sr_civil_ok(civ) then", "أضيفوا عنصرًا واحدًا على الأقل في الخطبة الأولى", "أضيفوا عنصرًا واحدًا على الأقل في الخطبة الثانية", "اكتبوا عنوان الخطبة", "extract(isodow from d) <> 5"]) assert.ok(m.includes(s), s);
  assert.match(m, /left\(x, length\(pfx\)\) <> pfx/, "مرفق من حساب آخر مرفوض");
  assert.match(m, /'civil', case when sup then s\.civil else '••••••••' \|\| right\(s\.civil, 4\) end/);
  assert.match(m, /sup boolean := coalesce\(my_role\(\) in \('admin', 'editor'\), false\) and dept_ok\('com_m'\)/);
  assert.match(m, /'civil_tail', right\(s\.civil, 4\)/, "البوابة لا ترى الرقم كاملًا");
  assert.doesNotMatch(m.split("portal_me_sreport_ctx")[1].split("$f$;")[0], /'civil', s\.civil/);
  assert.match(m, /revoke all on function public\.staff_sreports\(text\), public\.staff_sreport_review\(bigint, text, text\) from public, anon;/);
  const rb = fs.readFileSync(require.resolve("../../docs/migrations/2026-11-29_sermon_reports.rollback.sql"), "utf8");
  assert.match(rb, /cron\.unschedule\('portal-sreport-remind'\)/); assert.doesNotMatch(rb, /^drop table/m, "التراجع لا يحذف تقارير أُرسلت");
});

test("اللوحة الشهرية: العدد لكل جالية، ومتوسط الحضور، والمحاور، والمتأخرون بعد انتهاء مهلة السبت", () => {
  assert.deepEqual(SRP.dueFridays("2026-11", TODAY), ["2026-11-06", "2026-11-13", "2026-11-20", "2026-11-27"]);
  assert.deepEqual(SRP.dueFridays("2026-11", "2026-11-28"), ["2026-11-06", "2026-11-13", "2026-11-20"], "جمعة أمس ما زالت في مهلتها");
  const rows = [{ comm: "أ", kind: "خطبة جمعة", day: "2026-11-06", data: { attend: 100, axis: "عقيدة" }, status: "معتمد" },
    { comm: "أ", kind: "خطبة جمعة", day: "2026-11-13", data: { attend: 200, axis: "عقيدة" }, status: "جديد" },
    { comm: "ب", kind: "نشاط", day: "2026-11-10", data: { axis: "عبادات" }, status: "جديد" }];
  const B = SRP.board(rows, ["أ", "ج"], "2026-11", TODAY);
  assert.equal(B.total, 3); assert.equal(B.avg, 150); assert.equal(B.approved, 1); assert.equal(B.fresh, 2);
  assert.deepEqual(B.axes, [["عقيدة", 2], ["عبادات", 1]]);
  const by = Object.fromEntries(B.comms.map(c => [c.comm, c]));
  assert.deepEqual(by["أ"].missing, ["2026-11-20", "2026-11-27"]); assert.equal(by["ج"].missing.length, 4); assert.deepEqual(by["ب"].missing, [], "جالية بلا خطب جمعة ليست متأخرة");
  assert.equal(B.late.length, 2); assert.equal(B.comms[0].comm, "ج");
});

test("PDF والنصوص: الجهة والشعار في الرأس، ولا كلمة «الأوقاف» في أي نص", () => {
  const ui = fs.readFileSync(require.resolve("../../src/modules/add186.js"), "utf8"), pt = fs.readFileSync(require.resolve("../../portal-sreport.js"), "utf8");
  assert.match(ui, /src="brand\/kw-logo\.png"/); assert.match(ui, /إدارة العلاقات الخارجية/); assert.match(ui, /مراقبة الجاليات والتعريف بالإسلام/);
  for (const s of [ui, pt]) assert.doesNotMatch(s, /الأوقاف/);
  assert.ok(fs.readFileSync(require.resolve("../../src/build.py"), "utf8").includes('"add186.js"'));
});
