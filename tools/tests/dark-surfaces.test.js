// D-14: لا خلفية فاتحة ثابتة ولا متغير لون غير معرّف ببديل ثابت: كلاهما يبقى فاتحًا في المظهر الداكن فيختفي نصه.
// المسموح: ما يمثّل ورقة مطبوعة (pm-*، ومعاينة الملف)، وفقاعة واتساب ولها لون نص ثابت، وقائمة add4 (زر مايكروسوفت) والشريط الفاتح side-lt، ورمز الربط المقروء بالكاميرا mfa-qr.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const MOD = path.join(__dirname, "..", "..", "src", "modules"), OK = /^\.pm-|\.kh-file-preview|\.wa-b\.out|\.ms-btn|\.side-lt|\.mfa-qr/;
const css = fs.readdirSync(MOD).filter(f => f.endsWith(".css") && f !== "tokens.css").map(f => [f, fs.readFileSync(path.join(MOD, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "")]);
const lightHex = h => { h = h.length === 3 ? [...h].map(c => c + c).join("") : h; if (h.length !== 6) return false; const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); return .3 * r + .59 * g + .11 * b > 180; };
const isLight = v => { const p = v.match(/^var\(--pal-(?!white)[a-z]+-(\d+)/); if (p) return +p[1] >= 70; const h = v.match(/^#([0-9a-f]{3,6})\b/i); return !!h && lightHex(h[1]); };
test("لا خلفية فاتحة ثابتة خارج القائمة المسموحة", () => {
  const bad = []; for (const [f, t] of css) for (const m of t.matchAll(/([^{}]+)\{([^{}]*)\}/g)) { const b = m[2].match(/background(?:-color)?:\s*([^;]+)/);
    if (b && isLight(b[1].trim()) && !OK.test(m[1].trim()) && !/print/.test(m[1])) bad.push(`${f} ${m[1].trim().slice(0, 60)} => ${b[1]}`); }
  assert.deepEqual(bad, [], "استعمل --oks و--warns و--bads و--infos و--surface");
});
test("لا متغير لون غير معرّف ببديل لون ثابت", () => {
  const all = css.map(x => x[1]).join(" ") + fs.readFileSync(path.join(MOD, "tokens.css"), "utf8") + fs.readdirSync(MOD).filter(f => f.endsWith(".js")).map(f => fs.readFileSync(path.join(MOD, f), "utf8")).join(" ") + fs.readFileSync(path.join(MOD, "..", "base", "index.html"), "utf8");
  const defs = new Set([...all.matchAll(/(--[\w-]+)\s*:|setProperty\(["'`](--[\w-]+)/g)].map(m => m[1] || m[2])), bad = [];
  for (const [f, t] of css) for (const m of t.matchAll(/var\((--[\w-]+)\s*,\s*(#[0-9a-f]{3,6}|var\(--pal-)/gi)) if (!defs.has(m[1])) bad.push(`${f} ${m[1]}`);
  assert.deepEqual(bad, []);
});
