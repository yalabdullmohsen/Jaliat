// لا طبقات: لا دالة تُعاد كتابتها في وحدة لاحقة (f = function… أو f = wrap(f)). الإضافة بـhookOn أو بتعديل مرحلة الدالة نفسها.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const D = path.join(__dirname, "../../src/modules"), rd = f => fs.readFileSync(f, "utf8");
const files = [path.join(D, "../base/index.html"), ...fs.readdirSync(D).filter(f => /^add\d+\.js$/.test(f)).map(f => path.join(D, f))];
const find = src => { const names = new Set([...src.matchAll(/^(?:async )?function\*? ([\w$]+)\(/gm)].map(m => m[1]));
  return [...src.matchAll(/^(?:\{ .{0,80}?|  )?([\w$]+) = (?:async )?(?:function\b|\(?[\w$, ]*\)? ?=>|[\w$]+\(\1[,)])/gm)].map(m => m[1]).filter(n => names.has(n)); };
test("لا دالة تُعاد كتابتها بعد تعريفها", () => {
  assert.deepEqual(find(files.map(rd).join("\n")), []);
  assert.deepEqual(find("function f(){}\nconst _f = f;\nf = function(){ _f(); };"), ["f"], "الفاحص يكشف الغلاف");
  assert.deepEqual(find("function f(){}\nf = wrap(f, 1);"), ["f"]);
});
