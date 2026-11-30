// JL-PROFILE-ALL: كل موظف في قسم الجاليات يعتمد طلب «تحديث بياناتي»، لا admin/editor فقط (قرار يوسف 2026-12-01).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");
const UP = rd("docs/migrations/2026-12-01_profile_decide_all_staff.sql");
const DOWN = rd("docs/migrations/2026-12-01_profile_decide_all_staff.down.sql");
const UI = rd("src/modules/add187.js");

test("الخادم: أي مستخدم نظام في قسم الجاليات، بلا قصر على admin/editor", () => {
  assert.match(UP, /if my_role\(\) is null or not dept_ok\('com_m'\) then raise exception 'غير مصرح'/);
  assert.doesNotMatch(UP.replace(/^--.*$/gm, ""), /'admin', 'editor'/);
});

test("الخادم: لا تنفيذ لـ anon ولا public، والتنفيذ لـ authenticated فقط", () => {
  assert.match(UP, /revoke all on function public\.staff_profile_decide\(uuid, boolean, text\) from public, anon;/);
  assert.match(UP, /grant execute on function public\.staff_profile_decide\(uuid, boolean, text\) to authenticated;/);
  assert.doesNotMatch(UP, /grant execute[^;]*staff_profile_decide[^;]*anon/);
});

test("باقي الدالة كما هي: المنطق نفسه في الهجرة والتراجع عدا سطر الصلاحية", () => {
  const body = s => s.split("$f$")[1].split("\n").filter(l => !/my_role\(\)/.test(l)).join("\n");
  assert.equal(body(UP), body(DOWN));
  assert.match(DOWN, /not in \('admin', 'editor'\)/);
});

test("الواجهة: أزرار الموافقة والرفض وبند الأولويات لكل موظف (puCan) لا للمحرر فقط", () => {
  assert.match(UI, /const puCan = \(\) => !!S\.me;/);
  assert.doesNotMatch(UI, /S\.canWrite/);
  assert.equal((UI.match(/puCan\(\)/g) || []).length, 3);
});
