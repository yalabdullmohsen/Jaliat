// خانة التحقق في الرقم المدني: الرقم المكتوب خطأ يُكشف قبل طلب حساب جديد، والصحيح لا يُمنع. أرقام محسوبة لا حقيقية
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "../..", f), "utf8"), P = R("portal.html"), src = /const civBad=[^;]+;/.exec(P)[0], civBad = new Function(src.replace(/,CIV_M=[^;]+/, "") + "return civBad")();
test("الرقم الصحيح يمر، وخطأ خانة واحدة أو تبديل خانتين يُكشف", () => { const W = [2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]; let seen = 0;
  for (let k = 0; k < 60; k++) { const b = String(20000000000 + k * 137), d = 11 - W.reduce((s, w, i) => s + w * b[i], 0) % 11; if (d > 9) continue; seen++; const c = b + d; assert.equal(civBad(c), false);
    for (let i = 0; i < 12; i++) assert.equal(civBad(c.slice(0, i) + (+c[i] + 1) % 10 + c.slice(i + 1)), true); }
  assert.ok(seen > 30); });
test("نماذج البوابة تستعمله، ورسالته مترجمة لكل اللغات", () => { assert.equal((P.match(/civBad\(c\)/g) || []).length, 4); const m = /CIV_M="([^"]+)"/.exec(P)[1];
  for (const f of fs.readdirSync(path.join(__dirname, "../../portal-i18n"))) assert.ok(JSON.parse(R("portal-i18n/" + f))[m], f); });
