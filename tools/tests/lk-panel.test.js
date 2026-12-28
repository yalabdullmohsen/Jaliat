// كل القوائم الطويلة (capRows): العدد عدد الكل، والزائد يُطوى ولا يختفي (كانت تُقص والرأس يعدّ المقصوص)
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), M = path.join(__dirname, "../../src/modules");
const src = fs.readFileSync(path.join(M, "add20.js"), "utf8"), i = src.indexOf("function capRows"), lk = new Function("icon", "esc", src.slice(i, src.indexOf("const wqRow", i)) + "return lkPanel;")(() => "", s => s);
const rows = n => Array.from({ length:n }, (_, k) => `<i>${k}</i>`), cnt = h => (h.match(/<i>/g) || []).length;
test("كل الصفوف موجودة والعدد صحيح", () => { for (const n of [1, 8, 9, 10, 40]) { const h = lk("س", rows(n)); assert.equal(cnt(h), n); assert.match(h, new RegExp(`class="num">${n}<`)); assert.equal(/cap-rest/.test(h), n > 9); } assert.match(lk("س", rows(40)), /عرض الباقي \(32\)/); assert.equal(lk("س", [null]), ""); });
test("لا قص قبل القائمة في نافذتي المسجد والمحاضر", () => assert.doesNotMatch(fs.readFileSync(path.join(M, "add96.js"), "utf8"), /lkPanel\([^\n]*\.slice\(0,/));
/* يُقبل القص إن ذُكر الباقي أو حدّ العرض بجانب القائمة نفسها */
test("القوائم ذات العدد في رأسها لا تُقص بصمت", () => { const bad = []; for (const f of fs.readdirSync(M).filter(f => f.endsWith(".js"))) { const s = fs.readFileSync(path.join(M, f), "utf8");
  for (const m of s.matchAll(/\$\{(\w+)\.length\}[\s\S]{0,200}?\b\1\.slice\(0, (\d+)\)\.map\(/g)) if (+m[2] >= 5 && !new RegExp(`\\b${m[1]}\\.length (?:- |> )${m[2]}\\b`).test(s.slice(Math.max(0, m.index - 300), m.index + 1200))) bad.push(f + ": " + m[0].slice(-60)); } assert.deepEqual(bad, []); });
/* v794: قاعدة لتقليل الشرح أخفت المسجد والوقت ورقم الكتاب من صفوف «تحتاج تصريح»، فتشابهت دروس المحاضر الواحد */
test("صف «تحتاج تصريح» يعرض المسجد والوقت ورقم الكتاب", () => { for (const f of fs.readdirSync(M).filter(f => f.endsWith(".css"))) assert.doesNotMatch(fs.readFileSync(path.join(M, f), "utf8"), /\.pt-(?:info|row)[^{}]*\{[^}]*display:\s*none/, f);
  const row = /<div class="pt-info">.*?<\/div>/.exec(fs.readFileSync(path.join(M, "add63.js"), "utf8"))?.[0] || ""; for (const x of ["e.mosName", "daysText(e)", "e.time", "e.doc"]) assert.ok(row.includes(x), x); });
test("زر الباقي يُظهر ويُخفي", () => { const h = lk("س", rows(12)); assert.match(h, /<summary><span>عرض الباقي \(4\)<\/span><span>إخفاء الباقي<\/span><\/summary>/); });
