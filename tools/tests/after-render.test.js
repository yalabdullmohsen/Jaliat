// v746: خطوات ما بعد الرسم لا تزيد: صف الجدول وبطاقته يكتملان في قالبهما، ولا يُبحث عنهما بعد الرسم لإضافة زر أو وسم
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const D = path.join(__dirname, "..", "..", "src", "modules"), all = fs.readdirSync(D).filter(f => f.endsWith(".js")).map(f => fs.readFileSync(path.join(D, f), "utf8")).join("\n");
test("خطوات ما بعد الرسم لا تتجاوز سقفها", () => assert.ok((all.match(/hookOn\(\s*"afterRender/g) || []).length <= 73));
test("بطاقة التسجيل وصفوف الخطباء والمنسقين من قوالبها", () => { for (const s of ["srActs(r)", "fsSwapBtns(id, fri)", "khActsBtn(p.name)", "coBtns(c)", "cfSug(t"]) assert.ok(all.includes(s), s); assert.doesNotMatch(all, /querySelectorAll\([^)]*(sr-a|fs-tb|kdb-t|corow)/); });
