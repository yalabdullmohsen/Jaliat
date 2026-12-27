// v737: وضوح القراءة بعد تهدئة الإضاءة. كل لون نص على كل سطح 4.5 إلى 1 فأكثر في الفاتح والداكن
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const C = fs.readFileSync(path.join(__dirname, "../../src/modules/tokens.css"), "utf8"), pal = t => Object.fromEntries([...t.matchAll(/--color-([\w-]+):(#[0-9A-Fa-f]{6})/g)].map(m => [m[1], m[2]]));
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0), cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const light = pal(C.slice(C.indexOf("الوضع الفاتح"), C.indexOf("3) الظلال"))), d1 = C.indexOf('@media screen{:root[data-theme="dark"]'), d2 = C.indexOf("@media screen and (prefers-color-scheme: dark)"), dark = pal(C.slice(d1, d2)), auto = pal(C.slice(d2, C.indexOf("}}", d2)));
for (const [n, P] of [["الفاتح", light], ["الداكن", { ...light, ...dark }]]) test("تباين " + n, () => { const bad = [];
  for (const t of ["text", "text-muted", "text-subtle", "primary", "accent", "success", "warning", "danger", "info", "neutral", "review"]) for (const b of ["bg", "surface", "surface-2", "band", t + "-soft"]) if (P[b] && cr(P[t], P[b]) < 4.5) bad.push(`${t} على ${b}: ${cr(P[t], P[b]).toFixed(2)}`);
  for (const k of [1, 2, 3]) if (cr(P["cat-" + k], P[`cat-${k}-soft`]) < 4.5) bad.push("cat-" + k); for (const t of ["nav-text", "nav-muted", "nav-label"]) if (cr(P[t], P["nav-bg"]) < 4.5) bad.push(t); if (cr(P["on-primary"], P.primary) < 4.5) bad.push("زر"); assert.deepEqual(bad, []); });
test("الداكن اليدوي والتلقائي واحد", () => assert.deepEqual(auto, dark));
