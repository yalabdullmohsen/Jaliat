// v247: التدقيق اللغوي المركزي — الأعداد والمدد النسبية والتواريخ والحالات والكتابة الموحدة، وقاعدة ثابتة تمنع العودة.
// القاموس الوحيد: arNouns في src/modules/add241.js (عبر tools/tests/lang-lexicon.js).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { L, NOUN_RE, AR_LETTER, badCounts, ROOT } = require("./lang-lexicon.js");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");

/* v669: القاعدة على كل الوحدات. المستثنى: صيغة كتب الوزارة المعتمدة (339)، ومحللات الردود المكتفية بنفسها (314، 316) */
const DEFERRED = f => /^add(314|316|339)\.js$/.test(f);
/* مواضع ليست عدًّا: نص بحث داخلي في لوحة الأوامر، وأرقام خطوات مرتبة */
const ALLOW = ["ملف شامل 360 ", "١ تذكير المنسق", "٢ طلب المنسق"];
const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " ")).replace(/(^|[\s;{}(),])\/\/[^\n]*/g, (m, a) => a);
function files(){
  const dir = path.join(ROOT, "src/modules");
  const F = fs.readdirSync(dir).filter(f => /^add\d*\.js$/.test(f) && !DEFERRED(f)).map(f => "src/modules/" + f);
  F.push("src/base/index.html", "portal.html", "sermon.html", "verify.html");
  for (const f of fs.readdirSync(ROOT)) if (/^portal.*\.js$/.test(f)) F.push(f);
  return F.map(f => [f, stripComments(rd(f))]);
}
const each = (fn, only) => { const bad = []; for (const [f, s] of files()) if (!only || only(f)) s.split("\n").forEach((Ln, i) => fn(Ln, m => bad.push(`${f}:${i + 1}: ${m}`))); return bad; };

test("المدد النسبية: arAgo / arAgoDays / arIn / arSpan بدالة واحدة مبنية على arCount", () => {
  const now = Date.parse("2026-12-10T12:00:00Z"), A = (s) => L.arAgo(now - s * 1000, { now });
  assert.equal(A(20), "الآن"); assert.equal(A(60), "منذ دقيقة"); assert.equal(A(120), "منذ دقيقتين"); assert.equal(A(180), "منذ 3 دقائق");
  assert.equal(A(11 * 60), "منذ 11 دقيقة"); assert.equal(A(3600), "منذ ساعة"); assert.equal(A(7200), "منذ ساعتين"); assert.equal(A(5 * 3600), "منذ 5 ساعات");
  assert.equal(A(86400), "منذ يوم"); assert.equal(A(2 * 86400), "منذ يومين"); assert.equal(A(11 * 86400), "منذ 11 يومًا");
  assert.equal(A(36 * 86400), "منذ شهر"); assert.equal(A(70 * 86400), "منذ شهرين"); assert.equal(A(400 * 86400), "منذ سنة");
  assert.equal(L.arAgo("2026-12-10T11:57:00Z", { now }), "منذ 3 دقائق", "يقبل ISO");
  assert.equal(L.arAgo(null, { none:"لا يوجد" }), "لا يوجد");
  assert.equal(L.arAgoDays(0), "اليوم"); assert.equal(L.arAgoDays(36), "منذ 36 يومًا"); assert.equal(L.arAgoDays(3), "منذ 3 أيام");
  assert.equal(L.arIn(0), "اليوم"); assert.equal(L.arIn(1), "بعد يوم"); assert.equal(L.arIn(2), "بعد يومين"); assert.equal(L.arIn(5), "بعد 5 أيام"); assert.equal(L.arIn(14), "بعد 14 يومًا");
  assert.equal(L.arSpan("خلال", 30), "خلال 30 يومًا"); assert.equal(L.arSpan("خلال", 7), "خلال 7 أيام"); assert.equal(L.arSpan("", 2), "يومين");
});

test("القاموس الموسّع والصفة المنفية وصيغة المعدود وحدها", () => {
  assert.equal(L.arCount(3, "خطبة", { adj:"غير مسجل" }), "3 خطب غير مسجلة");
  assert.equal(L.arCount(2, "رسالة", { adj:"غير مقروء" }), "رسالتان غير مقروءتين".replace("تين", "تان"));
  assert.equal(L.arCount(11, "تقرير", { adj:"شهري جديد" }), "11 تقريرًا شهريًا جديدًا");
  assert.equal(L.arCount(12, "رد"), "12 ردًّا"); assert.equal(L.arCount(5, "ثانية"), "5 ثوانٍ"); assert.equal(L.arCount(1, "أمر"), "أمر واحد");
  assert.equal(L.arCount(36, "يوم"), "36 يومًا");
  assert.deepEqual([1, 2, 3, 11, 100].map(n => L.arNoun(n, "نشاط")), ["نشاط", "نشاطان", "أنشطة", "نشاطًا", "نشاط"]);
});

test("معجم الحالات للعرض فقط والكتابة الموحدة للتنوين", () => {
  assert.equal(L.arStatus("ينتهي قريباً"), "ينتهي قريبًا"); assert.equal(L.arStatus("منتهي"), "منتهٍ"); assert.equal(L.arStatus("ساري"), "سارٍ");
  assert.equal(L.arStatus("جارٍ"), "جارٍ"); assert.equal(L.arStatus("ملغى"), "ملغى"); assert.equal(L.arStatus("معتمد"), "معتمد");
  assert.equal(L.arTxt("تلقائياً جداً"), "تلقائيًا جدًا");
  /* القيم المحسوبة والمقارنة لم تتغير (تقارنها وحدات أخرى والخادم) */
  assert.match(rd("src/base/index.html"), /st = "ينتهي قريباً"/);
  assert.match(rd("src/base/index.html"), /esc\(arStatus\(st\)\)/, "stChip يعرض عبر arStatus");
});

test("فحص ثابت: كل عدد مع معدود من القاموس يمر عبر arCount (قالب ${} أو دمج بـ+)", () => {
  const TPL = new RegExp("\\$\\{((?:[^{}]|\\{[^{}]*\\})+)\\}(?:</b>|</strong>|</span>)?\\s+(" + NOUN_RE + ")(?![" + AR_LETTER + "])", "g");
  const CAT = new RegExp("([\\w\\])]|\\.length)\\s*\\+\\s*[\"'`] (" + NOUN_RE + ")(?![" + AR_LETTER + "])", "g");
  const OK = /^(arCount|arSpan|arAgo|arIn|arNoun|icon|ei)\(|^fmt\(date\)$/;
  const bad = each((Ln, push) => {
    for (const m of Ln.matchAll(TPL)) if (!OK.test(m[1].trim())) push(`\${${m[1].trim().slice(0, 40)}} ${m[2]}`);
    for (const m of Ln.matchAll(CAT)) push(m[0]);
    for (const m of Ln.matchAll(/\$\{([^{}]+?)\} \$\{\1 ?(===|<=|>|<|>=) ?\d+ \? "/g)) push("اختيار يدوي للمعدود: " + m[0]);
  });
  assert.deepEqual(bad, [], "استعمل arCount(n, \"يوم\"):\n" + bad.join("\n"));
});

test("فحص ثابت: الأعداد الحرفية مع المعدود بصيغتها الصحيحة (3 أيام، 11 يومًا، 100 يوم)", () => {
  const bad = each((Ln, push) => { if (ALLOW.some(a => Ln.includes(a))) return; for (const b of badCounts(Ln)) push(b); });
  assert.deepEqual(bad, [], bad.join("\n"));
});

test("فحص ثابت: لا دوال مدد أو جمع مكررة خارج add241", () => {
  const PAT = [/"(منذ |قبل )?(يومين|ساعتين|دقيقتين|شهرين)"/, /<= ?10 \? ["`]/, /\b(pcDays|crCount|arDays)\s*=/, /=== ?2 \? "[^"]*(ان|تان)"/,
    /`(قبل|منذ) \$\{Math\.round/, /\$\{Math\.round\([^)]*\)\} (د|س)`/];
  const bad = each((Ln, push) => { for (const r of PAT) if (r.test(Ln)) push(String(r)); }, f => f !== "src/modules/add241.js");
  assert.deepEqual(bad, [], "استعمل arAgo / arAgoDays / arIn / arSpan / arCount:\n" + bad.join("\n"));
});

test("فحص ثابت: التاريخ dd/mm/yyyy والوقت 12 ساعة، بلا ISO ظاهر ولا تواريخ بلغة أو أرقام أخرى", () => {
  const PAT = [[/toLocale(Date)?String\("ar-KW"/, "أرقام هندية: استعمل fmt/fmtTime"], [/dateStyle\s*:/, "dateStyle: استعمل fmt/fmtTime"],
    [/\$\{(?!esc\(fmt|fmt)[^}]*toISOString\(\)[^}]*\}/, "ISO في قالب ظاهر"], [/hour12\s*:\s*false/, "24 ساعة"]];
  const ALLOWED = [/timeZone:"Asia\/Kuwait" \}\)\)/, /XLSX\.writeFile/, /hour:"numeric", hour12:false, timeZone/];
  const bad = each((Ln, push) => { if (ALLOWED.some(r => r.test(Ln))) return; for (const [r, w] of PAT) if (r.test(Ln)) push(w); });
  assert.deepEqual(bad, [], bad.join("\n"));
});

test("فحص ثابت: «وزارة الشؤون الإسلامية» لا «وزارة الأوقاف» في أي نص ظاهر", () => {
  const bad = each((Ln, push) => { if (/وزارة الأوقاف|الأوقاف والشؤون/.test(Ln)) push(Ln.trim().slice(0, 60)); });
  assert.deepEqual(bad, []);
});

test("فحص ثابت: التنوين على الحرف السابق للألف («قريبًا» لا «قريباً») إلا القيم المخزنة المقارَنة", () => {
  const KEEP = ["ينتهي قريباً", "خرج جزئياً"];
  const bad = each((Ln, push) => { let s = Ln; for (const k of KEEP) s = s.split(k).join(""); for (const m of s.matchAll(/[ء-ي]+اً/g)) push(m[0]); });
  assert.deepEqual(bad, [], bad.join("\n"));
});

test("البوابة: صياغة العدد العربية تلقائيًا في _t (JL-ARN)", () => {
  const html = rd("portal.html");
  const ARN = new Function(html.slice(html.indexOf("/* JL-ARN-START"), html.indexOf("/* JL-ARN-END */")) + ";return ARN")();
  assert.equal(ARN("سارية، تنتهي بعد 5 يومًا"), "سارية، تنتهي بعد 5 أيام");
  assert.equal(ARN("بعد 1 يومًا"), "بعد يوم"); assert.equal(ARN("بعد 2 يومًا"), "بعد يومين"); assert.equal(ARN("بعد 14 يومًا"), "بعد 14 يومًا");
  assert.equal(ARN("2 جمعة محددة"), "جمعتان محددتان"); assert.equal(ARN("نُفّذ، 5 مرة مؤكدة"), "نُفّذ، 5 مرات مؤكدة");
  assert.equal(ARN("12 تسجيل محفوظ"), "12 تسجيلًا محفوظًا"); assert.equal(ARN("2026-12-10 يوم"), "2026-12-10 يوم");
  assert.match(html, /return LG==="ar"&&a\.length\?ARN\(r\):r\}/);
});

test("الفاحص يلتقط الصيغ الخاطئة فعلًا ويقبل الصحيحة", () => {
  assert.deepEqual(badCounts("مضى 13 يوم، و5 يوم، و11 نشاط، و2 طلب، و36 يوم"), ["13 يوم", "5 يوم", "11 نشاط", "2 طلب", "36 يوم"]);
  assert.deepEqual(badCounts("M7 وثيقة، 3 أيام، 11 يومًا، 100 يوم، 12 حالة، 1,250 سجلًا، ٥ أيام، 2026-12-10 يوم، 10:30 ساعة"), []);
});

/* v669: النص الظاهر بالفصحى. قواميس فهم أسئلة الموظف بالعامية (290، 322، 323، 324، 454) تبقى لأنها تقرأ ولا تُعرض */
test("فحص ثابت: لا كلمات عامية في نص ظاهر", () => {
  const W = /(?<![ء-ْ])(اللي|شنو|ليش|وين|شلون|الحين|عبّيت|تبيه|تبي|انرد|بتلقى|هذي|هالشهر|نمشي|يصير|تصير|عندنا|بضغطة وحدة|لين)(?![ء-ْ])/;
  const bad = []; for (const [f, s] of files()) { if (/add(290|322|323|324|454)\.js$/.test(f)) continue; s.split("\n").forEach((l, i) => { const m = W.exec(l); if (m) bad.push(`${f}:${i + 1}: ${m[0]}`); }); }
  assert.deepEqual(bad, []);
});
