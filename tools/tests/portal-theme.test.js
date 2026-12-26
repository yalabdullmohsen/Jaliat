// JL-THEME: مظهر البوابة (نهاري افتراضيًا، ليلي، حسب الجهاز) محفوظ على الجهاز ويُطبَّق قبل الرسم.
// يُشغَّل سكربت الرأس نفسه من portal.html في بيئة وهمية (document وlocalStorage وmatchMedia) ويُتحقق من سلوكه.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const html = fs.readFileSync(require.resolve("../../portal.html"), "utf8");
const head = html.slice(0, html.indexOf("</head>"));
const code = head.match(/<script>(\/\* JL-THEME[\s\S]*?)<\/script>/)[1];

function run(stored, dark) {
  const attrs = {}, meta = { content: "#F8F6F0", setAttribute(k, v) { this[k] = v; } }, store = { ...(stored ? { "pc-theme": stored } : {}) }, L = [];
  const mq = { matches: !!dark, addEventListener: (_, f) => L.push(f) };
  const w = { matchMedia: () => mq };
  const ctx = { window: w, matchMedia: w.matchMedia, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; }, style: {} }, querySelector: () => meta } };
  w.PTHEME = undefined; vm.runInNewContext(code, Object.assign(ctx, { window: w }));
  const flip = d => { mq.matches = d; L.forEach(f => f()); };
  return { attrs, meta, store, cs: () => ctx.document.documentElement.style.colorScheme, P: w.PTHEME, flip };
}

test("الافتراضي نهاري ولو كان الجهاز ليليًا، ولون الشريط فاتح", () => {
  const r = run(null, true); assert.equal(r.attrs["data-theme"], "light"); assert.equal(r.cs(), "light"); assert.equal(r.meta.content, "#F8F6F0"); assert.equal(r.P.get(), "light");
  assert.equal(run("قيمة غريبة", true).attrs["data-theme"], "light");
});

test("الحفظ: «ليلي» يُحفظ على الجهاز ويُطبَّق فورًا وفي الفتح التالي، و«نهاري» يمسح المفتاح", () => {
  const r = run(null, false); r.P.set("dark");
  assert.equal(r.store["pc-theme"], "dark"); assert.equal(r.attrs["data-theme"], "dark"); assert.equal(r.meta.content, "#101613");
  assert.equal(run(r.store["pc-theme"], false).attrs["data-theme"], "dark", "يبقى بعد إعادة الفتح");
  r.P.set("light"); assert.equal(r.store["pc-theme"], undefined); assert.equal(r.attrs["data-theme"], "light");
});

test("«حسب الجهاز» يتبع prefers-color-scheme ويتغيّر حيًا، والاختيار الصريح لا يتأثر بتغيّر الجهاز", () => {
  const a = run("auto", true); assert.equal(a.attrs["data-theme"], "dark");
  a.flip(false); assert.equal(a.attrs["data-theme"], "light"); a.flip(true); assert.equal(a.attrs["data-theme"], "dark"); assert.equal(a.meta.content, "#101613");
  const l = run("light", false); l.flip(true); assert.equal(l.attrs["data-theme"], "light");
  const d = run("dark", true); d.flip(false); assert.equal(d.attrs["data-theme"], "dark");
});

test("التطبيق قبل الرسم: السكربت في الرأس قبل كل CSS، ولا وضع داكن مشروط بالجهاز مباشرة في البوابة", () => {
  const s = head.indexOf("/* JL-THEME"), firstCss = Math.min(...["<style>", 'rel="stylesheet"'].map(x => head.indexOf(x)).filter(i => i >= 0));
  assert.ok(s > 0 && s < firstCss, "السكربت قبل أول CSS");
  assert.ok(head.indexOf('<meta name="theme-color"') < s, "theme-color قبل السكربت ليُحدَّث");
  assert.equal((html.match(/<meta name="theme-color"/g) || []).length, 1);
  assert.doesNotMatch(html, /prefers-color-scheme:\s*dark\)\s*\{\s*:root\{/, "لا @media داكن مباشر في البوابة");
  assert.match(html, /<link rel="stylesheet" href="brand\/tokens\.css\?v=\d+">/, "v719: ألوان البوابة من رموز النظام نفسها");
  for (const f of ["brand/portal-clean.css"]) assert.doesNotMatch(fs.readFileSync(require.resolve("../../" + f), "utf8"), /prefers-color-scheme/, f);
  const ui = fs.readFileSync(require.resolve("../../brand/tokens.css"), "utf8");
  assert.match(ui, /@media screen and \(prefers-color-scheme: ?dark\)\{:root:not\(\[data-theme="light"\]\)/, "النهاري المختار يمنع داكن الجهاز");
  assert.match(ui, /:root\[data-theme="dark"\]\{/, "الليلي المختار يُفرض على جهاز نهاري");
});

test("«حسابي»: خيار المظهر للمنسق والخطيب بثلاث قيم مترجمة", () => {
  assert.match(html, /const THEMES=\[\["light","نهاري"\],\["dark","ليلي"\],\["auto","حسب الجهاز"\]\]/);
  assert.match(html, /const themeBox=\(\)=>/); assert.equal((html.match(/\+themeBox\(\)\+/g) || []).length, 2, "المنسق والخطيب");
  const en = JSON.parse(fs.readFileSync(require.resolve("../../portal-i18n/en.json"), "utf8"));
  for (const k of ["المظهر", "نهاري", "ليلي", "حسب الجهاز"]) assert.ok(en[k], k);
});
