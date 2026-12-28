// السهمان ‹ › ينقلبان مع اتجاه النص: «‹» للرجوع والسابق وحدهما، و«›» للفتح والانتقال (كانت أسهم الفتح تشير إلى الخلف)
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), R = path.join(__dirname, "../..");
const F = [...fs.readdirSync(R).filter(f => /^portal.*\.(js|html)$/.test(f)), "src/base/index.html", ...fs.readdirSync(path.join(R, "src/modules")).map(f => "src/modules/" + f)];
test("كل ‹ رجوع أو سابق", () => { const bad = []; for (const f of F) { const s = fs.readFileSync(path.join(R, f), "utf8");
  for (const m of s.matchAll(/‹/g)) if (!/السابق|رجوع|كل الموظفين/.test(s.slice(Math.max(0, m.index - 40), m.index + 16))) bad.push(f + ": " + s.slice(m.index - 30, m.index + 12)); } assert.deepEqual(bad, []); });
