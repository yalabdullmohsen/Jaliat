// v257: توافق الواجهة مع حزمة الترحيلات الأمنية النهائية (قبل تطبيقها وبعده)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const M = rd("src/modules/add257.js");
const pure = M.slice(M.indexOf("/*PKG-PURE*/"), M.indexOf("/*/PKG-PURE*/"));
const SR_COLS = (M.match(/const SR_COLS = "([^"]+)"/) || [])[1];
const P = new Function("SR_COLS", pure + "; return { pkgStripAmt, pkgSelCols, pkgDeptErr };")(SR_COLS);

test("بعد 09b: لا amount في حمولات الكتابة، وقبله تبقى كما هي", () => {
  const rows = [{ fri:"2026-12-04", kh_id:"k1", who:"pri", amount:20 }, { fri:"2026-12-11", kh_id:"k2", who:"none", amount:0 }];
  assert.deepEqual(P.pkgStripAmt(rows, true), [{ fri:"2026-12-04", kh_id:"k1", who:"pri" }, { fri:"2026-12-11", kh_id:"k2", who:"none" }]);
  assert.deepEqual(P.pkgStripAmt(rows, false), rows, "قبل الحزمة: المبلغ يُرسل لأن الخادم لا يضعه");
  assert.deepEqual(P.pkgStripAmt({ a:1, amount:3 }, true), { a:1 });
});

test("بعد 09b: القراءة بأعمدة صريحة بلا amount", () => {
  assert.equal(P.pkgSelCols("*", true), SR_COLS);
  assert.equal(P.pkgSelCols(undefined, true), SR_COLS);
  assert.equal(P.pkgSelCols("id,amount,fri", true), "id,fri");
  assert.equal(P.pkgSelCols("*", false), "*");
  assert.ok(!SR_COLS.split(",").includes("amount"));
});

test("رفض «حدّد القسم» يفتح اختيار القسم", () => {
  assert.ok(P.pkgDeptErr({ message:"حدّد القسم أولًا" }));
  assert.ok(!P.pkgDeptErr({ message:"غير مصرح" }));
});

test("المسارات الجديدة ترجع للقديمة عند غياب الدالة (PGRST202)", () => {
  for (const fn of ["reward_can_amount", "sermon_amounts", "dept_backup_get"]) assert.match(M, new RegExp(`"${fn}"`), fn);
  assert.match(M, /pkgMissing\(r\.error\)\) return dpBkXlsxLegacy\(id\)/);
  assert.match(M, /if \(!PKG\.p09b\) return srRateSaveBase\(\)/);
  assert.match(M, /sermon_rate_apply/);
});

test("المبالغ بصلاحية مستقلة في كل الواجهة", () => {
  assert.match(rd("src/modules/add232.js"), /const p3Money = \(\) => typeof canAmount === "function" \? canAmount\(\)/);
  assert.match(rd("src/modules/add215.js"), /typeof canAmount === "function" \? canAmount\(\)/);
  for (const f of ["add9.js", "add55.js"]) assert.match(rd("src/modules", f), /SR\.amtHidden \? "محجوبة"/, f);
});

test("توزيع الموظفين على الأقسام لمدير الإدارة العامة فقط وبلا «كل الإدارة»", () => {
  assert.match(M, /const canAssignDepts = \(\) => !!S\.admin && S\.me\?\.dept === "all"/);
  const fnBody = M.slice(M.indexOf("dpPeople = function"), M.indexOf("/* لا قسم افتراضي"));
  assert.match(fnBody, /if \(!canAssignDepts\(\)\) return ""/);
  assert.doesNotMatch(fnBody, /\["all",/, "لا خيار «كل الإدارة»");
  assert.match(rd("src/modules/add23.js"), /S\.me\?\.dept !== "all" \? "" : fld\("ar-dept2"/);
  assert.doesNotMatch(rd("src/modules/add23.js"), /<option value="all">كل الإدارة/);
});

test("مدير الإدارة العامة بلا قسم عرض: تنبيه واختيار إلزامي", () => {
  assert.match(M, /function needsDeptChoice\(\)\{ return !!S\.me && S\.me\.dept === "all" && !JL_SECS\.includes\(S\.me\.view_dept\)/);
  assert.match(M, /async function jlSwitch\(code\)\{\s*if \(!needsDeptChoice\(\)\) return jlSwitchBase\(code\)/);
  assert.match(M, /writeFail = function\(err\)\{ if \(pkgDeptErr\(err\)\)/);
});

test("لا تصدير لكشف المكافآت بمبالغ محجوبة", () => {
  assert.match(rd("src/modules/add253.js"), /function srXls\(\)\{ if \(SR\.amtHidden\) return toast/); /* دُمج غلاف add257 في add253 (D-02) */
});
