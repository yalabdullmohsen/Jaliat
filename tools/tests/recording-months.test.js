const {test}=require("node:test");
const assert=require("node:assert/strict"),fs=require("node:fs");
const src=fs.readFileSync("src/modules/add70.js","utf8"), part=src.slice(src.indexOf("const SRM70"),src.indexOf("document.addEventListener(\"change\""));
function setup(result){
 const S={me:{id:"staff-a"},view:"other",srecs:[]}, calls=[], state={dept:"com_m",result}, ctx={S,srecOpen:()=>false,logErr(){},setTimeout,clearTimeout,jlSec:()=>state.dept,
 sbAll:async (table,o)=>{const q={eq:(...a)=>{calls.push(["eq",...a]);return q},neq:()=>q,or:(...a)=>{calls.push(["or",...a]);return q}};
 calls.push(["query",table,o.select]);o.filter(q);return state.result;}};
 const F=new Function(...Object.keys(ctx),part+"return {srMonthKey70,srMonthRange70,srMonthState70,srMonthLoad70};")(...Object.values(ctx));return {S,state,calls,F};
}
test("تاريخ الجمعة هو الأصل؛ التسجيل بلا تاريخ يُحسَب بتوقيت الكويت",()=>{
 const {F}=setup();
 assert.equal(F.srMonthKey70({fri:"2026-12-31",recorded_at:"2026-12-31T21:05:00Z"}),"2026-12");
 assert.equal(F.srMonthKey70({recorded_at:"2026-12-31T21:05:00Z"}),"2027-01");
 assert.equal(F.srMonthKey70({created_at:"2026-12-31T20:59:00Z"}),"2026-12");
 assert.deepEqual(F.srMonthRange70("2026-12"),["2026-12-01","2027-01-01"]);
});
test("يُحمّل شهرًا قديمًا كاملًا دون الاعتماد على أحدث 300 ويمنع خلط النتائج",async()=>{
 const {S,F,calls}=setup({complete:true,data:[
  {id:"jan-recorded-late",fri:"2026-01-16",created_at:"2026-02-01T02:00:00Z"},
  {id:"feb-only",fri:"2026-02-06",created_at:"2026-02-07"}
 ]});
 S.srecs=Array.from({length:300},(_,i)=>({id:"recent-"+i,fri:"2026-12-25",created_at:"2026-12-27"}));
 const state=F.srMonthState70();state.choice="2026-01";await F.srMonthLoad70();
 assert.ok(state.loaded);assert.deepEqual(state.rows.map(x=>x.id),["jan-recorded-late"]);assert.equal(S.srecs.length,301);
 assert.ok(calls.some(x=>x[0]==="eq"&&x[1]==="dept"&&x[2]==="com_m"));
 assert.match(calls.find(x=>x[0]==="or")[1],/fri\.gte\.2026-01-01, fri\.lt\.2026-02-01|fri\.gte\.2026-01-01,fri\.lt\.2026-02-01/);
});
test("خطأ البيانات الناقصة لا يظهر كشهر فارغ",async()=>{
 const {F}=setup({complete:false,data:[]});const state=F.srMonthState70();state.choice="2026-01";await F.srMonthLoad70();
 assert.equal(state.loaded,false);assert.equal(state.error,true);
});
