// JL-WOMEN: قسم «التعريف بالإسلام للنساء» (daw_w) بصفحات الجاليات نفسها وبيانات منفصلة في RLS (طلب يوسف 2026-12-02).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");
const UP = rd("docs/migrations/2026-12-02_women_section.sql");
const DOWN = rd("docs/migrations/2026-12-02_women_section.down.sql");
const code = s => s.replace(/^--.*$/gm, "");

test("الهجرة آمنة: لا حذف صفوف ولا جداول ولا أعمدة ولا سياسات، والصفوف الحالية لقسم الرجال", () => {
  assert.doesNotMatch(code(UP), /\b(delete\s+from|truncate|drop\s+table|drop\s+column|drop\s+policy)\b/i);
  assert.match(UP, /add column if not exists dept text not null default ''com_m''/);
  assert.match(UP, /alter column dept set default public\.cur_dept\(\)/);
});

test("RLS: السياسة المقيِّدة = القسم الحالي فقط وضمن صلاحية المستخدم، قراءةً وكتابةً", () => {
  assert.match(UP, /using \(dept = \(select public\.cur_dept\(\)\) and public\.dept_ok\(dept\)\) with check \(dept = \(select public\.cur_dept\(\)\) and public\.dept_ok\(dept\)\)/);
  assert.match(UP, /when p\.dept = any\(public\.jl_secs\(\)\) then p\.dept/, "موظف القسم مقيّد بقسمه ولا يبدّل");
  assert.match(UP, /p = any\(public\.jl_secs\(\)\)\) or not public\.dept_ok\(p\)/, "المبدّل لمن يرى القسمين فقط");
});

test("دوال المعرّف الخاصة بالبوابة محمية بحارس، والأصل بلا تنفيذ للعميل", () => {
  assert.match(UP, /perform public\.jl_men_only\(\); return public\.%I\(%s\)/);
  assert.match(UP, /revoke all on function public\.%I\(%s\) from public, anon, authenticated', nm/);
  for (const f of ["staff_portal_inbox", "staff_portal_signups", "staff_portal_accounts", "staff_sreports"]) assert.ok(UP.includes(`'${f}'`));
});

test("الإحصاءات العامة لا تخلط القسمين: المفاتيح القديمة لقسم الجاليات، ولكل قسم رقمه", () => {
  const f = UP.split("function public.injaz_public_stats()")[1];
  assert.match(f, /where dept = d/);
  assert.match(f, /'sections'/);
  assert.doesNotMatch(f, /basma/);
});

test("التراجع يعيد السياسات ولا يحذف بيانات القسم النسائي", () => {
  assert.match(DOWN, /dept_ok\(''com_m''::text\)/);
  assert.doesNotMatch(code(DOWN), /drop\s+column|delete\s+from|truncate/i);
});

test("الواجهة: القسم النسائي بصفحات الجاليات الكاملة، والمبدّل للمدير، والقوائم المرجعية بقسمها", () => {
  const a81 = rd("src/modules/add81.js"), w = rd("src/modules/add199.js");
  assert.match(a81, /const JL_SECS = \["com_m", "daw_w", "com_w"\];/);
  assert.match(a81, /if \(!prof \|\| !prof\.active \|\| dpJL\(d\)/);
  assert.match(rd("src/base/index.html"), /p_ref:jlRef\(r\)/);
  assert.match(w, /sb\.rpc\("set_view_dept", \{ p: code \}\)/);
  assert.match(w, /S\.me\.dept === "all" \|\| S\.me\.dept === "ctl_com"/);
  assert.match(rd("src/modules/add82.js"), /want = dpOnly\(\) \? dpMe\(\) : jlSec\(\);/);
  assert.match(rd("src/build.py"), /\badd199\b/);
  const app = (rd("app.js") + rd("app-more.js")); assert.ok(app.includes("set_view_dept") && app.includes("التعريف بالإسلام (نساء)"));
});

test("موظفة القسم النسائي: لا تُطلب لها بيانات يرفضها الخادم", () => {
  assert.match(rd("src/modules/add188.js"), /async function pinLoad\(\)\{ if \(womenOnly\(\)\) return;/);
  assert.match(rd("src/modules/add187.js"), /async function puLoad\(\)\{ if \(womenOnly\(\)\) return;/);
  assert.match(rd("src/modules/add17.js"), /womenOnly\(\) \? \{ data:null \} : await sb\.rpc\("permit_assets_get"\)/);
});
