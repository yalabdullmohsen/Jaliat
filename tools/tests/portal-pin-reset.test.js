// JL-PIN: «تغيير الرقم السري» للموظف و«نسيت الرقم السري؟» في البوابة. بيانات وهمية فقط.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");
const SRC = rd("src/modules/add188.js");
const PIN = new Function("module", SRC.slice(SRC.indexOf("/*PIN>*/"), SRC.indexOf("/*<PIN*/")) + "\nreturn PIN;")({});
const MIG = rd("docs/migrations/2026-12-01_portal_pin_reset.sql");
const DOWN = rd("docs/migrations/2026-12-01_portal_pin_reset.down.sql");
const UI = rd("src/modules/add189.js");
const fn = n => MIG.slice(MIG.indexOf("function public." + n), MIG.indexOf("$f$;", MIG.indexOf("function public." + n)));

test("الصندوق: طلب «نسيت الرقم السري» يفتح نافذة تغيير الرقم للحساب نفسه", () => {
  const x = { k:"pin", id:"r1", aid:"a1", at:"2026-11-30T08:00:00Z", comm:"جالية تجريبية", who:"اسم تجريبي", pk:"p1", sum:{ role:"شيخ", ready:true } };
  assert.equal(PIN.KIND.pin, "نسيت الرقم السري");
  assert.deepEqual(PIN.link(x), { pinset:"a1" });
  assert.match(PIN.what(x), /شيخ\/خطيب/);
  assert.equal(PIN.rank([x], "2026-12-01")[0].k, "pin");
  assert.match(SRC, /L\.pinset\) paPinOpen\(L\.pinset, x\.who\)/);
  assert.match(SRC, /"portal_pin"\]/, "تحديث حي عند الطلب الجديد");
});

test("الموظف: الدالة لكل موظفي القسم بفحص الصندوق نفسه، وبقواعد البوابة، وبلا إعادة الرقم", () => {
  const f = fn("staff_portal_set_pin");
  assert.match(f, /if my_role\(\) is null or not dept_ok\('com_m'\) then raise exception 'غير مصرح'/);
  assert.match(f, /length\(n\) < 4 or length\(n\) > 8/);
  assert.match(f, /pin_hash = crypt\(n, gen_salt\('bf'\)\), fails = 0, last_fail = null, act_code_hash = null, act_code_expires = null/);
  assert.match(f, /insert into audit/);
  assert.doesNotMatch(f, /'pin', |\|\| n\b|\|\| p_pin|, n\)|, p_pin\)/, "لا يُعاد الرقم ولا يُسجَّل");
  assert.match(MIG, /revoke all on function public\.staff_portal_set_pin\(uuid, text\) from public, anon;/);
  assert.match(UI, /sb\.rpc\("staff_portal_set_pin", \{ p_id:f\.dataset\.ppid, p_pin:p1 \}\)/);
  assert.match(UI, /\^\\d\{4,8\}\$/);
  assert.match(UI, /p1 !== p2/);
  assert.match(UI, />تغيير الرقم السري</);
});

test("الصندوق والتراجع", () => {
  assert.match(MIG, /'k', 'pin', 'id', r\.id, 'aid', r\.account_id/);
  assert.doesNotMatch(MIG.slice(MIG.indexOf("function public.staff_portal_inbox")), /'civil', [a-z]\.civil/);
  for (const d of ["drop function if exists public.staff_portal_set_pin(uuid, text)", "drop function if exists public.portal_pin_forgot(text, text)", "drop table if exists public.portal_pin_requests", "create or replace function public.staff_portal_inbox()"]) assert.ok(DOWN.includes(d), d);
  assert.doesNotMatch(DOWN, /'k', 'pin'/);
});
