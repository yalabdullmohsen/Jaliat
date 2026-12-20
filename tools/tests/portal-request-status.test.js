const { test }=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const src=fs.readFileSync("portal-reclink.js","utf8");
const state=new Function(src.slice(src.indexOf("const RQ_ST="),src.indexOf("const pmFile="))+";return RQ_ST")();
test("لا يظهر الإنجاز عند الإرسال، ويظهر بعد الإجراء المحفوظ دون ادعاء الموافقة",()=>{
 assert.equal(state({status:"جديد",done:false})[0],"تم الإرسال");
 assert.equal(state({status:"قيد المراجعة",done:false})[0],"قيد المراجعة");
 assert.equal(state({status:"بانتظار الموافقة",done:false})[0],"تم عمل اللازم، بانتظار الموافقة");
 for(const status of ["مكتمل","معتمد"])assert.equal(state({status})[0],"تم عمل اللازم");
 assert.equal(state({status:"مرفوض",done:true})[0],"لم يُعتمد");
 assert.equal(state({status:"ملغى",done:true})[0],"ملغى");
});
