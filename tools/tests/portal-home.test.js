// JL-PORTAL-HOME (v239): منطق «ما ينتظرك» والمسودة والتحقق الفوري والنسخ من نشاط سابق في البوابة (PH_ في portal-home.js).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const PH = require("../../portal-home.js");
const root = path.join(__dirname, "../..");
const T0 = "2026-12-10";
const I = {
  comm: "الإندونيسية", me: { name: "منسق", role: "منسق" },
  approvals: [{ no: "1", end: "2026-12-24", answer: null }, { no: "5", end: "2026-12-25" }, { no: "2", end: "2026-12-20", answer: "نعم" }, { no: "3", end: "2027-06-01" }, { no: "4", end: "2026-12-15" }],
  requests: [{ no: 10, kind: "جديد", status: "قيد المراجعة", reply: "أرفق السيرة" }, { no: 11, kind: "جديد", status: "معتمد", reply: "تم" }, { no: 12, kind: "استفسار", reply: "الجواب" },
    { no: 13, kind: "استفسار" }, { no: 14, kind: "تجديد", status: "قيد المراجعة", reply: "x", done: true }],
  permits: [{ id: "a", until: "2026-12-17" }, { id: "b", until: "2027-03-01" }, { id: "c", until: "2026-12-01" }],
  acts: [{ type: "درس ديني", mosque: "م1", days: [1, 9], time: "بعد صلاة المغرب", lect: "ش1", title: "ع" }, { type: "درس ديني", mosque: "م1", days: [1], time: "بعد صلاة المغرب", lect: "ش1" },
    { type: "نوع غريب", mosque: "م2", time: "وقت غريب", lect: "ش2" }, { type: "درس ديني", mosque: "" }],
};

test("ما ينتظرك: الموافقات بلا رد أولًا بالأقرب، ثم ردود الطلبات المفتوحة، ثم الرسائل غير المقروءة، ثم التصاريح، والمُجاب آخرًا", () => {
  const r = PH.todo(I, T0, []);
  assert.deepEqual(r.items.map(x => x.k + ":" + (x.a?.no || x.q?.no || x.p?.id)), ["renew:4", "renew:1", "reply:10", "msg:12", "permit:a", "ans:2"]);
  assert.equal(r.wait, 5);
});
test("تصريح صدر حديثًا يظهر أولًا مرة واحدة حتى يُفتح، ولا يُعد مطلوبًا من المنسق", () => {
  const pm = [{ id: "n1", issued: "2026-12-10" }, { id: "n2", issued: "2026-12-06" }, { id: "n3", issued: "2026-12-01" }, { id: "n4" }], r = PH.todo(I, T0, ["p:n2"], pm);
  assert.deepEqual([r.items[0].k, r.items[0].N.map(p => p.id), r.wait], ["pnew", ["n1"], 5]); assert.ok(!PH.todo(I, T0, ["p:n1", "p:n2"], pm).items.some(x => x.k === "pnew"));
});
test("الرسالة المقروءة على الجهاز لا تُعد، والطلب المنفَّذ أو النهائي لا يُعد ردًا ينتظر", () => {
  const r = PH.todo(I, T0, ["12"]);
  assert.ok(!r.items.some(x => x.k === "msg"));
  assert.ok(!r.items.some(x => x.q && [11, 14].includes(x.q.no)));
  assert.deepEqual(PH.todo({}, T0, []), { items: [], wait: 0 });
});
test("النسخ من نشاط سابق: فريد، ويضبط النوع والوقت على القوائم المسموحة، والأيام 0-6 فقط", () => {
  const R = PH.recent(I, ["درس ديني", "محاضرة دينية"], ["بعد صلاة المغرب"]);
  assert.equal(R.length, 2);
  assert.deepEqual(R[0], { type: "درس ديني", mosRaw: "م1", title: "ع", time: "بعد صلاة المغرب", lect: "ش1", days: [1] });
  assert.equal(R[1].type, "درس ديني"); assert.equal(R[1].time, "");
  assert.deepEqual(PH.lects(I), ["ش1", "ش2"]);
});
test("التحقق: نفس قواعد الإرسال، ومع ملف PDF يكفي المسجد، والنشاط غير المسجل يطلب تاريخ البداية", () => {
  assert.deepEqual(PH.check({}, false, false).map(x => x[0]), ["mosRaw", "title", "summary", "days", "time", "lectOk"]);
  assert.deepEqual(PH.check({ mosRaw: "م" }, true, false), []);
  const K0 = { mosRaw: "م", days: [1], time: "ت", lectOk: "معتمد" };
  /* كل نوع بأسئلته: ما لا يُسأل عنه لا يُطلب، ورسالته بلفظه */
  assert.deepEqual(PH.check({ mosRaw: "م", days: [1], time: "ت", lectOk: "معتمد" }, false, false, { t: "", s: "" }), []);
  assert.deepEqual(PH.check({ mosRaw: "م", days: [1], time: "ت" }, false, false, { t: 1, te: "اختر البرنامج", s: 1, se: "اختر الفئة", qe: "المحفّظ" }).map(x => x[1]), ["اختر البرنامج", "اختر الفئة", "المحفّظ"]);
  assert.deepEqual(PH.check({ ...K0, start: "2027-02-10", end: "2027-02-01" }, false, false, { d: [1, 2] }).map(x => x[0]), ["end"]);
  assert.deepEqual(PH.check({ ...K0, end: "2027-02-01" }, false, false, { d: [1, 2] }).map(x => x[0]), ["start"], "نهاية دورة بلا بداية");
  assert.deepEqual(PH.check({ ...K0, start: "2027-02-10", end: "2027-02-01" }, false, false, {}), [], "تاريخ لا يظهر لا يمنع الإرسال");
  const lec = (start, days) => PH.check({ ...K0, start, days }, false, false, { d: [1] }, "2027-01-01").map(x => x[1]);
  assert.deepEqual(lec("2027-02-03", [3]), []); assert.deepEqual(lec("2027-02-03", [5]), ["اليوم لا يطابق تاريخ المحاضرة"]); assert.deepEqual(lec("2020-02-05", [3]), ["هذا التاريخ مضى"]);
  const ok = { mosRaw: "م", title: "ع", summary: "ن", days: [1], time: "ت", lectOk: "معتمد" };
  assert.deepEqual(PH.check(ok, false, false), []);
  assert.deepEqual(PH.check(ok, false, true).map(x => x[0]), ["start"]);
  assert.deepEqual(PH.check({ ...ok, start: "2026-12-10", end: "2026-12-01" }, false, true).map(x => x[0]), ["end"]);
});
test("المسودة: الفارغة لا تُحفظ، والمحفوظة تحمل الحقول المهمة فقط، والمفتاح ثابت لكل حساب", () => {
  assert.equal(PH.pack({ kind: "جديد", acts: [{ type: "درس ديني" }] }), null);
  const p = PH.pack({ kind: "تجديد", ref: "9", org: "جهة", nt: "", acts: [{ title: "ع", days: [], x: 1 }], at: "t" });
  assert.deepEqual(p, { v: 1, at: "t", kind: "تجديد", ref: "9", org: "جهة", nt: "", acts: [{ title: "ع" }] });
  assert.equal(PH.key(I), PH.key({ ...I })); assert.notEqual(PH.key(I), PH.key({ ...I, comm: "أخرى" }));
  assert.match(PH.key(I), /^draft-[a-z0-9]+$/);
});
test("الربط: البوابة تحمّل portal-home بعد بقية الوحدات، وlocalStorage داخل try/catch، ولا وسم style داخل JS", () => {
  const html = fs.readFileSync(path.join(root, "portal.html"), "utf8"), js = fs.readFileSync(path.join(root, "portal-home.js"), "utf8");
  assert.ok(html.indexOf("portal-home.js?v=") > html.indexOf("portal-reclink.js?v="));
  assert.match(html, /portal-home\.css\?v=\d/);
  assert.ok(!/<style/i.test(js));
  assert.ok(!/localStorage\./.test(js.replace(/\/\*[\s\S]*?\*\//g, "")), "الوصول للتخزين عبر LS وlsGet/lsSet المحميّة فقط");
});
test("صفحة تأكيد الخطبة: الرابط ورمزه والدالتان كما هي، والترجمة من portal-i18n", () => {
  const s = fs.readFileSync(path.join(root, "sermon.html"), "utf8");
  assert.match(s, /location\.hash\.slice\(1\)/); assert.match(s, /"sermon_info",\{p_token:TK\}/); assert.match(s, /"sermon_confirm",\{p_token:TK\}/);
  assert.match(s, /portal-i18n\//); assert.match(s, /dw===5\|\|dw===6/);
});
test("صفحة التحقق: مفتاح واحد يستعمله التحقق وتقرير الإمام وتنزيل الملف الرسمي", () => {
  const s = fs.readFileSync(path.join(root, "verify.html"), "utf8");
  assert.equal((s.match(/const AK="eyJ/g) || []).length, 1); assert.equal((s.match(/apikey:AK,Authorization:"Bearer "\+AK/g) || []).length, 3);
  assert.match(s, /functions\/v1\/permit-file/); assert.ok(!/html2canvas|jspdf/i.test(s), "لا نسخة تُرسم بلا توقيع");
});
/* v799: وقت الجمعة في «طلب جديد» (40 درسًا جاريًا به ولم يكن في القائمة)، وليوم الجمعة وحده كقاعدة الموظفين */
test("«بعد صلاة الجمعة»: في قائمة الوقت، وليوم الجمعة وحده", () => {
  const h = fs.readFileSync(path.join(__dirname, "../../portal.html"), "utf8"), line = a => h.slice(h.indexOf(a), h.indexOf("\n", h.indexOf(a)));
  const { TIMES, jumBad } = new Function(line("const DAYS=[") + "\n" + line("const JUM=") + ";return{TIMES,jumBad}")(), T = "بعد صلاة الجمعة";
  assert.ok(TIMES.includes(T)); assert.equal(jumBad({ time:T, days:[5] }), false); assert.equal(jumBad({ time:T, days:[1, 5] }), true); assert.equal(jumBad({ time:T, days:[] }), false); assert.equal(jumBad({ time:"بعد صلاة العصر", days:[1] }), false);
  assert.equal(PH.recent({ acts:[{ type:"درس ديني", mosque:"م", time:T, days:[5] }] }, ["درس ديني"], TIMES)[0].time, T, "النسخ يحفظ الوقت");
  assert.equal(/PH_\.check\(acts\[n\],/.test(h), true, "الإرسال يمر بالفحص نفسه");
});
