// v614: «[sbAll] watheqa_docs: 0/null» (49 مرة) لا يذكر سبب الخطأ؛ السجل يحمل الآن رسالة الخادم ليُشخَّص السبب الجذري (مهلة/صلاحية/شبكة).
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "..", "..", "src", "modules", "add213.js"), "utf8");
test("سجل sbAll يتضمن رسالة الخطأ عند الفشل", () => { assert.match(src, /logErr\("sbAll"[^\n]*r\.error \? " \| " \+ String\(r\.error\.message/); });
