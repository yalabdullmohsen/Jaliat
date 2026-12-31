/* زر داخل الصفحة يُربط بالمستند (ev.target.closest) لا بالعنصر: الصفحة تُبنى في نسخة مخفية ثم تُنقل، وما حفظ مرجعها يموت (31/12/2026) */
const test = require("node:test"), a = require("node:assert"), fs = require("fs"), path = require("path"), D = path.join(__dirname, "../../src/modules");
const OK = new Set(["add182.js"]);   /* عناصره كلها في بطاقة واحدة تُنقل معًا، ولا يقرأ الصفحة */
test("لا زر في الصفحة يحمل onclick خاصًا به", () => { const bad = [];
  for (const f of fs.readdirSync(D).filter(x => x.endsWith(".js") && !OK.has(x))) fs.readFileSync(path.join(D, f), "utf8").split("\n").forEach((l, i) => { if (/\.onclick\s*=/.test(l)) bad.push(`${f}:${i + 1}`); });
  a.deepEqual(bad, []); });
