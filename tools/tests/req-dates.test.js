// نهاية الشهر ومنتصف الليل والخطوة التالية في الطلبات والتصاريح. بيانات وهمية
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const rd = f => fs.readFileSync(path.join(__dirname, "../../src", f), "utf8"), B = rd("base/index.html"), M = n => rd(`modules/${n}.js`);
const line = (s, a) => { const i = s.indexOf(a); assert.ok(i >= 0, a); return s.slice(i, s.indexOf("\n", i)); };
const base = "const pad = n => String(n).padStart(2, '0');" + B.slice(B.indexOf("const isoOf = d"), B.indexOf("let TODAY = isoOf")) + line(M("add11"), "const addDays =") + "\n" + line(M("add11"), "const addMonths =");
test("ستة أشهر من آخر الشهر لا تتجاوز ما يقبله الخادم", () => { const c = vm.createContext({}); vm.runInContext(base, c); const f = (d, n) => vm.runInContext(`addMonths("${d}", ${n})`, c);
  assert.deepEqual([f("2026-08-31", 6), f("2027-08-30", 6), f("2026-12-31", 6), f("2026-05-31", 6), f("2027-03-31", -1), f("2026-12-15", 6)], ["2027-02-28", "2028-02-29", "2027-06-30", "2026-11-30", "2027-02-28", "2027-06-15"]); });
test("ما وصل أو صدر بعد منتصف الليل يُحسب بيوم الكويت لا باليوم السابق", () => { const c = vm.createContext({}); vm.runInContext(base, c); assert.equal(vm.runInContext('kwIso("2026-12-26T21:30:00+00:00")', c), "2026-12-27"); assert.equal(vm.runInContext('kwIso("")', c), "");
assert.equal(vm.runInContext('kwIso("2026-12-27")', c), "2026-12-27", "تاريخ بلا وقت يبقى كما هو"); assert.equal(vm.runInContext("kwIso(null)", c), "");
  for (const f of fs.readdirSync(path.join(__dirname, "../../src/modules")).filter(x => x.endsWith(".js") && x !== "add442.js")) assert.doesNotMatch(M(f.slice(0, -3)), /(_at|\bat)( \|\| [\w.]+)*( \|\| "")?\)?\??\.slice\(0, ?10\)/, f + ": استعمل kwIso(الوقت)"); assert.match(line(M("add43"), "const ln = !!S[i + 1]"), /fmt\(kwIso\(s\.at\)\)/); });
