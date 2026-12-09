// v251: الرئيسية المركّزة بلا تكرار + طبقة المكوّنات الموحدة (رأس الصفحة، المؤشر، القائمة، الأدراج) + رموز البوابة
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const js = rd("src/modules/add251.js"), css = rd("src/modules/add251.css"), portal = rd("portal.html"), tok = rd("src/modules/tokens.css");

test("أغلفة فقط، بلا شبكة ولا <style> حرفي ولا حذف عناصر الواجهة", () => {
  for (const f of ["wsActions", "wsDates", "wsDept", "afterRender"]) assert.match(js, new RegExp(`const _${f}251 = ${f};\\s*\\n${f} = function`), f);
  assert.match(js, /homeMore = function\(\)\{ try \{ home251\(\); \}/, "استدعاءات add243 تذهب للترتيب الجديد");
  assert.doesNotMatch(js, /<style/i);
  assert.doesNotMatch(js, /sb\.(from|rpc)\(|sbAll\(|rpcAll\(|fetch\(/);
  assert.doesNotMatch(js, /\.remove\(\)/, "المكرر يُخفى ويُحفظ ولا يُحذف");
  assert.match(js, /hm-store/); assert.match(js, /store\.hidden = true/);
});

test("الأولويات: الفريد يُدمج في «تحتاج تدخلي» والمكرر لا يُعاد، والقائمة كاملة متاحة", () => {
  const re = new RegExp(js.match(/const H251_DUP = \/(.+)\/;/)[1]);
  const P = [
    { w:100, k:"bad", t:"2 تعارض في الأنشطة الجارية", act:{ open:"act:1" } },
    { w:95, k:"bad", t:"مهمتان عليك موعدها اليوم أو متأخرة", act:{ go:"tasks" } },
    { w:90, k:"gold", t:"مهمة جديدة لم تفتحها", act:{ go:"tasks" } },
    { w:85, k:"gold", t:"طلب منسق بلا تأكيد استلام للمنسق", act:{ go:"inbox" } },
    { w:86, k:"gold", t:"1 موافقة وصلت وتحتاج تصريح", act:{ go:"permits" } },
    { w:10, k:"ok", t:"اليوم: نشاطان", act:{ go:"weekly" } },
    { w:88, k:"t1", t:"3 محادثة واتساب بانتظار الرد", act:{ go:"whatsapp" } },
    { w:84, k:"gold", t:"تسجيل خطبة الجمعة مفتوح الآن حتى 1:00 م", act:{ go:"sermrec" } },
    { w:97, k:"gold", t:"طلبان إنشاء حساب بانتظار موافقتك", act:{ go:"users" } }];
  const keep = P.filter(p => p.act && p.k !== "ok" && !re.test(p.t)).map(p => p.act.go);
  assert.deepEqual(keep, ["whatsapp", "sermrec", "users"]);
  assert.match(js, /open:"prio251:" \+ i/); assert.match(js, /data-ws251prio/); assert.match(js, /prioPanel\(\)/);
  assert.match(js, /b\.dataset\.go = a\.go; if \(a\.f\) b\.dataset\.f = JSON\.stringify\(a\.f\)/, "الإجراء نفسه بسمات «أولويات اليوم»");
});

test("مواعيد الرادار تُدمج بالمفتاح الموحد، وعمود مواعيد الإحاطة المكرر يُخفى", () => {
  assert.match(js, /akKey\(r, "radar", c\)/); assert.match(js, /WSK\.seen\.has\(k\)/); assert.match(js, /akMuted\(k\)/);
  assert.match(js, /\/\^مواعيد قريبة\/[\s\S]{0,80}c\.hidden = true/);
  assert.match(js, /\[today, brief, !brief \? ai : null, nf, week, sc, dept\]/, "الترتيب: اليوم ← الإحاطة ← المواعيد ← الاختصارات ← حالة القسم");
});

test("الرادار: لا مؤشرات تكرر أعداد التبويبات، ورؤوس الصفحات الكبيرة لها وصف", () => {
  assert.match(js, /\(مفتوحة\|مؤجلة\)/);
  for (const v of ["txc", "radar", "oblig", "p360", "report", "stats"]) assert.match(js, new RegExp(`\\b${v}:"[^"]{20,}"`), v);
});

test("CSS: رموز فقط، بلا !important ولا ألوان مباشرة، والأدراج بملء الشاشة على الجوال", () => {
  const c = css.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(c, /!\s*important/); assert.doesNotMatch(c, /#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  assert.match(c, /@media \(max-width:700px\)\{[\s\S]*:root #drawer\{width:100%;max-width:100%;inset:0;border-radius:0;height:100dvh\}/);
  assert.match(c, /\.drawer-f>\.btn-primary,\.drawer-f>\.btn-done,\.drawer-f>\.btn-ok\{order:-1\}/);
  assert.match(c, /\.drawer-f>\[data-close\]\{order:8;margin-inline-start:auto\}/);
  for (const v of (c.match(/var\(--[a-z0-9-]+/g) || []).map(x => x.slice(4))) if (/^--(color|space|radius|fs|shadow|pal)-/.test(v)) assert.ok(tok.includes(v + ":"), "رمز غير معرف " + v);
});

test("البوابة: رموزها مطابقة لرموز النظام الداخلي (فاتح وداكن)", () => {
  const root = portal.match(/:root\{(--g:[^}]*)\}/)[1], dark = portal.match(/\[data-theme="dark"\]\{(--bg:[^}]*)\}/)[1];
  const v = (s, k) => (s.match(new RegExp(`--${k}:([^;]+)`)) || [])[1];
  const t = k => (tok.match(new RegExp(`--${k}:\\s*(#[0-9A-Fa-f]{6})`)) || [])[1];
  assert.equal(v(root, "g"), t("color-primary")); assert.equal(v(root, "gs"), t("color-primary-soft")); assert.equal(v(root, "ink"), t("color-text"));
  assert.equal(v(root, "bg"), t("color-bg")); assert.equal(v(root, "line"), t("color-border")); assert.equal(v(root, "bad"), t("color-danger"));
  assert.equal(v(dark, "bg"), "#0C1411"); assert.equal(v(dark, "card"), "#131E19"); assert.equal(v(dark, "line"), "#24352C");
});
