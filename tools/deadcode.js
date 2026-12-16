/* الكود الميت في نظام الموظفين: دوال وثوابت لا يستدعيها أحد، وقواعد تنسيق لا عنصر لها.
   node tools/deadcode.js        يعرضها   |   --fix   يحذف قواعد التنسيق الميتة
   اختبار tools/tests/deadcode.test.js يمنع عودتها. */
const fs = require("node:fs"), path = require("node:path"), ROOT = path.join(__dirname, ".."), M = path.join(ROOT, "src/modules");
const read = f => fs.readFileSync(f, "utf8"), mods = x => fs.readdirSync(M).filter(f => f.endsWith(x)).sort();
const num = f => +(/^add(\d*)\./.exec(f) || [])[1] || 0;
const CODE = [read(path.join(ROOT, "src/base/index.html")), read(path.join(ROOT, "src/build.py")), ...mods(".js").map(f => read(path.join(M, f))), ...fs.readdirSync(path.join(ROOT, "tools/eval")).filter(f => /\.m?js$/.test(f)).map(f => read(path.join(ROOT, "tools/eval", f)))].join("\n");
/* مكتبات خارجية تولّد أصنافها بنفسها */
const EXT = /^(leaflet|lm-)/;
function deadNames(){ const cnt = new Map(); for (const w of CODE.match(/[A-Za-z_$][\w$]*/g)) cnt.set(w, (cnt.get(w) || 0) + 1); const out = [];
  for (const f of mods(".js")) for (const m of read(path.join(M, f)).matchAll(/^(?:async )?(?:function\*? ([\w$]+)|(?:const|let) ([\w$]+) *=)/gm)) { const n = m[1] || m[2]; if (cnt.get(n) === 1) out.push({ f, n }); }
  return out; }
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, m => " ".repeat(m.length));
function split(sel){ const out = []; let d = 0, b = ""; for (const c of sel) { if (c === "(") d++; if (c === ")") d--; if (c === "," && !d) { out.push(b); b = ""; } else b += c; } out.push(b); return out; }
function deadCss(){ const words = new Set(CODE.match(/[\w-]+/g)), pre = [...new Set([...CODE.matchAll(/([A-Za-z][\w-]*)\$\{/g), ...CODE.matchAll(/([A-Za-z][\w-]*-)["'`] *\+/g)].map(m => m[1]))].filter(p => p.length > 1);
  const miss = k => !EXT.test(k) && !words.has(k) && !pre.some(p => k.startsWith(p)), flat = p => { let s = p, o; do { o = s; s = s.replace(/\([^()]*\)/g, ""); } while (s !== o); return s; };
  const out = []; for (const f of mods(".css")) { const s = strip(read(path.join(M, f)));
    for (const m of s.matchAll(/([^{}]+)\{([^{}]*)\}/g)) { const sel = m[1], t = sel.trim(); if (!t || /^@|^(from|to|\d+%)/.test(t)) continue;
      if (split(t).every(p => [...flat(p).matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].some(x => miss(x[1])))) out.push({ f, sel:t, a:m.index + sel.length - sel.trimStart().length, b:m.index + m[0].length }); } }
  return out; }
function fix(){ const by = new Map(); for (const r of deadCss()) by.set(r.f, [...(by.get(r.f) || []), r]); let n = 0;
  for (const [f, L] of by) { const p = path.join(M, f); let s = read(p); for (const r of L.reverse()) { s = s.slice(0, r.a) + s.slice(r.b); n++; } fs.writeFileSync(p, s.replace(/@media[^{]*\{\s*\}/g, "").replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n")); }
  return n; }
module.exports = { deadNames, deadCss, num };
if (require.main === module) { if (process.argv.includes("--fix")) console.log("حُذفت قواعد التنسيق الميتة:", fix());
  const N = deadNames(), C = deadCss(); N.forEach(x => console.log("دالة ", x.f, x.n)); C.forEach(x => console.log("تنسيق", x.f, x.sel.slice(0, 90))); console.log(`دوال ${N.length}، تنسيق ${C.length}`); }
