// JL-PIN: «تغيير الرمز السري» للموظف و«نسيت الرمز السري؟» في البوابة. بيانات وهمية فقط.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");
const SRC = rd("src/modules/add188.js");
const PIN = new Function("module", SRC.slice(SRC.indexOf("/*PIN>*/"), SRC.indexOf("/*<PIN*/")) + "\nreturn PIN;")({});
const MIG = rd("docs/migrations/2026-12-01_portal_pin_reset.sql");
const DOWN = rd("docs/migrations/2026-12-01_portal_pin_reset.down.sql");
const UI = rd("src/modules/add189.js");
const PORTAL = rd("portal.html");
const fn = n => MIG.slice(MIG.indexOf("function public." + n), MIG.indexOf("$f$;", MIG.indexOf("function public." + n)));

test("الصندوق: طلب «نسيت الرمز السري» يفتح نافذة تغيير الرقم للحساب نفسه", () => {
  const x = { k:"pin", id:"r1", aid:"a1", at:"2026-11-30T08:00:00Z", comm:"جالية تجريبية", who:"اسم تجريبي", pk:"p1", sum:{ role:"شيخ", ready:true } };
  assert.equal(PIN.KIND.pin, "نسيت الرمز السري");
  assert.deepEqual(PIN.link(x), { pinset:"a1" });
  assert.match(PIN.what(x), /خطيب أو محاضر/);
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
  assert.match(UI, /sb\.rpc\("staff_portal_set_pin", \{ p_id:id, p_pin:n \}\)/);
  assert.match(UI, /\^\\d\{4,8\}\$/);
  assert.match(UI, /p1 !== p2/);
  assert.match(fs.readFileSync("src/modules/add466.js", "utf8"), /data-papin=.*>رمز سري جديد</);
});

test("البوابة: رد محايد واحد، وحد للمحاولات، ورابط في شاشة الدخول", () => {
  const f = fn("portal_pin_forgot");
  const neutral = (f.match(/'msg', '([^']+)'\);\nbegin/) || [])[1];
  assert.ok(neutral, "رسالة محايدة");
  assert.equal((f.match(/return neutral;/g) || []).length, 3, "الحالات الثلاث (غير موجود، مكرر، جديد) بالرد نفسه");
  assert.match(f, /civil = c and not ok and at > now\(\) - interval '15 minutes'\) >= 5/);
  assert.match(f, /insert into portal_login_log\(ok, civil\) values \(false, c\)/);
  assert.ok(PORTAL.includes(`const FP_MSG="${neutral}"`), "النص المعروض مطابق لرد الخادم");
  assert.match(PORTAL, /data-mode="fp"[^>]*>نسيت الرمز السري؟</);
  assert.match(PORTAL, /rpc\("portal_pin_forgot",\{p_civil:c,p_phone:v\("fp-p"\)\}\)/);
  for (const l of fs.readdirSync(require.resolve("../../portal-i18n/en.json").replace(/en\.json$/, ""))) {
    const d = JSON.parse(rd("portal-i18n/" + l));
    for (const k of [neutral, "نسيت الرمز السري؟", "تم استلام طلبك"]) assert.ok(d[k], `${l}: ${k}`);
  }
});

test("الصندوق والتراجع", () => {
  assert.match(MIG, /'k', 'pin', 'id', r\.id, 'aid', r\.account_id/);
  assert.doesNotMatch(MIG.slice(MIG.indexOf("function public.staff_portal_inbox")), /'civil', [a-z]\.civil/);
  for (const d of ["drop function if exists public.staff_portal_set_pin(uuid, text)", "drop function if exists public.portal_pin_forgot(text, text)", "drop table if exists public.portal_pin_requests", "create or replace function public.staff_portal_inbox()"]) assert.ok(DOWN.includes(d), d);
  assert.doesNotMatch(DOWN, /'k', 'pin'/);
});
