// الرقم السري السهل مرفوض للأرقام الجديدة، والمنطق واحد في الموظفين والبوابة والقاعدة.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const rd = f => fs.readFileSync(path.join(__dirname, "../..", f), "utf8"), A = rd("src/modules/add189.js"), P = rd("portal.html"), MIG = rd("docs/migrations/2026-12-17_v405_pin_followup.sql");
const mk = s => new Function("crypto", s + "\nreturn { pinWeak, pinGen: typeof pinGen === 'function' ? pinGen : null };")(require("node:crypto").webcrypto);
const S = mk(A.slice(A.indexOf("/*PINW>*/"), A.indexOf("/*<PINW*/"))), B = mk(P.slice(P.indexOf("function pinWeak"), P.indexOf("const pinBox=")));
test("السهل مرفوض والعادي مقبول في الواجهتين", () => { for (const w of ["123456", "111111", "654321", "7890", "121212", "123123", "1234", "0000", "112233", "12"]) assert.ok(S.pinWeak(w) && B.pinWeak(w), w); for (const g of ["483920", "927164", "90871", "4829"]) assert.ok(!S.pinWeak(g) && !B.pinWeak(g), g); });
test("التوليد: 6 أرقام وغير سهل", () => { const s = new Set(); for (let i = 0; i < 3000; i++) { const n = S.pinGen(); assert.match(n, /^\d{6}$/); assert.ok(!S.pinWeak(n)); s.add(n); } assert.ok(s.size > 2900); });
test("القاعدة: القائمة نفسها، والدخول لا يُفحص، والإرسال لا يُعلَّم إلا بيد الموظف", () => { for (const n of A.match(/return \[("[\d", ]+)\]/)[1].match(/\d+/g)) assert.ok(MIG.includes(`'${n}'`), n); assert.doesNotMatch(MIG, /jlp_portal_signin/); assert.match(MIG, /sent_at = now\(\), sent_by = auth\.uid\(\) where id = p_id/);
  assert.match(MIG, /revoke all on function public\.staff_portal_followup\(\) from public, anon/); assert.match(MIG, /revoke all on function public\.staff_portal_told\(text, uuid\) from public, anon/); });
