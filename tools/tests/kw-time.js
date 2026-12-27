// نص دوال التاريخ بتوقيت الكويت كما هي في الأساس، لاختبار الوحدات المعزولة بها لا بنسخة عنها
const fs = require("node:fs"), path = require("node:path"), B = fs.readFileSync(path.join(__dirname, "../../src/base/index.html"), "utf8");
module.exports = 'const pad = n => String(n).padStart(2, "0");' + B.slice(B.indexOf("const isoOf = d"), B.indexOf("let TODAY = isoOf"));
