const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const source = fs.readFileSync("src/modules/add9.js", "utf8");
const chunk = (a,b) => source.slice(source.indexOf(a),source.indexOf(b));
function fixture(){
  const date = "2026-12-18", KT = { loaded:true,ok:true }, KS = { loaded:true,ok:true,swaps:new Map() }, SR = { rows:new Map(),rate:20, tab:"sheet" };
  const kh = id => ({ mosque:"مسجد "+id, pri:"الخطيب الأساسي" });
  const L = ["a","b","c","d","e"].map(id=>[id,kh(id)]);
  const ctx={KT,KS,SR,ktActive:(id,d)=>id==="b" && d===date ? {name:"الخطيب المؤقت"} : null,
    S:{ khatibs:new Map(L) },srMonth:()=>[2026,11],fridays:()=>[date],TODAY:date,
    khList:()=>L,fmt:s=>s,nkey:s=>String(s||"").trim(),esc:s=>String(s).replace(/</g,"&lt;")};
  KS.swaps.set(date+"|a",{sub_name:"المقترح <أ>"}); KS.swaps.set(date+"|c",{sub_name:""});
  const X = new Function(...Object.keys(ctx),chunk("const srPendingReward","function vRewards")+
    chunk("function srPerson","function srMissing")+"return {SR_REC,srProposalPanel,srSheet,srPendingReward};")(...Object.values(ctx));
  return {X,SR,L,date};
}
test("ملف التسجيل والاستبدال والإفادة تظهر مع اسم المسجد من دون احتسابها",()=>{
  const {X,SR,L,date}=fixture();
  X.SR_REC.data = [{ fri:date, mosque:"مسجد c", khatib:"الخطيب في التسجيل" }];
  SR.rows.set(date+"|a",{fri:date, kh_id:"a",who:"other",name:"الخطيب الفعلي"});
  SR.rows.set(date+"|b",{fri:date, kh_id:"b",who:"other",name:"إدخال سابق",src:"temp",amount:20});
  SR.rows.set(date+"|d",{fri:date, kh_id:"d",who:"other",name:"خطيب أرسل الإفادة",src:"khatib",amount:20});
  const h=X.srProposalPanel([date],L);
  assert.match(h,/مسجد a/); assert.match(h,/المقترح &lt;أ>/); assert.match(h,/المسجّل أنه خطب: الخطيب الفعلي/);
  assert.match(h,/سجل آلي سابق؛ يحتاج تحققًا/); assert.match(h,/إفادة الخطيب/); assert.match(h,/التسجيل: الخطيب في التسجيل/);
  assert.equal(SR.rows.size,3); assert.deepEqual(X.srSheet().map(x=>x.name),["الخطيب الفعلي"]);
});
test("كل المسارات الآلية مقترحات، ويبقى التسجيل اليدوي والاستيراد السابق",()=>{
  const {X}=fixture();
  for(const src of ["auto","swap","temp","khatib"]) assert.equal(X.srPendingReward({src}),true);
  for(const src of [null,"import:historical"]) assert.equal(X.srPendingReward({src}),false);
  assert.doesNotMatch(source,/data-srauto|async function srAuto\(/);
});
test("التسجيل غير المطابق أو المتعدد لا يعيّن مسجدًا تلقائيًا",()=>{
  const {X,L,date}=fixture();
  X.SR_REC.data=[{fri:date,mosque:"مسجد مكرر",khatib:"اسم من التسجيل"}];
  assert.match(X.srProposalPanel([date],L),/اسم المسجد غير مطابق بشكل فريد/);
});
