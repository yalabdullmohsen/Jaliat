/* تصريح تنسيق تلغيه قاعدة لاحقة بالمحدد نفسه والسياق نفسه (طبقة ميتة). node tools/csslayers.js يعرضها و--fix يحذفها، والاختبار tools/tests/csslayers.test.js يمنع عودتها.
   يُستثنى البديل المقصود للأجهزة القديمة: قيمة لاحقة بصيغة حديثة (dvh، color-mix…) قبلها قيمة تقليدية. */
const fs = require("node:fs"), path = require("node:path"), M = path.join(__dirname, "../src/modules");
const NEW = /\b\d+[ds]v[hw]\b|color-mix\(|\bclip\b|fit-content|env\(|\bmin\(|\bmax\(|clamp\(/, num = f => +((f.match(/\d+/) || [0])[0]);
/* ترتيب البناء نفسه (src/build.py): تنسيق الملف الأساسي، ثم القائمة المكتوبة فيه، ثم بقية الوحدات بأرقامها */
const order = () => { const b = fs.readFileSync(path.join(M, "../build.py"), "utf8"), i = b.indexOf("css = open("), L = [...b.slice(i, b.indexOf("\n", i)).matchAll(/"(\w+\.css)"/g)].map(m => m[1]).filter(f => f !== "components.css");
  const rest = fs.readdirSync(M).filter(f => /^add\d+\.css$/.test(f) && !L.includes(f)).sort((a, b) => num(a) - num(b));
  return ["../base/index.html", ...L, ...rest, "components.css"].map(f => [f, fs.readFileSync(path.join(M, f), "utf8")]); };
/* من الملف الأساسي يُقرأ آخر <style> وحده (إليه تُضاف تنسيقات الوحدات)، وغيره فراغ بالطول نفسه فلا تتغير المواضع */
const only = (f, s) => { if (!f.endsWith(".html")) return s; const e = s.indexOf("</style>\n\n</head>"), a = s.lastIndexOf("<style", e), b = s.indexOf(">", a) + 1; return " ".repeat(b) + s.slice(b, e); };
const blank = s => s.replace(/\/\*[\s\S]*?\*\//g, c => " ".repeat(c.length));
function rules(s, off, ctx, f, out){ let i = 0;
  while (i < s.length) { const o = s.indexOf("{", i); if (o < 0) break; let h0 = s.slice(i, o); const semi = h0.lastIndexOf(";"), st = i + semi + 1, head = h0.slice(semi + 1).trim(); let d = 1, j = o + 1;
    while (j < s.length && d) { if (s[j] === "{") d++; else if (s[j] === "}") d--; j++; }
    if (/^@(media|supports|container)/.test(head)) rules(s.slice(o + 1, j - 1), off + o + 1, ctx + head.replace(/\s+/g, " ") + "|", f, out);
    else if (head && !head.startsWith("@")) out.push({ f, k:ctx + head.replace(/\s+/g, " ").replace(/\s*,\s*/g, ","), a:off + st, b:off + o + 1, e:off + j, body:s.slice(o + 1, j - 1) });
    i = j; } return out; }
function decls(r){ const out = []; let i = 0, p = 0, q = ""; const s = r.body + ";";
  for (let j = 0; j < s.length; j++) { const c = s[j]; if (q) { if (c === q) q = ""; continue; } if (c === '"' || c === "'") q = c; else if (c === "(") p++; else if (c === ")") p--;
    else if (c === ";" && !p) { const m = s.slice(i, j).match(/^\s*([\w-]+)\s*:\s*([\s\S]+)$/); if (m) out.push({ n:m[1], v:m[2].trim(), imp:/!important/.test(m[2]), a:r.b + i, e:Math.min(r.b + j + 1, r.e - 1) }); i = j + 1; } } return out; }
function scan(files){ const F = files || order(), R = F.flatMap(([f, s]) => rules(blank(only(f, s)), 0, "", f, [])), last = {}, dead = [];
  for (const r of R.reverse()) { const L = last[r.k] ||= {}, D = decls(r), cur = {};
    for (const d of D) { const x = L[d.n]; if (x && (x.imp || !d.imp) && !(NEW.test(x.v) && !NEW.test(d.v))) dead.push({ f:r.f, k:r.k, a:d.a, e:d.e, t:d.n + ":" + d.v }); else cur[d.n] = d; }
    for (const n in cur) if (!L[n] || !L[n].imp || cur[n].imp) L[n] ||= cur[n]; }
  return dead.reverse(); }
module.exports = { scan, order, rules, decls, only, blank, NEW };
if (require.main === module) { const D = scan();
  if (process.argv.includes("--fix")) for (const [f, s0] of order()) { let s = s0; for (const d of D.filter(x => x.f === f).sort((a, b) => b.a - a.a)) s = s.slice(0, d.a) + s.slice(d.e); const cut = f.endsWith(".html") ? [s.lastIndexOf("<style", s.indexOf("</style>\n\n</head>")), s.indexOf("</style>\n\n</head>")] : [0, s.length], pre = s.slice(0, cut[0]), post = s.slice(cut[1]); s = s.slice(...cut); { let p; do { p = s; s = s.replace(/(^|[}\n{])(?:@media[^{}\n]+|[^{}@;\/\n]+)\{\s*\}\n?/g, "$1"); } while (p !== s); } s = pre + s + post; if (s !== s0) fs.writeFileSync(path.join(M, f), s); }
  else D.slice(0, +process.argv[2] || 40).forEach(d => console.log(d.f, d.k, d.t)); console.log("المجموع", D.length); }
