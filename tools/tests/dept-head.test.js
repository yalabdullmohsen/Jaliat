// v291: منظومة صلاحيات رئيس القسم — منطق الوحدة add291 (الجزء الخالص) وضوابط الواجهة: معاينة قبل كل حفظ، رجوع آمن قبل B10، لا مقياس نقرات.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.join(__dirname, "../..");
const js = fs.readFileSync(path.join(ROOT, "src/modules/add291.js"), "utf8"), css = fs.readFileSync(path.join(ROOT, "src/modules/add291.css"), "utf8");
const pure = js.slice(js.indexOf("/*DH-PURE*/"), js.indexOf("/*DH-PURE-END*/"));
const base = fs.readFileSync(path.join(ROOT, "src/base/index.html"), "utf8"), find = base.slice(base.indexOf("const norm = s =>"), base.indexOf("const lectNames"));
const X = {}; vm.runInNewContext(find + pure + "\nObject.assign(out, { dhMissing, dhMsg, dhEff, dhChanges, dhTplChanges, dhFilter, dhUntilISO, dhStartISO, dhWhen, dhDayPlus, DH_ACT, DH_FILTERS });", { out: X, Intl, Date, Object, String, Set, Math, Array });
const fn = name => { const i = js.indexOf("function " + name + "("); assert.ok(i >= 0, name); const j = js.indexOf("\nasync function ", i + 10), k = js.indexOf("\nfunction ", i + 10), e = Math.min(...[j, k].filter(v => v > 0)); return js.slice(i, e); };

test("غياب الدالة (قبل B10) يُكتشف، والرفض المقصود ليس غيابًا", () => {
  assert.equal(X.dhMissing({ code: "PGRST202", message: "x" }), true);
  assert.equal(X.dhMissing({ status: 404 }), true);
  assert.equal(X.dhMissing({ message: "Could not find the function public.perm_admin_cap in the schema cache" }), true);
  assert.equal(X.dhMissing({ code: "42501", message: "لا تدير إلا قسمك" }), false);
  assert.equal(X.dhMissing(null), false);
});

test("رسالة الخادم العربية تُعرض عند الرفض المقصود فقط", () => {
  assert.equal(X.dhMsg({ code: "42501", message: "لا تغيّر صلاحياتك بنفسك" }, "عام"), "لا تغيّر صلاحياتك بنفسك");
  assert.equal(X.dhMsg({ code: "22023", message: "اكتب السبب (من 5 إلى 500 حرف)" }), "اكتب السبب (من 5 إلى 500 حرف)");
  assert.equal(X.dhMsg({ code: "42501", message: "permission denied for table x" }, "عام"), "عام", "لا نص إنجليزي ظاهر");
  assert.equal(X.dhMsg({ code: "500", message: "خطأ داخلي مفصّل" }, "عام"), "عام");
  assert.equal(X.dhMsg(null), "تعذّر تنفيذ الطلب الآن");
});

test("الصلاحيات السارية: دائم ومؤقت وتفويض لكل مفتاح", () => {
  const e = X.dhEff([{ perm: "a", src: "perm" }, { perm: "a", src: "temp", id: 7, until: "2026-12-20T20:59:00Z" }, { perm: "b", src: "deleg", id: 9, until: "2026-12-15T20:59:00Z", src_user: "u9" }]);
  assert.equal(e.a.perm, true); assert.equal(e.a.temp.id, 7); assert.equal(e.a.deleg, null);
  assert.equal(e.b.perm, false); assert.equal(e.b.deleg.user, "u9");
  assert.deepEqual(Object.keys(X.dhEff(null)), []);
});

test("التغييرات المعلّقة: ما يطابق الحالة الحالية لا يُرسل، والمؤقت لا يُحسب دائمًا", () => {
  const eff = X.dhEff([{ perm: "a", src: "perm" }, { perm: "t", src: "temp", id: 1, until: "x" }]);
  assert.deepEqual(JSON.parse(JSON.stringify(X.dhChanges(eff, { a: false, b: true, c: false, t: true }))),
    [{ perm: "a", op: "revoke" }, { perm: "b", op: "grant" }, { perm: "t", op: "grant" }]);
  assert.deepEqual(JSON.parse(JSON.stringify(X.dhChanges(eff, { a: true }))), []);
  assert.deepEqual(JSON.parse(JSON.stringify(X.dhChanges(eff, {}))), []);
});

test("المجموعة تتحول إلى تغييرات دائمة أو مؤقتة", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(X.dhTplChanges({ perms: ["a", "b"] }, ""))), [{ perm: "a", op: "grant" }, { perm: "b", op: "grant" }]);
  assert.deepEqual(JSON.parse(JSON.stringify(X.dhTplChanges({ perms: ["a"] }, "2026-12-20T23:59:00+03:00"))), [{ perm: "a", op: "temp", until: "2026-12-20T23:59:00+03:00" }]);
  assert.deepEqual(JSON.parse(JSON.stringify(X.dhTplChanges(null, ""))), []);
});

test("البحث والتصفية: همزات وتاء مربوطة، فعّال وموقوف ومؤقت وبلا صلاحيات", () => {
  const S = [{ name: "أحمد إبراهيم", username: "ahmad", title: "منسق", active: true, perms: [{ perm: "a", src: "perm" }] },
    { name: "فاطمة", username: "f", title: "", active: false, perms: [] }, { name: "خالد", username: "k", title: "", active: true, perms: [{ perm: "a", src: "temp" }] }];
  const names = (q, f) => X.dhFilter(S, q, f).map(s => s.username).join(",");
  assert.equal(names("احمد ابراهيم", "all"), "ahmad"); assert.equal(names("فاطمه", "all"), "f"); assert.equal(names("منسق", "all"), "ahmad");
  assert.equal(names("", "active"), "ahmad,k"); assert.equal(names("", "off"), "f"); assert.equal(names("", "temp"), "k"); assert.equal(names("", "none"), "f");
  assert.equal(names("لا أحد", "all"), ""); assert.equal(X.dhFilter(null, "", "all").length, 0);
});

test("التواريخ بتوقيت الكويت وبنظام 12 ساعة", () => {
  assert.equal(X.dhUntilISO("2026-12-20"), "2026-12-20T23:59:00+03:00"); assert.equal(X.dhStartISO("2026-12-20"), "2026-12-20T00:00:00+03:00");
  assert.equal(X.dhUntilISO("20/12/2026"), ""); assert.equal(X.dhUntilISO(""), "");
  assert.equal(X.dhWhen("2026-12-10T03:13:00Z"), "10/12/2026 6:13 ص");
  assert.equal(X.dhWhen("2026-12-10T15:05:00Z"), "10/12/2026 6:05 م");
  assert.equal(X.dhWhen("2026-12-10T21:30:00Z", true), "11/12/2026", "بعد منتصف الليل في الكويت");
  assert.equal(X.dhWhen(null), "—"); assert.equal(X.dhWhen("x"), "—");
  assert.equal(X.dhDayPlus(7, Date.parse("2026-12-10T22:00:00Z")), "2026-12-18", "اليوم يُحسب بتوقيت الكويت");
});

test("كل إجراء في سجل الخادم له اسم عربي", () => {
  for (const a of ["grant", "revoke", "temp_grant", "temp_revoke", "expire", "deleg_create", "deleg_cancel", "deleg_end", "task_move", "tpl_save", "tpl_archive", "tpl_apply", "head_assign", "head_end"])
    assert.match(X.DH_ACT[a] || "", /[؀-ۿ]/, a);
});

test("كل حفظ لصلاحية يمر بمعاينة الأثر من الخادم أولًا", () => {
  assert.match(fn("dhConfirm"), /dhRpc\("dept_perm_preview"/);
  assert.match(fn("dhConfirm"), /uiConfirm\(/); assert.match(fn("dhConfirm"), /p\.can_save/);
  for (const [f, rpc] of [["dhSave", "dept_perm_set"], ["dhTemp", "dept_perm_temp"], ["dhTplApply", "perm_template_apply"]]) {
    const b = fn(f), i = b.indexOf("dhConfirm("), j = b.indexOf(`dhRpc("${rpc}"`);
    assert.ok(i > 0 && j > i, `${f}: المعاينة قبل ${rpc}`);
    assert.match(b.slice(i, j), /reason === null\) return/, `${f}: الإلغاء يوقف الحفظ`);
  }
  assert.match(fn("dhPreviewHtml"), /سيستطيع بعد الحفظ/); assert.match(fn("dhPreviewHtml"), /مرفوض ولن يُحفظ/);
});

test("الرجوع الآمن قبل B10: لا مدخل ولا خطأ عند غياب الدالة", () => {
  assert.match(fn("dhRpc"), /if \(dhMissing\(error\)\) DH\.ok = false/);
  assert.match(fn("dhNav"), /if \(!dhOn\(\)\) \{[^}]*remove\(\)/);
  assert.match(js, /const dhOn = \(\) => DH\.ok === true && !!DH\.cap/);
  assert.match(js, /if \(dhOn\(\)\) A\.unshift\(/, "لوحة الأوامر للمخوّل فقط");
  assert.match(js, /S\.me\?\.role === "admin"\) \{ DH\.asked = true; dhCap\(\)/, "السؤال مرة واحدة وللمديرين فقط");
});

test("بوابات الجودة: uiConfirm لا confirm، logErr لا catch صامت، لا مقياس نقرات، لا ألوان مباشرة", () => {
  assert.doesNotMatch(js, /(^|[^.\w])(confirm|alert|prompt)\(/m);
  assert.doesNotMatch(js, /catch\s*\(\s*_?\s*\)\s*\{\s*\}/);
  assert.match(js, /logErr\("dh:/);
  const code = js.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(code.replace(/addEventListener\("click"/g, ""), /click|نقر|last_sign|staff_activity|session/i, "لا مقياس نشاط تقني");
  assert.match(js, /عدد المهام والمعاملات والالتزامات المسندة فقط/);
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ""), /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, "الألوان من tokens.css");
  assert.doesNotMatch(css, /!\s*important/);
  for (const m of css.matchAll(/@media \((?:max|min)-width:(\d+)px\)/g)) assert.ok(["1100", "760"].includes(m[1]), "نقطة كسر " + m[1]);
  assert.doesNotMatch(js, /<style/);
});

test("المفتاحان الماليان لا يُعرضان كمفاتيح قابلة للتشغيل، والمكوّنان العامّان معرّفان", () => {
  assert.match(fn("dhKeyRow"), /can && \(s\.active \|\| on\) \? "" : "disabled"/);
  assert.match(fn("dhKeyRow"), /k\.tier === "owner"/);
  assert.match(fn("dhKeyChecks"), /filter\(k => k\.can/, "المجموعات والتفويض من المفاتيح المسموحة فقط");
  assert.match(css, /\.ui-switch\[aria-checked="true"\]/); assert.match(css, /\.ui-tabs \[role="tab"\]\[aria-selected="true"\]/);
  assert.match(js, /role="switch" aria-checked=/);
});
