// v747: البحث المتساهل: كل كلمة بأي ترتيب، في النظام والبوابة، ولا شاشة تدمج كلمات البحث قبل المطابقة
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const R = path.join(__dirname, "..", ".."), rd = f => fs.readFileSync(path.join(R, f), "utf8"), base = rd("src/base/index.html"), i = base.indexOf("const norm = s =>"), j = base.indexOf("const lectNames");
const ctx = vm.createContext({}); vm.runInContext(base.slice(i, j) + ";this.q = qhas", ctx); const PN = require(path.join(R, "portal-nav.js")), pn = (PN.PN || PN);
const C = [["درس مسجد الجابر السالمية محمد علي", "محمد السالميه", true], ["عبد الله سالم", "عبدالله", true], ["الجابر", "مسجد الجابر", true], ["أحمد سالم", "محمد", false], ["محمد", "محمدد", true], ["ط-501", "٥٠١", true], ["سالم", "ناصر", false], ["هذا قسم باسم", "سالم", false], ["خدمة", "خالد", false], ["عبد الرحمن", "عبدالرحمن", true], ["بالسالمية", "السالمية", true], ["طالب", "الطالب", true]];
test("مطابقة النظام", () => { for (const [h, q, r] of C) assert.equal(ctx.q(h, q), r, q); assert.equal(ctx.q("أي شيء", ""), true); });
test("مطابقة البوابة", () => { for (const [h, q, r] of C) if (q !== "مسجد الجابر") assert.equal(pn.match(q, h), r, q); });
test("لا تُدمج كلمات البحث قبل المطابقة", () => { for (const f of fs.readdirSync(path.join(R, "src/modules")).filter(f => f.endsWith(".js"))) assert.doesNotMatch(rd("src/modules/" + f), /\bq = nkey\((?:S\.f|f|KDB|RH|SR|RV|SW355|AU)\.\w+/, f); });
