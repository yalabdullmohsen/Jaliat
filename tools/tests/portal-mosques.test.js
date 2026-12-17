/* v410: مساجد المنسق = مساجد أنشطته الجارية والقادمة، ولا يندمج مسجدان بالاسم نفسه في منطقتين */
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path");
const R = path.join(__dirname, "..", ".."), s = fs.readFileSync(path.join(R, "portal-khat.js"), "utf8"), PN = require(path.join(R, "portal-nav.js"));
test("khMos", () => { const code = s.slice(s.indexOf("const khNm"), s.indexOf("const khActs")), A = (mosque, area, status, grp) => ({ id: mosque + area + status, mosque, area, status, grp });
  const I = { mosques: [{ name: "الصحابة", area: "أبو حليفة", gov: "الأحمدي" }], acts: [A("الصحابة", "أبو حليفة", "قائم", "now"), A("مسجد الصحابه", "أبو حليفة", "قادم", "next"), A("الصحابة", "الجهراء", "قائم", "now"), A("قديم", "حولي", "منتهٍ", "past"), A("ملغى", "حولي", "مؤجل", "now")] };
  const M = [...new Function("PN", "I", "kwToday", "actGrp", code + ";return khMos()")(PN, I, () => "2026-12-17", a => a.grp).values()];
  assert.deepEqual(M.map(m => [m.name, m.area, m.gov, m.acts.length]), [["الصحابة", "أبو حليفة", "الأحمدي", 2], ["الصحابة", "الجهراء", "", 1]]); });
