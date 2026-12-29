// كتابة أخرى لاسم المسجد في كتاب الجهة تُعرف باسمه المسجل (29/12/2026، كتاب 2612-3396)
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), R = f => fs.readFileSync(path.join(__dirname, "../../src/modules", f), "utf8");
const { WC } = (() => { const s = R("add450.js"); return new Function(s.slice(s.indexOf("const WC ="), s.indexOf("\n};", s.indexOf("const WC =")) + 3) + ";return { WC }")(); })(), nkey = s => String(s || "").replace(/[أإآ]/g, "ا").replace(/\s+/g, " ").trim();
const cut = (f, a) => { const s = R(f), i = s.indexOf(a); return s.slice(i, s.indexOf("\n", i)); }, S = { mosques:[{ id:"m1", name:"خالد مثال الحميضي", area:"المهبولة ق1", gov:"الأحمدي", aka:["خالد مثال الحميدي"] }, { id:"m2", name:"حبيب الحميدي", area:"المهبولة", aka:"نص" }] };
const f = new Function("S", "nkey", "WC", ["const mosAka", "function mosByName"].map(a => cut("add10.js", a)).join("\n") + "\n" + cut("add63.js", "const pMosId") + "\nreturn { mosByName, pMosId }")(S, nkey, WC);
test("الكتابتان مسجد واحد، وغيره كما هو", () => { assert.equal(f.mosByName("مسجد خالد مثال الحميدي")?.id, "m1"); assert.equal(f.mosByName("خالد مثال الحميضي")?.id, "m1"); assert.equal(f.mosByName("حبيب الحميدي")?.id, "m2");
  assert.equal(f.pMosId("مسجد خالد مثال الحميدي", "المهبولة"), "m1"); assert.equal(f.pMosId("مسجد حبيب الحميدي", "المهبولة"), "m2"); });
