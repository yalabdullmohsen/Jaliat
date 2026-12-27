/* تنسيق البوابة: التصريح الذي تلغيه قاعدة لاحقة بالمحدد نفسه. الترتيب من portal.html نفسه. node tools/portalcss.js يعرضها و--fix يحذفها، واختبار portal-parity يمنع عودتها */
const fs = require("node:fs"), path = require("node:path"), R = path.join(__dirname, ".."), { scan } = require("./csslayers.js");
const files = () => { const h = fs.readFileSync(path.join(R, "portal.html"), "utf8"), a = h.indexOf("<style"), s = h.indexOf(">", a) + 1, e = h.indexOf("</style>", s), L = [["portal.html:style", h.slice(s, e)]], seen = new Set();
  for (const m of h.slice(e, e + 1200).matchAll(/href="([\w./-]+\.css)\?/g)) if (!seen.has(m[1])) { seen.add(m[1]); L.push([m[1], fs.readFileSync(path.join(R, m[1]), "utf8")]); } return L; };
module.exports = { files, dead:() => scan(files()) };
if (require.main === module) { const D = module.exports.dead(); D.forEach(d => console.log(d.f, d.k.slice(0, 100), d.t));
  if (process.argv.includes("--fix")) for (const [f, s0] of files()) { let s = s0; for (const d of D.filter(x => x.f === f).sort((a, b) => b.a - a.a)) s = s.slice(0, d.a) + s.slice(d.e); if (s === s0) continue; s = s.replace(/[^{}]+\{\s*\}/g, m => /@/.test(m) ? m : "");
    const p = path.join(R, f.replace(":style", "")); fs.writeFileSync(p, f.endsWith(":style") ? fs.readFileSync(p, "utf8").replace(s0, () => s) : s); } console.log("المجموع", D.length); }
