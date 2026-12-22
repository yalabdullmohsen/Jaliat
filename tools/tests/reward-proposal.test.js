const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const source = fs.readFileSync("src/modules/add9.js", "utf8");
const chunk = (a,b) => source.slice(source.indexOf(a),source.indexOf(b));
function fixture(){
  const date = "2026-12-18", KT = { loaded:true,ok:true }, KS = { loaded:true,ok:true,swaps:new Map() }, SR = { rows:new Map(), tab:"sheet" };
  const kh = id => ({ mosque:"مسجد "+id, pri:"الخطيب الأساسي" });
  const L = ["a","b","c","d","e"].map(id=>[id,kh(id)]);
  const ctx={KT,KS,SR,SR_KWD:20,arCount:(n,w)=>n+" "+w,ktActive:(id,d)=>id==="b" && d===date ? {name:"الخطيب المؤقت"} : null,
    S:{ khatibs:new Map(L) },srMonth:()=>[2026,11],fridays:()=>[date],TODAY:date,
    khList:()=>L,fmt:s=>s,nkey:s=>String(s||"").trim(),esc:s=>String(s).replace(/</g,"&lt;")};
  KS.swaps.set(date+"|a",{sub_name:"المقترح <أ>"}); KS.swaps.set(date+"|c",{sub_name:""});
  const X = new Function(...Object.keys(ctx),chunk("const srPendingReward","function vRewards")+
    chunk("function srPerson","function srMissing")+"return {SR_REC,srProposalPanel,srSheet,srIssues,srPendingReward};")(...Object.values(ctx));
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
test("قيمة الخطبة 20 ثابتة: مبلغ مسجّل صفرًا يُحسب 20 ويُنبَّه إليه، والمحجوب لا يُنبَّه",()=>{
  const {X,SR,date}=fixture(), pid="1".repeat(12);
  SR.rows.set(date+"|a",{fri:date,kh_id:"a",who:"other",name:"أ",pid,amount:0});
  assert.equal(X.srSheet()[0].sum,20);
  assert.match(X.srIssues(2026,11).map(x=>x.t).join(),/لا يساوي 20/);
  SR.amtHidden=true; assert.deepEqual(X.srIssues(2026,11),[]);
});
test("خطيب في مسجدين في الجمعة نفسها، وبلا رقم مدني: يظهران بالاسم والمسجد ولا يُصححان تلقائيًا",()=>{
  const {X,SR,date}=fixture(), pid="2".repeat(12);
  for(const id of ["a","c"]) SR.rows.set(date+"|"+id,{fri:date,kh_id:id,who:"other",name:"المكرر",pid,amount:20});
  SR.rows.set(date+"|d",{fri:date,kh_id:"d",who:"other",name:"ناقص",pid:"",amount:20});
  SR.rows.set(date+"|e",{fri:date,kh_id:"e",who:"other",name:"المكرر",pid,amount:20,src:"khatib"});
  const I=X.srIssues(2026,11); assert.equal(I.length,2);
  assert.match(I[0].d,/المكرر/); assert.match(I[0].d,/مسجد a، مسجد c/); assert.doesNotMatch(I[0].d,/مسجد e/); assert.match(I[1].t,/بلا رقم مدني/); assert.equal(SR.rows.size,4);
});
test("لا مسار في الواجهة يغيّر قيمة الخطبة",()=>{
  for(const f of fs.readdirSync("src/modules").filter(f=>/^add\d*\.js$/.test(f))) assert.doesNotMatch(fs.readFileSync("src/modules/"+f,"utf8"),/sermon_rate|SR\.rate/,f);
});
