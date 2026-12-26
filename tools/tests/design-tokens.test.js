// v221 نظام التصميم: src/modules/tokens.css هو المصدر الوحيد للألوان والخطوط والمسافات والظلال ونقاط الكسر.
// يمنع: زيادة الألوان المكتوبة مباشرة أو عدد !important عن خط الأساس، وتعريف متغيرات الهوية على :root خارج tokens.css،
// ونقاط كسر خارج السلم الموحد، والإشارة إلى رمز غير معرّف (--pal- و--color- و--fs- ...).
// خفض الأرقام مرحَّب به: حدّث tools/design-baseline.json إلى الرقم الجديد الأقل في الـcommit نفسه.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..", "..");
const MOD = path.join(ROOT, "src", "modules");
const BASE = JSON.parse(fs.readFileSync(path.join(ROOT, "tools", "design-baseline.json"), "utf8"));
const TOKENS = fs.readFileSync(path.join(MOD, "tokens.css"), "utf8");

const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, "");
function sources() {
  const out = fs.readdirSync(MOD).filter(f => f.endsWith(".css") && f !== "tokens.css").sort()
    .map(f => [f, noComments(fs.readFileSync(path.join(MOD, f), "utf8"))]);
  const b = fs.readFileSync(path.join(ROOT, "src", "base", "index.html"), "utf8");
  const a = b.indexOf("<style>") + 7;
  out.push(["base/index.html", noComments(b.slice(a, b.indexOf("</style>", a)))]);
  return out;
}
const COLOR = /#[0-9a-fA-F]{3,8}\b|\brgba?\([^)]*\)|\bhsla?\([^)]*\)/g;
const countColors = css => (css.replace(/url\([^)]*\)/g, "").match(COLOR) || []).length;
const countImportant = css => (css.match(/!\s*important/g) || []).length;

test("الألوان المكتوبة مباشرة خارج tokens.css لا تزيد عن خط الأساس", () => {
  const per = sources().map(([f, c]) => [f, countColors(c)]).filter(x => x[1]);
  const n = per.reduce((s, x) => s + x[1], 0);
  assert.ok(n <= BASE.colors, `الألوان المباشرة ${n} > ${BASE.colors}. استعمل var(--color-*) أو var(--pal-*) من src/modules/tokens.css. الأكثر: ` +
    per.sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x.join(":")).join(" "));
});

test("عدد !important لا يزيد عن خط الأساس", () => {
  const per = sources().map(([f, c]) => [f, countImportant(c)]).filter(x => x[1]);
  const n = per.reduce((s, x) => s + x[1], 0);
  assert.ok(n <= BASE.important, `!important = ${n} > ${BASE.important}. ارفع الخصوصية بدل !important. الأكثر: ` +
    per.sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x.join(":")).join(" "));
});

test("متغيرات الهوية تُعرَّف في tokens.css وحده (لا طبقات :root متعاقبة)", () => {
  const owned = new Set([...TOKENS.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  const bad = [];
  for (const [f, css] of sources()) {
    for (const m of css.matchAll(/(^|[}\s;])((?::root|html)(?:\[[^\]]*\]|:not\([^)]*\)|:root)*)\s*\{([^{}]*)\}/g)) {
      for (const d of m[3].matchAll(/(--[\w-]+)\s*:/g)) if (owned.has(d[1])) bad.push(`${f}: ${m[2]} ${d[1]}`);
    }
  }
  assert.deepEqual(bad, [], "عرّف هذه في src/modules/tokens.css بدلًا من ذلك");
});

test("كل var(--pal-*/--color-*/--fs-*/--space-*/--radius-*/--shadow-*) مستعمل معرّف في tokens.css", () => {
  const owned = new Set([...TOKENS.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  const miss = new Set();
  for (const [f, css] of [...sources(), ["tokens.css", TOKENS]])
    for (const m of css.matchAll(/var\((--(?:pal|color|fs|space|radius|shadow|focus|font)-[\w-]+)/g)) if (!owned.has(m[1])) miss.add(`${f}: ${m[1]}`);
  assert.deepEqual([...miss], []);
});

test("نقاط الكسر من السلم الموحد فقط (موثّق أعلى tokens.css)", () => {
  const ALLOWED = { max: [360, 560, 700, 760, 820, 900, 1100, 1280], min: [701, 761, 821, 901, 1101, 1280, 1500, 2100] };
  const bad = [];
  for (const [f, css] of sources())
    for (const m of css.matchAll(/@media[^{]*/g))
      for (const w of m[0].matchAll(/(max|min)-width\s*:\s*(\d+)px/g))
        if (!ALLOWED[w[1]].includes(+w[2])) bad.push(`${f}: ${w[0]}`);
  assert.deepEqual(bad, []);
});

test("الوضعان الفاتح والداكن يعرّفان الألوان الدلالية نفسها", () => {
  const block = re => new Set([...(TOKENS.match(re) || [""])[0].matchAll(/(--color-[\w-]+)\s*:/g)].map(m => m[1]));
  const light = block(/\n:root\{\n\s*\/\* -+ 2\)[\s\S]*?\n\}/), dark = block(/:root\[data-theme="dark"\]\{[\s\S]*?\n\}/);
  const auto = block(/@media screen and \(prefers-color-scheme: dark\)\{[\s\S]*?\n\}\}/);
  assert.ok(light.size >= 30, "الوضع الفاتح: " + light.size);
  assert.deepEqual([...light].filter(x => !dark.has(x)), [], "ناقص في الداكن");
  assert.deepEqual([...dark].filter(x => !auto.has(x)), [], "ناقص في الداكن التلقائي");
});
