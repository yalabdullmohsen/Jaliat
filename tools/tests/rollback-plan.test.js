// كل ترحيل منذ v712 له تراجع مكتوب، أو سبب يمنعه لأنه يعيد فتح ثغرة
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), D = "docs/migrations/";
const N = f => (f.match(/_(v\d+[a-z]?)_/) || [])[1], md = fs.readFileSync(D + "ROLLBACK.md", "utf8"), rows = [...md.matchAll(/^\| (v\d+[a-z]?_\w+) \| (ملف|للأمام فقط): (.+) \|$/gm)];
test("لا ترحيل بلا خطة تراجع", () => { const need = fs.readdirSync(D).filter(f => /\.sql$/.test(f) && !/_down\.sql$|PENDING/.test(f) && parseInt(N(f)?.slice(1)) >= 712), have = new Set(rows.map(r => r[1]));
  assert.ok(need.length >= 15); for (const f of need) assert.ok(have.has(f.replace(/^[\d-]+_|\.sql$/g, "")), f); });
test("ملف التراجع موجود، والممنوع سببه مكتوب", () => { for (const [, , k, v] of rows) k === "ملف" ? assert.ok(fs.existsSync(D + v), v) : assert.ok(v.length > 10, v); });
test("تراجع v719 وما بعده لا يستعمل fn_patch: تتخطى الإزالة بصمت لأن النص السابق جزء من الحالي", () => {
  for (const f of fs.readdirSync(D).filter(f => /_down\.sql$/.test(f) && parseInt(N(f)?.slice(1)) >= 719)) assert.doesNotMatch(fs.readFileSync(D + f, "utf8").replace(/^--.*$/gm, ""), /fn_patch/, f); });
