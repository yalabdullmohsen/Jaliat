// v280: نظام التصميم الموحّد ونظام الحالات (عرض فقط، لا تغيير للقيم المخزنة)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const js = rd("src/modules/add280.js"), css = rd("src/modules/add280.css"), tk = rd("src/modules/tokens.css");
const P = new Function(js.slice(js.indexOf("/*ST-PURE*/"), js.indexOf("/*ST-PURE-END*/")) + "; return { ST280, stKind, stBadge };")();

test("الحالات التسع المعتمدة موجودة بأسمائها ولكل منها لون ورمز", () => {
  for (const [k, l] of Object.entries({ urgent:"عاجل", action:"يحتاج تدخل", soon:"قريب", done:"مكتمل", deferred:"مؤجل", historic:"تاريخي", pending:"معلّق", ended:"منتهٍ", review:"يحتاج مراجعة" })) {
    assert.equal(P.ST280[k], l); assert.match(css, new RegExp(`\\[data-st="${k}"\\]\\{--st:var\\(--color-[a-z]+\\);--st-soft:var\\(--color-[a-z]+-soft\\);--st-ic:url\\(`), k);
    assert.equal(P.stKind(l), k, "الاسم نفسه يُصنَّف بنوعه: " + l); }
});

test("القيم المخزنة القائمة تُربط بالحالة الصحيحة دون تغييرها", () => {
  const M = { "متأخرة":"urgent", "متأخر 4 أيام":"urgent", "حرج":"urgent", "بانتظار الموافقة":"action", "مبدئي":"action", "متبقي: إصدار تصريح":"action",
    "ينتهي قريبًا":"soon", "مجدول":"soon", "منجزة":"done", "معتمد":"done", "تمت الموافقة":"done", "صدر التصريح":"done", "سارٍ":"done",
    "مؤجل":"deferred", "تاريخية":"historic", "جديد":"pending", "جديدة":"pending", "قيد المراجعة":"pending", "بانتظار تأكيد الاستلام":"action",
    "منتهٍ":"ended", "ملغى":"ended", "مرفوض":"ended", "جارٍ":"live", "بيانات ناقصة":"review" };
  for (const [v, k] of Object.entries(M)) assert.equal(P.stKind(v), k, v);
  for (const v of ["", "درس ديني", "الهندية", "موظف جاليات", "نص طويل جدًا لا يمكن أن يكون حالة لأنه جملة كاملة تتجاوز الحد"]) assert.equal(P.stKind(v), "", v);
});

test("stBadge يهرّب النص ولا يكتب نوعًا مجهولًا", () => {
  assert.equal(P.stBadge("urgent"), '<span class="st280" data-st="urgent">عاجل</span>');
  assert.match(P.stBadge("", "<b>منجزة</b>"), /&lt;b&gt;/); assert.doesNotMatch(P.stBadge("zzz", "نص"), /data-st=/);
});

test("الطبقة بالرموز وحدها: لا ألوان خام ولا !important، والرموز الجديدة معرّفة في الأوضاع الثلاثة", () => {
  const c = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/url\([^)]*\)/g, "");
  assert.doesNotMatch(c, /#[0-9a-f]{3,8}\b|rgba?\(/i); assert.doesNotMatch(c, /!\s*important/);
  for (const t of ["--color-neutral", "--color-neutral-soft", "--color-review", "--color-review-soft"]) assert.equal(tk.split(t + ":").length - 1, 3, t);
  assert.doesNotMatch(js, /sb\.(from|rpc)\(|sbAll\(|rpcAll\(|fetch\(|<style/);
});
