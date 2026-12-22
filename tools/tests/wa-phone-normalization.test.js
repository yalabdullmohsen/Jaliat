const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const source=f=>fs.readFileSync("src/modules/"+f,"utf8");
const digits=source("add3.js").match(/^const digits = .*;$/m)[0];
const chunk=source("add11.js").split("const waNum = ")[1].split("/* اسم الجالية")[0]+source("add180.js").match(/^function waApp[\s\S]*?window\.__waNext = next; \};/m)[0].replace("waInside = function","var waInside = function");
function setup(){
 const calls=[],notices=[];
 const X=new Function("window","toast","isTouchDev","$",digits+"\nconst waNum = "+chunk+"\nreturn {waNum,waOpen};")({open:(...a)=>calls.push(a)},x=>{notices.push(x)},()=>true,()=>null);
 return {X,calls,notices};
}
test("واتساب يدعم الهاتف الكويتي والمحارف العربية والأرقام الدولية بصيغتي + و00",()=>{
 const {X,calls}=setup();
 for(const [input,number] of [["٥٠٠٠ ٠٠٠٠","96550000000"],["+44 7700 900000","447700900000"],["٠٠٤٤-٧٧٠٠-٩٠٠٠٠٠","447700900000"],["+354 555 0100","3545550100"]]){
  assert.equal(X.waNum(input),number); X.waOpen(input,"نص اصطناعي");
  assert.equal(new URL(calls.at(-1)[0]).pathname,"/"+number);
 }
});
test("لا يفتح واتساب لرقم طويل أو رقمين ملصقين أو نص يدعو للتنزيل",()=>{
 const {X,calls,notices}=setup();
 for(const input of ["+99900000000000000000","50000000\n50000000","+971 500000000 / +965 50000000","هاتف: 50000000","لا يوجد"])
  X.waOpen(input,"test");
 assert.equal(calls.length,0); assert.equal(notices.length,5);
});
