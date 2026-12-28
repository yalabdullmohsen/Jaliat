const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const read=id=>fs.readFileSync("src/modules/add"+id+".js","utf8");
const source=read(328);
const methods=source.slice(source.indexOf("function pinRenewScope"),source.indexOf('document.addEventListener("click"'));
function fixture(){
 const S={me:{id:"staff"},docs:[{no:"doc"}]},v={open:[{k:"renew",id:"doc"},{k:"request",id:"r"},{k:"request",id:"hall"},{k:"request",id:"ask"}],R:new Map([["r",{data:{kind:"تجديد"}}],["hall",{data:{kind:"حجز قاعة"}}],["ask",{data:{kind:"استفسار"}}]])};
 const X=new Function("S","pinView","document",methods+"return {pinRenewScope,pinRenewRow};")(S,()=>v,{});
 return {X};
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
test("أزرار التجديد من pinRenewBtns وحدها، وزر الاستلام من صف الطلب، ولا وحدة تعدّله بعد الرسم",()=>{
 const row=read(188); for(const s of ["data-rn2no","rrmBtn(","data-pinno","rn343Btn("]) assert.ok(row.slice(row.indexOf("function pinRenewBtns"),row.indexOf("function pinBody")).includes(s),s); assert.ok(read(359).includes("rqDqBtn(r)"));
 for(const n of [328,333,335,336,341,343]) assert.doesNotMatch(read(n),/querySelectorAll\([^)]*(pin-r|data-pin)/,"add"+n);
});
