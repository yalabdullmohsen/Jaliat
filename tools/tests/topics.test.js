// كل وحدة في موضوع واحد من tools/topics.txt، فيوصل where.py --topic إلى ملفاته مباشرة
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), R = path.join(__dirname, "../..");
test("فهرس المواضيع كامل بلا تكرار", () => { const L = fs.readFileSync(path.join(R, "tools/topics.txt"), "utf8").split("\n").filter(l => l && l[0] !== "#").flatMap(l => l.split("|")[2].trim().split(/\s+/)), F = fs.readdirSync(path.join(R, "src/modules")).filter(f => /^add\d*\.js$/.test(f)).map(f => f.slice(0, -3)); assert.deepEqual([...L].sort(), F.sort()); });
/* شاشة تُعدَّل في قالبها لا بعد رسمها: hookOn لشاشة (v…) يضيف قبلها أو بعدها، ولا يعيد تركيب نصها بـreplace */
test("لا ترقيع لنص شاشة بعد رسمها", () => { const M = path.join(R, "src/modules"), bad = []; for (const f of fs.readdirSync(M).filter(f => f.endsWith(".js"))) { const s = fs.readFileSync(path.join(M, f), "utf8"); for (const m of s.matchAll(/hookOn\("(v[A-Z][\w:]*)", h =>/g)) { const b = s.slice(m.index, s.indexOf(`"add`, m.index)); if (/\bh ?= ?h\.replace\(|return h\.replace\(/.test(b)) bad.push(f + " " + m[1]); } }
  assert.deepEqual(bad, []);
  /* وكذلك البطاقات والجداول: الصف يُكتب في قالبه، لا يُبحث عنه في نص الصفحة بعد تركيبه (صفحة المساجد كانت تعيد البحث مرة لكل مسجد، v734) */
  for (const f of fs.readdirSync(M).filter(f => f.endsWith(".js") && f !== "add324.js")) assert.doesNotMatch(fs.readFileSync(path.join(M, f), "utf8"), /\bh = h\.replace\(|return h\.replace\(|replace\(\/<tr data-open/, f);
  /* الرئيسية والنسخ الاحتياطي قالب واحد لكل منهما بترتيبه النهائي، ولا دالة تعيد ترتيب الشاشة بعد رسمها (v733) */
  const A = fs.readdirSync(M).filter(f => f.endsWith(".js")).map(f => fs.readFileSync(path.join(M, f), "utf8")).join("\n"); assert.doesNotMatch(A, /hookOn\("(vHome|vBackups)/); assert.doesNotMatch(A, /function (homeTidy|homeMore|home251|hfLayout)\(/); });
/* تبويب وثيقة يرشّح القائمة وحدها: استبدال S.wq مؤقتًا كان يخفي «المطلوب منك» وسطر «على كتابنا» في التبويبات الفرعية (v732) */
test("تبويبات وثيقة لا تستبدل كل الكتب أثناء الرسم", () => { const s = ["add17.js", "add47.js"].map(f => fs.readFileSync(path.join(R, "src/modules", f), "utf8")).join("\n"); assert.doesNotMatch(s, /S\.wq = all/); assert.match(s, /kinds = wqkNow\(\)\[2\]/); assert.match(s, /!kinds \|\| kinds\.includes\(w\.kind\)/); });
