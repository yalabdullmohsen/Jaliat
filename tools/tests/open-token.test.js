// خطأ فعلي 21/12/2026 (client_errors: evaluating 'n.ref'): زر data-open="req:…" كان يصل إلى listForm التي لا تعرف إلا mos وdoc وco فتنهار.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const h = fs.readFileSync(path.join(__dirname, "..", "..", "src", "base", "index.html"), "utf8");
const line = h.split("\n").find(l => /^\s*if \(ds\.open\) \{ const \[k, id\]/.test(l));
const run = open => { const calls = [], f = n => (...a) => { calls.push([n, ...a]); };
  new Function("ds", "actForm", "khForm", "noteForm", "listForm", "openLink", line)({ open }, f("act"), f("kh"), f("note"), f("list"), f("link")); return calls; };
test("كل رمز غير القوائم الثلاث يمر عبر openLink", () => {
  assert.ok(line);
  assert.deepEqual(run("mos:m1"), [["list", "mos", "m1"]]); assert.deepEqual(run("co:3"), [["list", "co", 3]]); assert.deepEqual(run("doc:2609-1"), [["list", "doc", "2609-1"]]);
  assert.deepEqual(run("act:a1"), [["act", "a1"]]); assert.deepEqual(run("kh:k1"), [["kh", "k1"]]);
  for (const t of ["req:r1", "task:t1", "wq:w1", "permit:p1", "bk:b1"]) assert.deepEqual(run(t), [["link", t]]);
});
