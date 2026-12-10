// v252: الساعة المركزية بتوقيت الكويت، ترتيب التواريخ المعروضة dd/mm/yyyy بقيمتها، تواريخ Excel الحقيقية، وترحيل المفاتيح القديمة الحساسة.
const test = require("node:test"), assert = require("node:assert");
const fs = require("node:fs"), path = require("node:path"), { execFileSync } = require("node:child_process");
const ROOT = path.join(__dirname, "..", "..");
const base = fs.readFileSync(path.join(ROOT, "src/base/index.html"), "utf8");
const grab = (from, to) => { const a = base.indexOf(from), b = base.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return base.slice(a, b + to.length); };
/* دوال التاريخ من src/base كما هي: pad وisoOf ثم kwNow/kwToday/kwIso */
const KW_SRC = grab("const pad = n =>", "const isoOf = d =>") .replace("const isoOf = d =>", "") + base.match(/const isoOf = d => [^\n]+/)[0] + "\n"
  + grab("const KW_OFF_MIN", "const kwIso = ts => { const t = Date.parse(ts); return isNaN(t) ? \"\" : isoOf(kwNow(t)); };");
/* يشغّل الدوال في عملية بمنطقة زمنية للجهاز مختلفة */
const inTZ = (tz, code) => JSON.parse(execFileSync(process.execPath, ["-e", KW_SRC + "\nprocess.stdout.write(JSON.stringify((" + code + ")()))"], { env: { ...process.env, TZ: tz } }).toString());

test("اليوم بتوقيت الكويت مهما كانت منطقة الجهاز، قرب منتصف الليل", () => {
  /* 21:30 UTC يوم 10/12 = 00:30 بالكويت يوم 11/12؛ و20:59 UTC = 23:59 بالكويت يوم 10/12 */
  for (const [ts, day, hm] of [["2026-12-10T21:30:00Z", "2026-12-11", "0:30"], ["2026-12-10T20:59:00Z", "2026-12-10", "23:59"], ["2026-03-29T00:30:00Z", "2026-03-29", "3:30"]]) {
    const code = `() => { const ms = Date.parse("${ts}"), d = kwNow(ms); const due = "2026-12-10";
      return { today: isoOf(d), hm: d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0"), dow: d.getDay(), late: due < isoOf(d), iso: kwIso("${ts}") }; }`;
    const R = ["UTC", "Asia/Kuwait", "America/New_York", "Europe/London", "Pacific/Kiritimati"].map(tz => [tz, inTZ(tz, code)]);
    for (const [tz, r] of R) { assert.strictEqual(r.today, day, `${tz} ${ts}`); assert.strictEqual(r.iso, day, `${tz} kwIso`); assert.strictEqual(r.hm, hm, `${tz} الساعة`); }
    assert.ok(R.every(([, r]) => r.late === R[0][1].late && r.dow === R[0][1].dow), "المتأخر ويوم الأسبوع متطابقان في كل المناطق");
  }
});

test("TODAY في src/base يُحسب من kwToday (لا من ساعة الجهاز)", () => {
  assert.match(base, /TODAY = kwToday\(\);/);
  for (const f of ["add.js", "add12.js", "add43.js"]) assert.doesNotMatch(fs.readFileSync(path.join(ROOT, "src/modules", f), "utf8"), /isoOf\(new Date\(\)\)|new Date\(\)\.getHours\(\)|function (lastFri|nextFri)\([^)]*\)\{ const d = new Date\(\)/, f);
});

test("nextFri يُعاد تعريفها في add252 بيوم الكويت، وfmtTime والبوابة بتوقيت الكويت", () => {
  assert.match(fs.readFileSync(path.join(ROOT, "src/modules/add252.js"), "utf8"), /nextFri = function\(\)\{ const d = kwNow\(\)/);
  assert.match(base, /const fmtTime = iso => [^\n]*kwNow\(t0\)/);
  const portal = fs.readFileSync(path.join(ROOT, "portal.html"), "utf8");
  assert.doesNotMatch(portal, /iso\(new Date\(\)\)/, "البوابة: اليوم من kwToday");
  const kwDay = new Function(portal.match(/const kwYmd=ms=>\{[^\n]+\};\nconst kwDay=t=>\{[^\n]+\};/)[0] + "return kwDay;")();
  assert.strictEqual(kwDay("2026-12-10T21:30:00Z"), "2026-12-11"); assert.strictEqual(kwDay("2026-12-10T20:59:00+00:00"), "2026-12-10"); assert.strictEqual(kwDay("2026-12-10"), "2026-12-10");
});

test("ترتيب الجداول: التاريخ المعروض dd/mm/yyyy بقيمته لا بنصه", () => {
  const src = fs.readFileSync(path.join(ROOT, "src/modules/add240.js"), "utf8");
  const TX240 = new Function(src.match(/const TX240 = \(\(\) => \{[\s\S]*?\n\}\)\(\);/)[0] + "\nreturn TX240;")();
  const L = ["15/12/2025", "02/01/2026", "01/01/2026 9:05 م", "01/01/2026 10:00 ص", "—", "2025-12-31"];
  const s = L.map(x => [x, TX240.sortKey(x)]).sort((a, b) => TX240.cmpKeys(a[1], b[1], "asc")).map(x => x[0]);
  assert.deepStrictEqual(s, ["15/12/2025", "2025-12-31", "01/01/2026 10:00 ص", "01/01/2026 9:05 م", "02/01/2026", "—"]);
  const d = L.map(x => [x, TX240.sortKey(x)]).sort((a, b) => TX240.cmpKeys(a[1], b[1], "desc")).map(x => x[0]);
  assert.strictEqual(d[0], "02/01/2026"); assert.strictEqual(d.at(-1), "—");
  assert.match(src, /dataset\?\.sort/, "data-sort يتقدّم على النص");
});

test("Excel يستلم تاريخًا حقيقيًا بصيغة dd/mm/yyyy", () => {
  const XD = require(path.join(ROOT, "src/modules/add252.js"));
  assert.strictEqual(XD.toDate("31/02/2026"), null); assert.strictEqual(XD.toDate("مسجد 02/01/2026"), null);
  const d = XD.toDate("02/01/2026"); assert.ok(d instanceof Date); assert.deepStrictEqual([d.getFullYear(), d.getMonth(), d.getDate()], [2026, 0, 2]);
  const got = [], X = { utils: { json_to_sheet: (r, o) => (got.push([r, o]), {}), aoa_to_sheet: (r, o) => (got.push([r, o]), {}) } };
  XD.patch(X); XD.patch(X);   /* مرة واحدة فقط */
  X.utils.json_to_sheet([{ التاريخ: "15/12/2025", الرقم: "2611-50", العدد: 3 }]); X.utils.aoa_to_sheet([["التاريخ"], ["2026-01-02"]]);
  assert.ok(got[0][0][0].التاريخ instanceof Date); assert.strictEqual(got[0][0][0].الرقم, "2611-50"); assert.strictEqual(got[0][1].dateNF, "dd/mm/yyyy");
  assert.ok(got[1][0][1][0] instanceof Date); assert.strictEqual(got[1][0][0][0], "التاريخ");
});

test("ترحيل add248: المفاتيح القديمة الحساسة تُحذف، ولا بصمة هاتف في add19", () => {
  global.window = undefined; const LSP = require(path.join(ROOT, "src/modules/add248.js"));
  const keys = ["wa-seen", "jl8:p:u1:all:wa-seen2", "jl8:p:u9:com_m:wa-seen2", "pal-recent", "tx240:d:abc", "jal9:draft", "pc-civ", "pc-u:x1:civ", "jl8:p:u1:all:pal-recent", "pc-lang", "jl8:d:u1:all:jal9:draft", "uid"];
  assert.deepStrictEqual(LSP.migrate(keys).sort(), ["jal9:draft", "jl8:p:u1:all:wa-seen2", "jl8:p:u9:com_m:wa-seen2", "pal-recent", "pc-civ", "pc-u:x1:civ", "tx240:d:abc", "wa-seen"].sort());
  assert.ok(LSP.NOCACHE.test("/rest/v1/acts") && !LSP.NOCACHE.test("/brand/ui.css"));
  const wa = fs.readFileSync(path.join(ROOT, "src/modules/add19.js"), "utf8");
  assert.doesNotMatch(wa, /LSP\.(set|get)\([^)]*wa-seen/, "لا تخزين لحالة واتساب");
  assert.doesNotMatch(wa, /LSP\.hash\(/, "لا بصمة للهاتف");
});
