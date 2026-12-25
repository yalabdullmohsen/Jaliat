// v719: المكوّن المشترك له شكل واحد في src/modules/components.css. وحدة تعيد تلوينه أو تدويره أو تظليله تكسر توحّد الشاشات،
// ويُمنع تحميل خط من خارج المستودع: القاهرة من brand/fonts وحدها.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../.."), M = path.join(ROOT, "src/modules"), rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const SHARED = "btn btn-primary btn-ghost btn-danger btn-ok btn-done f chip panel card check kpi ex-t ws-k seg vg-bar stabs rn-seg wq-tabs pt-tabs av-f fx2-c pt-chip drawer toast empty tabbar".split(" ");
const LOOK = /(?:^|;)\s*(background(?:-color)?|border-radius|box-shadow|border-color)\s*:/;
test("شكل المكوّنات المشتركة في components.css وحده", () => {
  const bad = [];
  for (const f of fs.readdirSync(M).filter(x => x.endsWith(".css") && x !== "components.css")) {
    const css = fs.readFileSync(path.join(M, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media print\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) for (const s of m[1].split(/,(?![^(]*\))/).map(x => x.trim().replace(/^:root\s+/, "")))
      if (new RegExp(`^(\\.(${SHARED.join("|")}))+$`).test(s) && LOOK.test(m[2])) bad.push(`${f}: ${s}{${m[2].slice(0, 60)}}`); }
  assert.deepEqual(bad, []); });
test("components.css بالرموز وحدها، وآخر ملف تنسيق في البناء", () => {
  const css = rd("src/modules/components.css").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|linear-gradient\(/i); assert.ok(css.length > 12000, "الملف أُفرغ");
  const h = rd("src/index.html"), at = h.indexOf("@keyframes ui-side"); assert.ok(at > h.indexOf(".kt") && at > 0); });
test("لا خط من خارج المستودع", () => { for (const f of ["src/index.html", "portal.html", "verify.html", "sermon.html", "auth.html", "bawaba/index.html", "sw.js", "components.html"]) assert.doesNotMatch(rd(f), /fonts\.(googleapis|gstatic)/, f); });
