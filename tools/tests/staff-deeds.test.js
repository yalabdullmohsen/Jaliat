// v778: سجل إنجاز الموظفين: كل نوع يعيده الخادم له اسم في الشاشة، والموظف لا يرى غيره، ولا مبلغ ولا آيبان في العناوين
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path");
const rd = f => fs.readFileSync(path.join(__dirname, "../..", f), "utf8"), Q = rd("docs/migrations/2026-12-28_v778a_staff_deeds.sql"), J = rd("src/modules/add59.js");
test("كل نوع إجراء في الخادم معرّف في الشاشة", () => {
  const body = Q.slice(Q.indexOf("ev(u, at, kind"), Q.indexOf("k as materialized")), K = new Set([...body.matchAll(/(?:_at|\.at|then|else|end),? '([a-z_]+)'/g)].map(m => m[1]).filter(k => !["ref_", "rewards"].includes(k)));
  assert.ok(K.size > 20, "لم تُقرأ الأنواع: " + K.size);
  for (const k of K) if (k !== "other") assert.match(J, new RegExp(`[{ ,\\n]${k}:\\["`), k);
});
test("الموظف يرى سجله وحده، ولا يصل إليه من لم يدخل", () => {
  assert.match(Q, /p\.id = me or adm and \(public\.dept_ok/); assert.match(Q, /revoke all on function public\.staff_deeds\(date, date\) from public, anon/);
});
test("لا مبلغ ولا آيبان ولا نص تعليق في العناوين", () => { assert.doesNotMatch(Q, /\.iban\b|\.amount|r\.total|iban_last4|c\.body|q\.body|q\.answer\b/); });
test("التوثيق لا يوقف عمل الموظف", () => { assert.match(Q, /exception when others then null;/); });
test("القرار الواحد من سجلين يُحسب مرة", () => { const C = rd("docs/migrations/2026-12-28_v778c_deeds_once.sql"); assert.match(C, /select distinct on \(u, kind, ref, at\)/); assert.match(C, /b\.id < l\.id\) then 'req_new'/); });
test("الكتاب الملغى لا يُحسب إنجازًا", () => { assert.match(rd("docs/migrations/2026-12-28_v780a_deeds_no_cancelled.sql"), /o\.status is distinct from ''cancelled''/); });
