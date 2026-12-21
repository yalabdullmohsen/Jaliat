// D-03: «بلا مرفقات» لا يُعلَن إلا بعد فتح صفحة الكتاب فعلًا؛ وغموض الصفحة أو الوصول يُحال ولا يُحسم تلقائيًا (قاعدة CLAUDE.md B17)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const R = p => fs.readFileSync(path.join(__dirname, "..", "..", p), "utf8");
const WQ = R("bridge/wq.js");
const fn = (src, head) => { const i = src.indexOf(head); assert.ok(i >= 0, "غير موجود: " + head); let d = 0, j = src.indexOf("{", i); for (let k = j; k < src.length; k++) { if (src[k] === "{") d++; else if (src[k] === "}" && !--d) return src.slice(i, k + 1); } throw new Error("غير متوازن"); };

test("attOne: none:true لا يصدر إلا بعد العثور على .letter-sheet وانعدام روابط المرفقات", () => {
  const f = fn(WQ, "async function attOne(");
  const idxNone = f.indexOf("none: true"), idxSheet = f.indexOf(".letter-sheet"), idxNoAccess = f.indexOf("no_access: true");
  assert.ok(idxSheet > 0 && idxNone > idxSheet, "none قبل فحص الصفحة");
  assert.equal((f.match(/none: true/g) || []).length, 1, "مسار واحد فقط لإعلان بلا مرفقات");
  assert.ok(idxNoAccess > idxSheet && idxNoAccess < idxNone, "صفحة لم تُفتح = no_access قبل أي none");
  assert.match(f, /if \(!L\.length\) return \{ ok: true, none: true \}/);
});

test("attOne: صفحة لم تُفتح بخطأ خادم تُبلَّغ http_5xx لا none، ومعرّف غير رقمي bad_id", () => {
  const f = fn(WQ, "async function attOne(");
  assert.match(f, /http >= 500 \? \{ ok: false, why: "http_" \+ http \} : \{ ok: false, no_access: true \}/);
  assert.match(f, /bad_id/);
  assert.match(f, /login: true/);   /* جلسة منتهية لا تُعدّ بلا مرفقات */
});

test("attOf (قراءة الكتب): كتاب يذكر مرفقًا بلا رابط يرسل عيّنة (att_probe) ولا يُعلَّم بلا مرفقات", () => {
  const f = fn(WQ, "async function attOf(");
  const probe = f.indexOf("att_probe"), empty = f.indexOf("att: []");
  assert.ok(probe > 0 && empty > probe, "العيّنة تسبق الإعلان الفارغ");
  assert.match(f, /مرفق\|المرفقات/);
});

test("الخادم لا يعلّم كتابًا بلا نص مرفق قبل فحصه: wq-att-text لا يكتب att_text إلا حيث att_text فارغ، ولا يحذف أصلًا", () => {
  const S = R("supabase/functions/wq-att-text/index.ts");
  assert.doesNotMatch(S, /\.delete\(\)/);
  assert.doesNotMatch(S, /\.upsert\(/);
  for (const m of S.matchAll(/\.from\("watheqa_docs"\)\s*\.update\(([^)]*)\)/g)) assert.match(m[1], /att_text/);
});

test("الجسر يقرأ الكتب بلا مرفقات (noatt) والمرفقات من الطابور بعد حكم الدمج فقط", () => {
  const SW = R("bridge/sw.js");
  assert.match(SW, /noatt: true/);
  assert.match(SW, /res\.no_access \? "no_access" : res\.none \? "no_attachments"/);
});
