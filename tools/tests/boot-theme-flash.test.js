// STAB: قفل منع وميض الإقلاع. يجب أن يضبط سكربت مزامن في <head> قبل app.js المؤجَّل الثيمَ من jal9:theme
// قبل أول رسم، وإلا عاد وميض «الشاشة البيضاء تظهر ثم تذهب» للمستخدم الذي يخالف ثيمُه المحفوظ إعدادَ الجهاز.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..", "..");

for (const file of ["src/base/index.html", "index.html"]) {
  test(`سكربت ضبط الثيم قبل الرسم موجود ومتزامن قبل app.js في ${file}`, () => {
    const html = fs.readFileSync(path.join(ROOT, file), "utf8");
    const head = html.slice(0, html.indexOf("</head>"));
    // سكربت مزامن (لا defer/async/src) يقرأ jal9:theme ويضبط data-theme
    const m = head.match(/<script(?![^>]*\b(?:src|defer|async)\b)[^>]*>([\s\S]*?)<\/script>/g) || [];
    const themeScript = m.find(s => /jal9:theme/.test(s) && /data-theme|dataset\.theme/.test(s));
    assert.ok(themeScript, "لا يوجد سكربت مزامن يضبط الثيم من jal9:theme قبل الرسم في <head>");
    // يجب أن يسبق أول تحميل لـ app.js (حتى لا يسبق الرسمُ ضبطَ الثيم)
    const appIdx = html.search(/app\.js/);
    const scriptIdx = html.indexOf(themeScript);
    if (appIdx >= 0) assert.ok(scriptIdx < appIdx, "سكربت الثيم يجب أن يسبق app.js");
  });
}
