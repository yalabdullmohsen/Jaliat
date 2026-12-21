const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const read=id=>fs.readFileSync("src/modules/add"+id+".js","utf8");
const source=read(328);
const methods=source.slice(source.indexOf("const pinRenewView"),source.indexOf('document.addEventListener("click"'));
function fixture(){
 const S={me:{id:"staff"},docs:[{no:"doc"}]},v={open:[{k:"renew",id:"doc"},{k:"request",id:"r"},{k:"request",id:"hall"},{k:"request",id:"ask"}],R:new Map([["r",{data:{kind:"تجديد"}}],["hall",{data:{kind:"حجز قاعة"}}],["ask",{data:{kind:"استفسار"}}]])};
 const selectors=[];const X=new Function("S","PIN","jlSec","addDays","TODAY","document",methods+"return {pinRenewScope,pinRenewRow,pinRenewButtons};")(S,{partition:()=>v},()=>"com_m",()=>"past","today",{querySelectorAll:s=>(selectors.push(s),[])});
 return {X,selectors};
}
test("أزرار التجديد للبند الصحيح فقط، وليس لحجز القاعة أو الاستفسار أو طلب قديم",()=>{
 const {X}=fixture(), button=pin=>({closest:()=>({dataset:{pin}})});
 assert.ok(X.pinRenewRow(button("renew|doc"),"renew","doc"));
 assert.ok(X.pinRenewRow(button("request|r"),"request","r"));
 assert.ok(!X.pinRenewRow(button("request|hall"),"request","hall"));
 assert.ok(!X.pinRenewRow(button("request|hall"),"renew","doc"));
 assert.ok(!X.pinRenewRow(button("request|ask"),"request","ask"));
 assert.ok(!X.pinRenewRow(button("request|missing"),"request","missing"));
});
test("جميع إجراءات التجديد تُركّب داخل أزرار البطاقة نفسها",()=>{
 const {X,selectors}=fixture(); X.pinRenewButtons();
 assert.ok(selectors[0].split(",").every(s=>s.startsWith(".pin-r .pv-b > button")));
 for(const n of [328,335,341,343]) assert.match(read(n),/pinRenewButtons\(\)\.forEach/);
});
