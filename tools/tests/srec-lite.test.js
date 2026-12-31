// v767: قائمة التسجيلات عند فتح النظام بلا نصوص الخطب، ولا يُقال «لا ترجمة» لما لم يُحمَّل بعد، ودفعة وثيقة تُقرأ مرة لا مرة لكل كتاب
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const M = n => fs.readFileSync(path.join(__dirname, "../../src/modules", n + ".js"), "utf8"), A = M("add43"), cut = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
const tick = () => new Promise(r => setImmediate(r));
test("القائمة بلا نص، والنص المحمّل يبقى بعد التحديث، وتغيّر الحالة يطلبه من جديد", async () => {
  const sel = [], rows = [{ id:"a", status:"done" }, { id:"b", status:"done" }]; let fail = false;
  const q = t => { const o = { select:c => (sel.push([t, c]), o), neq:() => o, order:() => o, limit:async () => ({ data:t === "sermon_recs" ? rows.map(r => ({ ...r })) : [] }), in:async (_, ids) => fail ? { error:{} } : { data:ids.map(id => ({ id, transcript:"نص " + id, translation:"ترجمة " + id })) } }; return o; };
  const S = { srecs:[], view:"home" }, X = new Function("srecOpen", "S", "sb", "logErr", "srMonthState70", "srMonthMerge70", "srMonthLoad70", "render", "$", cut(A, "const SREC_LITE", "function srecLoad(") + cut(A, "async function srecRows(", 'hookOn("boot9"') + "return { srecRows, srecText, SREC_LITE };")(() => false, S, { from:q }, () => {}, () => ({}), () => {}, async () => {}, () => {}, () => ({ hidden:true }));
  await X.srecRows(); const c = sel.find(x => x[0] === "sermon_recs")[1]; assert.doesNotMatch(c, /transcript|translation|\*/); assert.ok(S.srecs.every(r => r.lite));
  fail = true; assert.equal(await X.srecText(S.srecs), false); assert.ok(S.srecs[0].lite, "الفشل لا يُعدّ تحميلًا"); fail = false;
  assert.equal(await X.srecText([S.srecs[0]]), true); assert.deepEqual([S.srecs[0].translation, S.srecs[0].lite, S.srecs[1].lite], ["ترجمة a", false, true]);
  await X.srecRows(); assert.equal(S.srecs[0].translation, "ترجمة a"); rows[0].touched_at = "new-translation"; await X.srecRows(); assert.equal(S.srecs[0].lite, true); await X.srecText([S.srecs[0]]); rows[0].status = "working"; await X.srecRows(); assert.equal(S.srecs[0].lite, true);
});
test("بطاقة لم يُحمَّل نصها لا تقول إن التسجيل بلا كلام", () => { assert.match(A, /r\.lite \? "جارٍ تحميل الترجمة…" : arOK/); assert.match(M("add440"), /if\(r\.lite\)return/); });
test("مئة كتاب في دفعة: قراءة واحدة، ولا قراءتان معًا", async () => {
  let now = 1e6, loads = 0, timers = []; const WQX = { busy:false }, S = { view:"watheqa" }; let end;
  const soon = new Function("WQX", "S", "$", "wqxLoad", "render", "setTimeout", "Date", cut(M("add300"), "function wqxSoon(", "\n\n/* ---------- الربط") + "\nreturn wqxSoon;")(WQX, S, () => ({ hidden:true }), () => { loads++; WQX.busy = true; return new Promise(r => { end = () => { WQX.busy = false; r(); }; }); }, () => {}, (f, ms) => { timers.push([f, ms]); return timers.length; }, { now:() => now });
  const run = () => { const L = timers; timers = []; L.forEach(t => t[0]()); };
  for (let i = 0; i < 100; i++) soon(); assert.equal(timers.length, 1); run(); assert.equal(loads, 1); soon(); assert.ok(timers[0][1] >= 1500); run(); assert.equal(loads, 1, "الأولى لم تنته"); assert.equal(timers.length, 1); end(); await tick(); run(); assert.equal(loads, 2);
});
