// v790: التحديث المباشر يصل بلا النص الطويل الذي لم يتغير (REPLICA IDENTITY الافتراضية): لا يسقط جدول الكتاب ولا تفرغ القوائم
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), R = f => fs.readFileSync(path.join(__dirname, "../../src", f), "utf8");
const a17 = R("modules/add17.js"), a201 = R("modules/add201.js"), cut = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
test("كتاب تغيّرت حالته وحدها يبقى نصه ومرفقاته وحركاته، ولا يتضاعف نص المرفقات", () => {
  const S = { wq:[] }, F = new Function("S", cut(a17, "const WQ_COLS", "/* v201") + cut(a201, "const WQ_ATT_TAG", "/* v325") + cut(a201, "function wqAttJoin", "/* كتبنا التي") + cut(a17, "function wqLiveRow", "function liveWq") + "; return { wqLiveRow, wqAttJoin };")(S);
  S.wq = [F.wqAttJoin({ id:"1", body:"متن", att_text:"جدول", actions:"حركة", approval:false })];
  const r = F.wqLiveRow({ id:"1", approval:true }); assert.equal(r.approval, true); assert.equal(r.body, S.wq[0].body); assert.equal(r.body0, "متن"); assert.equal(r.att_text, "جدول"); assert.equal(r.actions, "حركة");
  const e = F.wqLiveRow({ id:"1", body:"متن جديد", att_text:null }); assert.equal(e.body, "متن جديد"); assert.equal(e.att_text, null, "المسح الفعلي يسري");
  assert.equal(F.wqLiveRow({ id:"2", body:"أول" }).body, "أول"); });
test("قائمة مرجعية وصلت بلا بياناتها لا تُفرَّغ", () => assert.match(R("base/index.html"), /else if \(p\.new\.data !== undefined\) putRow\(t, p\.new\);/));
test("دفعة مزامنة من 110 كتب ترسم صفحة وثيقة مرة واحدة", () => { let n = 0, L = [];
  const f = new Function("S", "$", "render", "setTimeout", cut(a17, "let wqLvT = 0;", "function liveWq") + "; return wqLiveSoon;")({ view:"watheqa" }, () => ({ hidden:true }), () => n++, g => L.push(g));
  for (let i = 0; i < 110; i++) f("watheqa"); L.splice(0).forEach(g => g()); assert.equal(n, 1); f("permits"); L.splice(0).forEach(g => g()); assert.equal(n, 1, "شاشة أخرى لا تُرسم"); f("watheqa"); L.forEach(g => g()); assert.equal(n, 2, "ما يصل بعدها يُرسم");
  assert.ok(!/table:"watheqa_docs" \}, p => \{[^\n]*render\(\)/.test(a17)); });
test("v817: كتاب ليس في الشاشة وصل ناقص النص تُقرأ دفعته مرة، والكامل يدخل مباشرة", async () => { const S = { wq:[] }, T = [], Q = [];
  const sb = { from:() => ({ select:() => ({ in:(_, ids) => { Q.push(ids); return Promise.resolve({ data:ids.map(id => ({ id, body:"متن", att_text:"جدول" })) }); } }) }) };
  const F = new Function("S", "sb", "setTimeout", "logErr", "wqLiveSoon", cut(a17, "const WQ_COLS", "/* v201") + cut(a201, "const WQ_ATT_TAG", "/* v325") + cut(a201, "function wqAttJoin", "/* كتبنا التي") + cut(a17, "function wqLiveRow", "/* المزامنة تصل") + "; return wqLiveGot;")(S, sb, f => T.push(f), () => {}, () => {});
  for (let i = 0; i < 130; i++) F({ id:"n" + i, approval:true }); F({ id:"full", body:"أول", att_text:null }); assert.equal(S.wq.length, 1); assert.equal(T.length, 1); await T[0]();
  assert.deepEqual(Q.map(x => x.length), [100, 30]); assert.equal(S.wq.length, 131); assert.match(S.wq[0].body, /جدول/); F({ id:"n1", approval:false }); assert.equal(S.wq[0].att_text, "جدول"); assert.equal(Q.length, 2); });
test("v817: فشل قراءة الدفعة يعرض ما وصل، وما بعدها يُطلب", async () => { const S = { wq:[] }, T = []; let bad = true;
  const sb = { from:() => ({ select:() => ({ in:(_, ids) => Promise.resolve(bad ? (bad = false, { error:{ message:"x" } }) : { data:ids.map(id => ({ id, body:"متن", att_text:"جدول" })) }) }) }) };
  const F = new Function("S", "sb", "setTimeout", "logErr", "wqLiveSoon", cut(a17, "const WQ_COLS", "/* v201") + cut(a201, "const WQ_ATT_TAG", "/* v325") + cut(a201, "function wqAttJoin", "/* كتبنا التي") + cut(a17, "function wqLiveRow", "/* المزامنة تصل") + "; return wqLiveGot;")(S, sb, f => T.push(f), () => {}, () => {});
  for (let i = 0; i < 130; i++) F({ id:"n" + i, approval:true }); await T.shift()(); assert.equal(S.wq.length, 130); F({ id:"z", approval:true }); assert.equal(T.length, 1); await T[0](); assert.equal(S.wq.length, 131); });
test("v817: ملف مرفق محذوف بعد قراءته لا يُطلب، ورمز رد المخزن يظهر في السجل", () => {
  assert.match(a201, /x\.att_text === null && !\(failed/); assert.match(a201, /\[400, 404\]\.includes/);
  const a212 = R("modules/add212.js"), errTx = new Function(a212.match(/function errTx[^\n]+/)[0] + "; return errTx;")();
  assert.equal(errTx({ name:"StorageUnknownError", message:"{}", originalError:{ status:400 } }), "StorageUnknownError (400)"); assert.equal(errTx(new Error("خطأ")), "خطأ"); assert.equal(errTx({ code:"42501" }), "42501"); });
