// v698: حرّاس إصدار التصريح في سجل واحد: أول من يعيد قيمة يوقف الحفظ، والحارس الذي يرمي يوقفه أيضًا ولا يُبتلع
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const rd = f => fs.readFileSync(path.join(__dirname, "../../src/modules", f), "utf8");
const cut = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); return s.slice(i, s.indexOf(b, i)); };
const FIRST = cut(rd("add256.js"), "function hookFirst(", "\n"), ISSUE = cut(rd("add63.js"), "async function permitIssue(){", "async function permitIssue0(){");
const mk = guards => { const log = [], S = { permits:[], form:{} }, st = { "permitIssue:guard":guards.map(fn => ({ fn })) };
  const run = new Function("hookStore", "hookSeq", "S", "permitIssue0", "saveOnce", "window", FIRST + "\n" + ISSUE + "; return permitIssue;")(() => st, async n => { log.push(n); }, S, async () => { log.push("save"); S.permits = [{}]; return "ok"; }, (F, fn) => fn(), {});
  return { run, log }; };
test("كل الحرّاس يمرون: حفظ ثم ما بعد الإصدار", async () => { const x = mk([() => {}, () => {}]); assert.equal(await x.run(), "ok"); assert.deepEqual(x.log, ["save", "permitIssue:done"]); });
test("حارس واحد يكفي للمنع، والأحدث أولًا", async () => { const seen = [], x = mk([() => { seen.push("قديم"); }, () => { seen.push("حديث"); return null; }]); assert.equal(await x.run(), null); assert.deepEqual(x.log, []); assert.deepEqual(seen, ["حديث"]); });
test("حارس يرمي خطأً: لا حفظ", async () => { const x = mk([() => { throw new Error("x"); }]); await assert.rejects(x.run()); assert.deepEqual(x.log, []); });
test("الحرّاس الأربعة مسجلة", () => { const n = ["add63.js", "add66.js", "add73.js", "add91.js"].map(f => (rd(f).match(/hookOn\("permitIssue:guard"/g) || []).length); assert.deepEqual(n, [1, 1, 1, 1]); });
