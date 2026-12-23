/* مستمع ينتظر زرًّا لا يُرسم: سمة data-x تُقرأ في معالج ضغط ولا يكتبها أي قالب. node tools/deadui.js يعرضها، والاختبار tools/tests/deadui.test.js يمنع عودتها. */
const fs = require("node:fs"), path = require("node:path"), ROOT = path.join(__dirname, ".."), M = path.join(ROOT, "src/modules");
/* D وds اسمان لمتغيرات أخرى أيضًا: هذه خصائص بيانات لا أزرار */
const NOT_UI = new Set(["data-refs", "data-sermons", "data-t", "data-length"]);
const esc = s => s.replace(/[$\-]/g, "\\$&"), keb = c => "data-" + c.replace(/[A-Z]/g, m => "-" + m.toLowerCase()), cam = n => n.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase());
function scan(files){ const S = files || [...fs.readdirSync(M).filter(f => f.endsWith(".js")).map(f => [f, fs.readFileSync(path.join(M, f), "utf8")]), ...["src/base/index.html", "src/build.py"].map(f => [f, fs.readFileSync(path.join(ROOT, f), "utf8")])];
  const all = S.map(x => x[1]).join("\n"), need = new Map(), put = (n, f) => need.set(n, (need.get(n) || new Set()).add(f));
  for (const [f, s] of S) { for (const m of s.matchAll(/\b(?:dataset|D|ds)\.([a-z][A-Za-z0-9]*)\s*(?:!==\s*undefined|\)|&&)/g)) if (!NOT_UI.has(keb(m[1]))) put(keb(m[1]), f);
    for (const m of s.matchAll(/closest(?:\?\.)?\("([^"]*)"\)/g)) for (const a of m[1].matchAll(/\[(data-[\w-]+)/g)) put(a[1], f); }
  const out = []; for (const [n, fs_] of need) { const drawn = [...all.matchAll(new RegExp(esc(n) + "(?![\\w-])", "g"))].some(m => /[ `"'}{$|\n]/.test(all[m.index - 1] || " "));
    if (!drawn && !new RegExp("dataset\\." + cam(n) + "\\s*=[^=]").test(all)) out.push(n + " " + [...fs_].join(" ")); } return out.sort(); }
module.exports = { scan };
if (require.main === module) { const R = scan(); console.log(R.join("\n")); console.log("المجموع", R.length); }
