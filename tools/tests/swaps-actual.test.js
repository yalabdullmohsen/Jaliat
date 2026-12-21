const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const src=fs.readFileSync("src/modules/add355.js","utf8");
const chunk=src.slice(src.indexOf("function sw355Actual("),src.indexOf("function vSwaps("));
const actual=new Function("srPendingReward","srCivil","nkey",chunk+"return sw355Actual;")(
 r=>["swap","temp","auto","khatib"].includes(r.src),s=>/^\d{12}$/.test(s||"")?s:"",s=>s.trim().toLowerCase()
);
test("إلقاء البديل يطابق الرقم المدني عند وجوده، ولا يعتمد السجلات المقترحة",()=>{
 const s={sub_cid:"000000000012",sub_name:"خطيب اصطناعي"};
 const r={src:"staff",who:"other",pid:"000000000012",name:"خطيب اصطناعي"};
 assert.equal(actual(s,r),true);
 for (const patch of [{src:"swap"},{src:"temp"},{who:"pri"},{who:"none"},{pid:"000000000013"},{pid:"",name:"خطيب آخر"}])
  assert.equal(actual(s,{...r,...patch}),false);
 assert.equal(actual({sub_name:"خطيب اصطناعي"},{...r,pid:"",who:"bak"}),true);
 assert.equal(actual(s,null),false);
});
