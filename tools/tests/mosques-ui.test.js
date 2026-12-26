// JL-MOSQUES-UI: نافذة المسجد تُمرَّر (صفوف .drawer-b بطول محتواها لا مضغوطة)، وكشف المساجد بطاقات مبنية من جدول الأغلفة السابقة
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");

test("انحدار التمرير: جسم النافذة شبكة صفوفها max-content وحدّها الأدنى صفر، لكل النوافذ لا لنافذة واحدة", () => {
  const css = rd("src/modules/add198.css");
  const rule = (css.match(/^\.drawer-b\{([^}]*)\}/m) || [])[1] || "";
  assert.match(rule, /grid-auto-rows:max-content/, "بدونها تنضغط لوحات overflow:hidden إلى 11px ولا يبقى ما يُمرَّر");
  assert.match(rule, /min-height:0/);
  assert.match(rule, /grid-template-columns:minmax\(0,1fr\)/);
  const html = rd("index.html");
  assert.match(html, /\.drawer-b\{grid-template-columns:minmax\(0,1fr\);grid-auto-rows:max-content;min-height:0/, "القاعدة في الصفحة المنشورة");
  assert.match(rd("src/base/index.html"), /\.drawer\{position:fixed;top:0;bottom:0;/, "النافذة بين أعلى الشاشة وأسفلها (لا 100vh) فيبقى زر الحفظ ظاهرًا في Safari");
});

test("الكشف بطاقات: صفحة المساجد قالب واحد في add198، ومضمّن في البناء والنسخة المنشورة", () => {
  const b = rd("src/build.py");
  assert.match(b, /JS_ORDER[\s\S]*\badd197 add198\b/);
  assert.match(b, /CSS_ORDER = """[^"]*\badd198\b/);
  const js = rd("src/modules/add198.js");
  assert.match(js, /function vMosques\(\)\{/); assert.doesNotMatch(js, /S\.mosques = /, "لا تُستبدل القائمة أثناء الرسم: كان تحذير «غير مربوطة» يكذب في تبويب الدروس");
  for (const c of ["mq-no", "mq-name", "mq-loc", "mq-acts", "mq-coord", "mq-rew"]) assert.ok(js.includes(c), "البطاقة تعرض " + c);
  const app = (rd("app.js") + rd("app-more.js"));
  assert.ok(app.includes("mq-card") && app.includes("بيانات المسجد"));
});
