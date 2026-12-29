// مستوى «نص فقط» في tools/affected.js (موافقة يوسف 28/12/2026): يخفف النص وحده، ولا يمر منه منطق ولا مال ولا تصريح
const { test } = require("node:test"), assert = require("node:assert/strict"), { classify, textOnly } = require("../affected.js");
const D = (f, a, b) => `diff --git a/${f} b/${f}\nindex 1..2 100644\n--- a/${f}\n+++ b/${f}\n@@ -1 +1 @@\n-${a}\n+${b}\n`, one = (a, b, f = "portal.html") => textOnly([f], D(f, a, b));
test("جملة مكان جملة، وسطران مكان سطر، ورقم الإصدار والبصمة", () => {
  assert.equal(one(`x('<span>• اختر جمع كل شهر تحتاج فيه.<br>• أرفق السيرة الذاتية للبديل.</span>')`, `x('<span>لا يُقبل بديل غير معتمد من الوزارة.</span>')`), true);
  assert.equal(one(`f("a.json?v=98");say("اكتب اسم الخطيب أولًا")`, `f("a.json?v=99");say("اكتب اسم الخطيب كاملًا")`), true);
  assert.equal(classify(["portal.html"], D("portal.html", `say("اكتب اسم الخطيب أولًا")`, `say("اكتب اسم الخطيب كاملًا")`)).lv, 0);
});
test("المنطق لا يمر: قيمة قصيرة، وشرط، ومعامل، وسطر جديد", () => {
  assert.equal(one(`if(q.status==="مرفوض")a()`, `if(q.status==="معتمد")a()`), false);
  assert.equal(one(`if(a)say("اكتب اسم الخطيب أولًا")`, `if(b)say("اكتب اسم الخطيب كاملًا")`), false);
  assert.equal(one(`say("اكتب اسم الخطيب أولًا")`, `say("اكتب اسم الخطيب كاملًا");go()`), false);
  assert.equal(one(`a?v=1`, `a?v=2`), false, "بلا نص متغيّر");
});
test("المال والتصاريح والصلاحيات وملفات الأساس تبقى على مستواها", () => {
  assert.equal(one(`say("تُصرف مكافأة الخطيب بعد المراجعة")`, `say("تُصرف مكافأة الخطيب قبل المراجعة")`), false);
  assert.equal(one(`say("ينتهي هذا العمل بعد شهر")`, `say("ينتهي هذا التصريح بعد شهر")`), false);
  for (const f of ["src/base/index.html", "docs/migrations/x.sql", "supabase/functions/a/index.ts", "tools/ship.sh"]) assert.equal(one(`"اكتب اسم الخطيب أولًا"`, `"اكتب اسم الخطيب كاملًا"`, f), false, f);
  assert.equal(textOnly(["portal-i18n/en.json"], D("portal-i18n/en.json", `"اكتب اسم الخطيب": "Name"`, `"اكتب اسم الخطيب": "Full name"`)), true);
  assert.equal(textOnly(["portal.html", "docs/migrations/x.sql"], D("portal.html", `"اكتب اسم الخطيب أولًا"`, `"اكتب اسم الخطيب كاملًا"`)), false, "مع ترحيل");
});
test("ثغرات المراجعة المستقلة 28/12: نقل سطر، وقيمة مقارنة طويلة، وتعبير نمطي، ومفتاح، ورقم، ووسم في الترجمة", () => {
  const H = (f, ...h) => `diff --git a/${f} b/${f}\n--- a/${f}\n+++ b/${f}\n` + h.map(([a, b]) => `@@ -1 +1 @@\n${a ? "-" + a + "\n" : ""}${b ? "+" + b + "\n" : ""}`).join("");
  const G = "if (!canPermit()) return;"; assert.equal(textOnly(["portal.html"], H("portal.html", [G, ""], [`say("اكتب اسم الخطيب أولًا")`, `say("اكتب اسم الخطيب كاملًا")`], ["", G])), false);
  for (const [a, b] of [[`if (x.next === "متابعة الرد على الكتاب") a()`, `if (x.next === "متابعة الرد على الطلب") a()`], [`/متابعة الرد على الكتاب/.test(x)`, `/متابعة الرد على الطلب/.test(x)`], [`{ "متابعة الرد على الكتاب":1 }`, `{ "متابعة الرد على الطلب":1 }`], [`L.includes("متابعة الرد على الكتاب")`, `L.includes("متابعة الرد على الطلب")`],
    [`rpc("x", { p:"متابعة الرد على الكتاب" })`, `rpc("x", { p:"متابعة الرد على الطلب" })`], [`say("المهلة هي 50 ساعة عمل")`, `say("المهلة هي 5 ساعة عمل")`], [`m===_t("متابعة الرد على الكتاب")`, `m===_t("متابعة الرد على الطلب")`], [`h.includes("<b>متابعة الرد على الكتاب</b>")`, `h.includes("<b>متابعة الرد على الطلب</b>")`], [`<option>متابعة الرد على الكتاب</option>`, `<option>متابعة الرد على الطلب</option>`], [`say("المهلة هي ٥٠ ساعة عمل")`, `say("المهلة هي ٥ ساعة عمل")`], [`a>"متابعة الرد على الكتاب"`, `a>"متابعة الرد على الطلب"`]]) assert.equal(one(a, b), false, a);
  const J = (a, b) => textOnly(["portal-i18n/en.json"], D("portal-i18n/en.json", a, b)); assert.equal(J(`"وصل {0} طلب": "{0} requests",`, `"وصل {0} طلب": "500 requests",`), false); assert.equal(J(`"وصل طلبك": "Got it",`, `"وصل طلبك": "<img onerror=x>",`), false); assert.equal(J(`"مكافأة الخطبة": "Reward",`, `"مكافأة الخطبة": "Paid",`), false);
});
