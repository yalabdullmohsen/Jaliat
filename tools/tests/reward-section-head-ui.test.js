const {test}=require("node:test"), assert=require("node:assert/strict"),fs=require("node:fs");
const src=fs.readFileSync("src/modules/add262.js","utf8");
const i=src.indexOf("/*APR-PURE*/"),j=src.indexOf("/*/APR-PURE*/");
const {aprFrom,aprMonFrom,aprState,aprBtn}=new Function(src.slice(i,j)+"return {aprFrom,aprMonFrom,aprState,aprBtn};")();
const input={cap:true,loaded:true,canWrite:true,ym:"2026-11",today:"2026-12-20",mon:true};
test("لا يعود اعتماد المدير عند غياب الدالة أو منع الصلاحية",()=>{
 for(const r of [null,{error:{code:"PGRST202"}},{error:{code:"42501"}},{data:false},{data:"admin"},{data:"delegate"}]){
  const st=aprState({...input,mgr:true,cap:aprFrom(r)});
  assert.equal(st,"review");assert.doesNotMatch(aprBtn(st),/data-rhapprove/);
 }
 assert.match(aprBtn(aprState({...input,cap:aprFrom({data:true})})),/اعتماد رئيس القسم/);
});
test("لا اعتماد بدون رد إيجابي من الخادم للشهر نفسه",()=>{
 assert.equal(aprState({...input,mon:aprMonFrom({data:false})}),"closed");
 assert.equal(aprState({...input,mon:aprMonFrom({error:{code:"PGRST202"}})}),"none");
 assert.equal(aprState({...input,mon:aprMonFrom({error:{code:"500"}})}),"none");
 assert.equal(aprState({...input,ym:"2026-12"}),"wait");
 assert.equal(aprState({...input,loaded:false}),"none");
});
