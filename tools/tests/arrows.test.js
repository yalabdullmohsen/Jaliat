// السهمان ‹ › ينقلبان مع اتجاه النص: «‹» للرجوع والسابق وحدهما، و«›» للفتح والانتقال (كانت أسهم الفتح تشير إلى الخلف). و«▸» و«◂» لا ينقلبان، فلا يُستعملان
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), R = path.join(__dirname, "../..");
const F = [...fs.readdirSync(R).filter(f => /^portal.*\.(js|html|css)$/.test(f)), "src/base/index.html", ...fs.readdirSync(path.join(R, "src/modules")).map(f => "src/modules/" + f)], rd = f => fs.readFileSync(path.join(R, f), "utf8");
const around = (s, i) => s.slice(s.lastIndexOf("<button", i) < 0 || i - s.lastIndexOf("<button", i) > 220 ? Math.max(0, i - 15) : s.lastIndexOf("<button", i), i + 14);
test("كل ‹ رجوع أو سابق في زره نفسه، ولا › على زر رجوع", () => { const bad = []; for (const f of F) { const s = rd(f);
  for (const m of s.matchAll(/[‹›]/g)) { const back = /السابق|رجوع|كل الموظفين/.test(around(s, m.index)); if (back !== (m[0] === "‹")) bad.push(f + ": " + s.slice(m.index - 30, m.index + 12)); } } assert.deepEqual(bad, []); });
test("لا أسهم لا تنقلب مع الاتجاه، ولا رموز مكتوبة بأرقامها", () => assert.deepEqual(F.filter(f => /[▸◂►◄]|\\203[9a]/i.test(rd(f))), []));
test("المنطقة والمحافظة لا تتكرران", () => { const locTx = new Function(/const locTx = .*;/.exec(rd("src/base/index.html"))[0] + "return locTx;")();
  assert.equal(locTx({ area:"حولي ", gov:"حولي" }), "حولي"); assert.equal(locTx({ area:"السالمية", gov:"حولي" }), "السالمية · حولي"); assert.equal(locTx({ gov:"حولي" }, "، "), "حولي"); assert.equal(locTx({}), ""); });
test("العدد بالإنجليزية في البوابة: مفرد وجمع، ووقت المسودة بنظام 12 ساعة", () => { const src = rd("portal.html"), rx = /r=r\.replace\((\/.*?\/g),(\(m,n,w\)=>.*?)\);return LG/.exec(src); assert.ok(rx); const f = new Function("r", `return r.replace(${rx[1]},${rx[2]})`);
  assert.equal(f("1 new message(s)"), "1 new message"); assert.equal(f("3 permit(s) expiring soon"), "3 permits expiring soon"); assert.match(rd("portal-home.js"), /minute: "2-digit", hour12: true, timeZone: "Asia\/Kuwait"/); });
