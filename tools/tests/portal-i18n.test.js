// JL-I18N: اكتمال ترجمات بوابة الجاليات. المرجع: مفاتيح en.json (وهي النص العربي نفسه).
// يفشل إذا نقص مفتاح في لغة، أو زاد، أو كانت قيمته فارغة أو بقيت عربية، أو اختلّت رموز {0}،
// أو استُعمل في كود البوابة نص عربي عبر _t/say/err/field بلا ترجمة، أو اختلّ اتجاه اللغات.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "../..");
const rd = p => fs.readFileSync(path.join(root, p), "utf8");
const dir = path.join(root, "portal-i18n");
const LANGS = fs.readdirSync(dir).filter(f => f.endsWith(".json")).map(f => f.slice(0, -5)).sort();
const D = Object.fromEntries(LANGS.map(c => [c, JSON.parse(fs.readFileSync(path.join(dir, c + ".json"), "utf8"))]));
const REF = D.en, KEYS = Object.keys(REF);
const AR = /[\u0600-\u06FF]/;
const ph = s => (String(s).match(/\{\d\}/g) || []).sort().join();
const html = rd("portal.html");
const UI = JSON.parse(html.match(/const UI_LANGS=(\[\[[\s\S]*?\]\]);/)[1]);

test("كل لغة فيها مفاتيح المرجع كاملة بلا زيادة ولا قيمة فارغة", () => {
  for (const c of LANGS) {
    const d = D[c], miss = KEYS.filter(k => !(k in d)), extra = Object.keys(d).filter(k => !(k in REF));
    const empty = Object.keys(d).filter(k => typeof d[k] !== "string" || !d[k].trim());
    assert.deepEqual(miss, [], c + ": مفاتيح ناقصة");
    assert.deepEqual(extra, [], c + ": مفاتيح زائدة ليست في المرجع");
    assert.deepEqual(empty, [], c + ": قيم فارغة");
  }
});

test("رموز الإدخال {0} {1} نفسها في المفتاح والترجمة", () => {
  for (const c of LANGS) assert.deepEqual(Object.keys(D[c]).filter(k => ph(k) !== ph(D[c][k])), [], c + ": خلل رموز");
});

test("اللغات غير العربية الخط: لا ترجمة تساوي النص العربي ولا حروف عربية إلا الآية المقتبسة", () => {
  const QURAN = /﴿[^﴾]*﴾/g;
  for (const c of LANGS) {
    const d = D[c];
    if (c === "fa" || c === "ur") continue; // لغتان بالخط العربي: كلمات مثل «درس» و«سفر» تُكتب فيهما كما هي
    assert.deepEqual(Object.keys(d).filter(k => d[k] === k), [], c + ": نص عربي بلا ترجمة");
    assert.deepEqual(Object.keys(d).filter(k => AR.test(d[k].replace(QURAN, ""))), [], c + ": حروف عربية متروكة");
  }
});

test("كل نص عربي يمر بـ _t أو say أو err أو field في كود البوابة له مفتاح في المرجع", () => {
  const SKIP = new Set(["؟", "،"]);
  const src = ["portal.html", "portal-nav.js", "portal-cal.js", "portal-sreport.js", "portal-home.js"].map(rd).join("\n");
  const used = new Set();
  for (const re of [/\b(?:_t|say|err|field)\(\s*"([^"\\]*)"/g, /\b(?:_t|say|err|field)\(\s*'([^'\\]*)'/g])
    for (const m of src.matchAll(re)) if (AR.test(m[1]) && !SKIP.has(m[1].trim())) used.add(m[1].trim());
  assert.ok(used.size > 300, "الاستخراج لم يجد ما يكفي من النصوص: " + used.size);
  assert.deepEqual([...used].filter(k => !(k in REF)).sort(), []);
});

test("قائمة اللغات: ملف لكل لغة، والاتجاه من اليمين للعربية والأردية والفارسية فقط", () => {
  const codes = UI.map(x => x[0]);
  assert.deepEqual(codes.filter(c => c !== "ar").sort(), LANGS);
  assert.deepEqual(UI.filter(x => x[3]).map(x => x[0]).sort(), ["ar", "fa", "ur"]);
  for (const x of UI) assert.ok(x[1] && x[2] && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(x[4]), "بيانات لغة ناقصة: " + x[0]);
});
