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

test("الكشف بطاقات: add198 آخر غلاف لـvMosques وlistForm، ومضمّن في البناء والنسخة المنشورة", () => {
  const b = rd("src/build.py");
  assert.match(b, /"add197\.js", "add198\.js"[,)]/);
  assert.match(b, /"add198\.css"/);
  const js = rd("src/modules/add198.js");
  assert.match(js, /const _vMosques198 = vMosques;/);
  assert.match(js, /vMosques = function\(\)\{ return mosCards198\(_vMosques198\(\)\); \};/);
  for (const col of ["م", "المسجد", "المنطقة", "المحافظة", "الأنشطة", "المنسق", "مكافآت الخطب"]) assert.ok(js.includes(`"${col}"`), "البطاقة تقرأ عمود " + col);
  const app = (rd("app.js") + rd("app-more.js"));
  assert.ok(app.includes("mosCards198") && app.includes("mq-card") && app.includes("بيانات المسجد"));
});
