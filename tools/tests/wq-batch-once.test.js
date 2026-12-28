// اختناق 28/12/2026: ربط الرد بكتابنا كان يُحسب لكل صف في دفعة المزامنة فاختنق الخادم 18 دقيقة. يُحسب للدفعة مرة (wq_reply_refs، v786a وv786b)
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), D = path.join(__dirname, "../../docs/migrations");
const num = f => +(/_v(\d+)[a-z]?_/.exec(f)?.[1] || 0);
test("لا ترحيل بعد v786 يعيد الحساب لكل صف", () => { const F = fs.readdirSync(D).filter(f => num(f) >= 786 && !/down\.sql$/.test(f)); assert.ok(F.some(f => /v786b/.test(f)));
  assert.deepEqual(F.filter(f => !/v786[ab]_/.test(f) && /wq_reply_ref\(/.test(fs.readFileSync(path.join(D, f), "utf8"))), []); });
