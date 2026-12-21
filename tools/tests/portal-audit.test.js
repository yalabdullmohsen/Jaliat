// JL-AUDIT: أخطاء وُجدت في تدقيق بوابة الجاليات (12/2026)، واختبار يمنع عودتها.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const html = fs.readFileSync(require.resolve("../../portal.html"), "utf8");
const js = html.slice(html.indexOf("<script>\nconst U="));

test("التاريخ المحلي بـiso() لا بـtoISOString: بعد منتصف الليل بالكويت يبقى اليوم والشهر صحيحين", () => {
  const prev = process.env.TZ; process.env.TZ = "Asia/Kuwait";
  try {
    const iso = vm.runInNewContext("(" + js.match(/const iso=(d=>[^;]+);/)[1] + ")");
    const d = new Date(2026, 11, 1, 1, 30); // 1 ديسمبر 01:30 بالكويت = 30 نوفمبر بتوقيت UTC
    assert.equal(d.toISOString().slice(0, 7), "2026-11"); // سبب الخلل القديم
    assert.equal(iso(d).slice(0, 7), "2026-12");
  } finally { process.env.TZ = prev; }
  assert.doesNotMatch(js, /toISOString\(\)\.slice\(0,(7|10)\)/, "تاريخ محلي مأخوذ من UTC");
});

test("أخطاء الخادم في التجديد وإزالة النائب تظهر للمستخدم ولا تُبتلع", () => {
  assert.doesNotMatch(js, /catch\(x\)\{t\.disabled=false\}/);
  assert.match(js, /try\{await rpc\("portal_me_deputy_off"[^]*?catch\(x\)\{t\.disabled=false;say\(x\.message\)\}/);
  assert.doesNotMatch(js, /try\{clLimit\(\)\}catch\(_\)\{\}/);
});

test("الدرس المطلوب من القسم: زر الإرسال ورسالة الاسم بصيغة الدرس", () => {
  assert.match(js, /\(LREQ\?"إرسال الدرس للقسم":"إرسال الخطبة للقسم"\)/);
  assert.match(js, /err\(LREQ\|\|SMODE==="lesson"\?"اكتب اسم المحاضر":"اكتب اسم الخطيب","ers"\)/);
});

test("رحلة الطلب بلا مراحل تعرض رسالة بدل الانهيار", () => {
  const src = js.slice(js.indexOf("function vJourney("), js.indexOf("function reqRow("));
  assert.match(src, /if\(!j\|\|!\(j\.stages\|\|\[\]\)\.length\)return/);
});

test("قائمة لغات الخطبة والدرس تشمل كل لغات البوابة (ومنها السنهالية)", () => {
  const LANGS = JSON.parse(js.match(/const LANGS=(\[[^\]]+\]);/)[1]);
  for (const n of ["الأردية", "البنغالية", "المليبارية", "التاميلية", "التلغو", "الإنجليزية", "الفلبينية", "الإندونيسية", "الفارسية", "الصينية", "الأمهرية", "السنهالية", "العربية"])
    assert.ok(LANGS.includes(n), n);
});

test("التواريخ بالتقويم الميلادي في كل اللغات، ولغة لا يدعمها المتصفح لا تقع على لغة الجهاز", () => {
  const body = js.match(/const LOC=\(\)=>(\{[^\n]*?\});/)[1];
  const mk = code => vm.runInNewContext("(()=>" + body + ")", { LGI: () => [0, 0, 0, 0, code], Intl });
  const d = new Date(2026, 10, 20, 12);
  const fa = d.toLocaleDateString(mk("fa-AF")(), { year: "numeric", month: "long", day: "numeric" });
  assert.match(fa, /2026/, "fa-AF بالهجري الشمسي: " + fa);
  const bogus = mk("xx-ZZ")();
  assert.match(bogus, /^en-GB-u-ca-gregory/);
});

test("زر البحث في الرأس يتبع لغة البوابة بعد تبديلها", () => {
  const nav = fs.readFileSync(require.resolve("../../portal-nav.js"), "utf8");
  assert.match(nav, /const ps = \$\("pn-s"\); ps\.setAttribute\("aria-label", _t\("بحث"\)\); ps\.querySelector\("span"\)\.textContent = _t\("ابحث برقم أو اسم"\)/);
});
