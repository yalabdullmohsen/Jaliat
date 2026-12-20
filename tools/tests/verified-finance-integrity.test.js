const {test} = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs");
const src = fs.readFileSync("src/modules/add9.js", "utf8");
const rpcSrc = fs.readFileSync("src/modules/add249.js","utf8");
const fin = fs.readFileSync("src/modules/add215.js","utf8");
const cut = (s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b));
const fri = "2027-01-01", row = (extra={})=>({id:"a",dept:"com_m",fri,kh_id:"k",name:"خطيب سابق",pid:"123456789012",who:"pri",amount:20,...extra});
function fixture(read,amt=async()=>({hidden:false})){
  const S = {me:{id:"staff"},khatibs:new Map([["k",{pri:"خطيب جديد",pid:"222222222222",mosque:"مسجد الاختبار",comm:"جالية"}]])};
  const sb = {from(){ return {select(){return this},eq(){return this},maybeSingle(){return Promise.resolve({data:{value:{kd:20}}})}}},removeChannel(){}};
  const source = cut(src,"const SR_REWARD_KWD","let srCh = null") + "let srCh=null,srLiveTimer=null;\n" +
    cut(src,"const khList","/* البديل المعتمد") + cut(src,"const srCivil","const srPortalApproved") +
    cut(src,"const srScopes","function srApprovedSub") + cut(src,"function srRecordedAudioStatus","function srReviewRows") +
    "const srInvalidateSubstitutes=()=>{}, srPopClose=()=>{}; return {SR,SR_REC,srLoad,srSheet,srTotal,srReady,srValidSheet,srRecordedAudioStatus,srResetData};";
  return Object.assign(new Function("S","sb","sbAll","srReadAmounts","jlSec","logErr","TODAY","dOf","isoOf","fmt","nkey","fsName","srRefreshPopEvidence",source)(S,sb,read,amt,()=>"com_m",()=>{},"2027-01-31",s=>new Date(s+"T00:00:00"),d=>d.toISOString().slice(0,10),s=>s,s=>String(s||"").trim(),s=>String(s||"").trim(),()=>{}),{S});
}
test("الهوية المسجلة والمبلغ التاريخي لا يستبدلان بالاسم الحالي أو 20 تقديرية",async()=>{
  let x=fixture(async()=>({complete:true,data:[row({amount:19})]})); assert.equal(await x.srLoad(),true);
  x.SR.y=2027;x.SR.m=0;
  const p=x.srSheet()[0]; assert.equal(p.name,"خطيب سابق");assert.equal(p.sum,19); assert.equal(x.srValidSheet([p]),false);
});
test("المبالغ الغائبة أو المحجوبة ليست أصفارًا أو تقديرات",async()=>{
  for(const hidden of [false,true]){
    const x=fixture(async()=>({complete:true,data:[row({amount:hidden?20:null})]}),async()=>({hidden}));
    await x.srLoad(); x.SR.y=2027;x.SR.m=0;
    assert.equal(x.srTotal(x.srSheet()),null); assert.equal(x.srValidSheet(x.srSheet()),false);
    if(hidden) assert.equal("amount" in [...x.SR.rows.values()][0],false);
  }
});
test("الاسم المكرر دون مدني لا يدمج شخصين، والمقترحات لا تدخل في الكشف",async()=>{
  const a=row({pid:"",id:"a"}),b=row({pid:"",id:"b",kh_id:"b"}),c=row({id:"c",kh_id:"c",src:"auto"});
  const x=fixture(async()=>({complete:true,data:[a,b,c]})); await x.srLoad(); x.SR.y=2027;x.SR.m=0;
  assert.equal(x.srSheet().length,2); assert.equal(x.srValidSheet(x.srSheet()),false);
});
test("تكرار المدني في الجمعة نفسها يمنع اعتماد الكشف",async()=>{
  const x=fixture(async()=>({complete:true,data:[row(),row({id:"b",kh_id:"b"})]}));await x.srLoad();x.SR.y=2027;x.SR.m=0;
  assert.equal(x.srSheet()[0].n,2);assert.equal(x.srValidSheet(x.srSheet()),false);
});
test("العدد المجهول أو سجل قسم آخر أو خانة مكررة لا يعتبر تحميلًا مكتملًا",async()=>{
  for (const data of [{complete:null,data:[row()]},{complete:true,data:[row({dept:"daw_w"})]},{complete:true,data:[row(),row({id:"b"})]}]){
    const x=fixture(async()=>data);assert.equal(await x.srLoad(),false);assert.equal(x.srReady(),false);assert.equal(x.SR.rows.size,0);
  }
});
test("استجابة الحساب السابق بعد تبديل الحساب لا تعيد سجلاته إلى الذاكرة",async()=>{
  let resume;const wait=new Promise(r=>resume=r); const x=fixture(()=>wait);
  const p=x.srLoad();x.S.me={id:"other"};x.srResetData(); resume({complete:true,data:[row()]});
  assert.equal(await p,false);assert.equal(x.SR.rows.size,0);assert.equal(x.srReady(),false);
});
test("التسجيل يطابق الخطيب المسجل لا الاسم الحالي، وآثاره القديمة أو المحذوفة تظل للمراجعة",async()=>{
  const x=fixture(async()=>({complete:true,data:[row()]}));await x.srLoad();
  const rec={dept:"com_m",fri,mosque:"مسجد الاختبار",khatib:"خطيب سابق",comm:"جالية",path:"portal/test/a",proof:{uploaded:true,bytes:500,civil:"123456789012"}};
  x.SR_REC.key="staff|com_m|2027-01-01";x.SR_REC.data=[rec];
  assert.equal(x.srRecordedAudioStatus(row())[0],"yes");
  rec.proof.audio_gone=true;assert.equal(x.srRecordedAudioStatus(row())[0],"no");
  delete rec.proof.audio_gone;delete rec.proof.civil;assert.equal(x.srRecordedAudioStatus(row())[0],"review");
  x.SR_REC.err=true;assert.equal(x.srRecordedAudioStatus(row())[0],"unknown");
});
const makeRPC = responses => {
  let i=0; const sb={rpc(){const q={range(){return q},order(){return q},then(ok,no){return Promise.resolve(responses[i++]).then(ok,no)}};return q}};
  return new Function("sb",cut(rpcSrc,"const RPC_PAGE","/* ---------- الإخفاء في المساعد")+";return rpcList")(sb);
};
test("رفض صفحة ناقصة بعدد مجهول ولو كانت صغيرة",async()=>{
  const x=await makeRPC([{data:[{id:1}],count:null}])("x",{},"id");assert.equal(x.complete,false);assert.equal(x.data,null);
});
test("رفض تغير العد والتكرار والمفتاح المفقود خلال الترقيم",async()=>{
  const a={data:[{id:1}],count:2};
  for(const b of [{data:[{id:2}],count:3},{data:[{id:1}],count:2},{data:[{}],count:2}]){
    const x=await makeRPC([a,a,b])("x",{}, "id");assert.equal(x.complete,false);assert.equal(x.data,null);
  }
});
test("مفاتيح مركبة تمنع الخلط بين أنواع المعاملات عند تساوي المراجع",async()=>{
  const rows=[{kind:"letter",ref:"1"},{kind:"permit",ref:"1"}];const a={data:[rows[0]],count:2},b={data:[rows[1]],count:2};
  const x=await makeRPC([a,a,b])("x",{},["kind","ref"]);assert.deepEqual(x.data,rows);assert.equal(x.complete,true);
});
test("تسجيل التصدير المالي شرط فعلي وليس استدعاءً صامتًا",async()=>{
  for(const error of [null,{code:"42501"}]){
    let calls=[];const f=new Function("canFinExport","canIbanView","srDataScope","sb","logErr","toast",cut(fin,"async function finExportVerified","/* v249: rpcAll")+";return finExportVerified")(()=>true,()=>true,()=>"staff|com_m",{rpc:async(fn,args)=>{calls.push(args);return {error}}},()=>{},()=>{});
    assert.equal(await f("test",3,"staff|com_m"),!error);assert.deepEqual(calls,[{p_scope:"test",p_rows:3}]);
  }
});
