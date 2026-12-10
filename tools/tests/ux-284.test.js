// v284: القائمة الجانبية الهرمية (الأساسي أولًا والبقية تحت «المزيد») والشريط السفلي
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const rd = (...p) => fs.readFileSync(path.join(__dirname, "../..", ...p), "utf8");
const js = rd("src/modules/add284.js"), css = rd("src/modules/add284.css");
const P = new Function(js.slice(js.indexOf("/*NV-PURE*/"), js.indexOf("/*NV-PURE-END*/")) + "; return { NV_TOP, nvSplit };")();

test("الأساسي أولًا بترتيبه، والبقية ثانوية، ولا يضيع أي عنصر", () => {
  const keys = ["home", "aihub", "tasks", "fix", "notes", "copilot", "guide", "sla", "exec", "myinbox", "oblig", "txc"];
  const r = P.nvSplit("work", keys, {});
  assert.deepEqual(r.prim, ["home", "myinbox", "tasks", "txc", "oblig", "aihub"]);
  assert.deepEqual([...r.prim, ...r.sec].sort(), keys.slice().sort());
  assert.deepEqual(P.nvSplit("work", keys, { fix:9 }).prim.at(-1), "fix", "ما يكثر المستخدم فتحه يصير أساسيًا");
});

test("لا طي إذا لم يبق أساسي أو كان الثانوي عنصرًا واحدًا", () => {
  assert.deepEqual(P.nvSplit("reps", ["stats", "report"], {}), { prim:["stats", "report"], sec:[] });
  assert.deepEqual(P.nvSplit("khat", ["fsched", "khdb", "rewards"], {}), { prim:["fsched", "khdb", "rewards"], sec:[] });
  assert.deepEqual(P.nvSplit("zzz", ["a", "b", "c"], {}).sec, []);
});

test("لا حذف لعناصر القائمة، والصفحة الحالية والبحث يُظهران المطوي", () => {
  assert.doesNotMatch(js, /\.remove\(\)|sb\.(from|rpc)\(|sbAll\(|rpcAll\(|fetch\(|<style/);
  assert.match(css, /\.nav:not\(\.q-on\) \.ng230:not\(\.nv-open\)>\.ng-b>\.nv-2:not\(\[aria-current="page"\]\)\{display:none\}/);
  assert.match(css, /#side \.nav\.q-on \.ng230\.c230>\.ng-b\{display:flex\}/);
  const c = css.replace(/\/\*[\s\S]*?\*\//g, ""); assert.doesNotMatch(c, /#[0-9a-f]{3,8}\b|rgba?\(|!\s*important/i);
});
