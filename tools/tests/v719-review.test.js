// v719: ما كشفته المراجعة الاستباقية (26/12/2026) لا يعود
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const rd = f => fs.readFileSync(path.join(__dirname, "../..", f), "utf8"), m = n => rd("src/modules/" + n);
test("المساعد: رقم التصريح JL لا يُقرأ رقم كتاب", () => {
  const s = m("add454.js"), P = s.slice(s.indexOf("/*IAF-PURE*/"), s.indexOf("/*IAF-PURE-END*/")), { iafNo } = new Function(P + "; return { iafNo };")();
  assert.deepEqual(iafNo("وين وصل jl-2612-045"), { t:"pno", v:"JL-2612-045" }); assert.deepEqual(iafNo("وين وصلت 2611-7001"), { t:"no", v:"2611-7001" }); });
test("المساعد: سؤال يسمّي جالية أخرى لا يُجاب عن المعاملة المفتوحة", () => {
  const src = m("add454.js").match(/const iafOther = [^\n]+/)[0], f = new Function("iaNorm", src + "; return iafOther;")(x => String(x));
  assert.equal(f("وين وصلت معاملة الفلبينية", { comm:"الهندية" }, ["الهندية", "الفلبينية"]), "الفلبينية"); assert.equal(f("وين وصلت معاملة الهندية", { comm:"الهندية" }, ["الهندية", "الفلبينية"]), ""); });
test("قراءة فاشلة لا تمحو قائمة ولا تفضيلًا ولا تقول «منجزة»", () => {
  assert.doesNotMatch(m("add188.js"), /if \(error\) \{ S\.pin = \[\]/); assert.match(m("add188.js"), /A\.length \|\| S\.pinErr \? "" : `<div class="rk-0">/); assert.match(m("add359.js"), /S\.pinErr \? `<div class="check warn">/);
  assert.match(m("add14.js"), /if \(error\) return logErr\("prefs", error\)/); assert.match(m("add24.js"), /if \(error\) return logErr\("seen", error\)/); });
test("الحفظ المتزامن: مهمة واحدة عند ضغطتين، والخطبة والاستبدال لا يُكتب فوق تعديل زميل", () => {
  assert.match(m("add14.js"), /return saveOnce\(F, \(\) => taskSave0/); assert.match(m("add9.js"), /cur\.updated_at !== SR\.rows\.get\(key\)\?\.updated_at/); assert.match(m("add101.js"), /select\("sub_name,req_id,note"\)/); });
test("الندوة: يُحذف النشاط قبل إلغاء حجزه، والتعذّر يُقال", () => { const s = m("add205.js"); assert.ok(s.indexOf("await doDelete0()") < s.indexOf('update({ status:"ملغى"')); assert.match(s, /return toast\(BK_STILL\)/); });
test("نشاط التصريح يُدرج صراحة، ولا نجاح بلا صف", () => { const s = m("add77.js"); assert.match(s, /from\("acts"\)\.insert\(\{ id, data:body/); assert.match(s, /eq\("id", p\.id\)\.select\("id"\)/); });
test("البوابة: إعادة الإرسال تحمل معرّف الطلب نفسه", () => assert.match(rd("portal.html"), /if\(SUB\.key!==key\)SUB=\{key,rid:/));
test("لا نص خادم إنجليزي للموظف", () => { for (const f of ["add81.js", "add82.js", "add199.js", "add254.js", "add255.js", "add257.js"]) assert.doesNotMatch(m(f), /toast\("تعذّر[^"]*: " \+ \(?r?\.?error\.message/, f); });
