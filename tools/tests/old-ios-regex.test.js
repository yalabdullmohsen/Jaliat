// v342: بدائل lookbehind (يكسر iOS أقدم من 16.4) تطابق السلوك القديم حرفيًا على نصوص عشوائية
const test = require("node:test"), assert = require("node:assert");
const sub = (re, s) => s.replace(re, (m, p) => (typeof p === "string" ? p : "") + "#");
const pairs = [
  [/(?<!\d)[1-3]\d{11}(?!\d)/g, /(^|\D)[1-3]\d{11}(?!\d)/g],
  [/(?<![\d+])(?:\+?965|00965)?[2569]\d{7}(?!\d)/g, /(^|[^\d+])(?:\+?965|00965)?[2569]\d{7}(?!\d)/g],
  [/(?<![\d])(?:\d{4}[ -]){3}\d{4}(?![\d])/g, /(^|\D)(?:\d{4}[ -]){3}\d{4}(?!\d)/g],
  [/(?<![\d-])[124569]\d{7}(?![\d-])|(?<![\d-])[124569]\d{3}\s\d{4}(?![\d-])/g, /(^|[^\d-])(?:[124569]\d{7}|[124569]\d{3}\s\d{4})(?![\d-])/g],
  [/(?<![\d])\d{1,6}\.\d{3}(?![\d])/g, /(^|\D)\d{1,6}\.\d{3}(?!\d)/g]];
const rnd = (al, n) => Array.from({ length: n }, () => al[Math.floor(Math.random() * al.length)]).join("");
test("بدائل lookbehind تطابق الأصل", () => {
  for (const [a, b] of pairs) for (let i = 0; i < 3000; i++) {
    const s = rnd("0123456789 +-.x", 4 + Math.floor(Math.random() * 40));
    assert.equal(sub(b, s), s.replace(a, "#"), `${a} على «${s}»`); } });
test("«غير متاح» ليست موافقة، و«متاح» موافقة", () => {
  const A = /(?:التاريخ|القاعه)[^.،]{0,40}?(?<!غير) متاح/, B = /(?:التاريخ|القاعه)(?:[^.،]{0,2}|[^.،]{0,37}(?:[^.،ر]|[^.،ي]ر|[^.،غ]ير)) متاح/;
  for (const s of ["القاعه غير متاح", "القاعه متاح", "التاريخ المطلوب متاح", "التاريخ المطلوب غير متاح", "القاعهر متاح", "التاريخ غيير متاح", "القاعه في الموعد غير متاح."])
    assert.equal(B.test(s), A.test(s), s);
  for (let i = 0; i < 3000; i++) { const s = "القاعه" + rnd("غير ،.ا", Math.floor(Math.random() * 12)) + " متاح"; assert.equal(B.test(s), A.test(s), s); } });
test("لا lookbehind في الملفات المنشورة", () => {
  const fs = require("fs"); for (const f of ["app.js", "app-more.js", ...fs.readdirSync(".").filter(x => /^portal-.*\.js$/.test(x))])
    assert.doesNotMatch(fs.readFileSync(f, "utf8"), /\(\?<[=!]/, f); });
