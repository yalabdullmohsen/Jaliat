const {test}=require("node:test");
const a=require("node:assert/strict"),fs=require("node:fs");
const s=fs.readFileSync("src/modules/add214.js","utf8");
const p=new Function(s.slice(s.indexOf("/*SC-DIRECT-PURE*/"),s.indexOf("/*/SC-DIRECT-PURE*/"))+";return {scDirectEligible,scClearProblem}")();
test("المسح الفوري يستلزم رد الخادم بدور رئيس القسم أو مدير النظام والقسم نفسه",()=>{
 const data={dept:"com_m",can_approve:true,approver_role:"system_admin"};
 a.ok(p.scDirectEligible({data},"com_m"));
 a.equal(p.scDirectEligible({data:{...data,approver_role:"section_head"}},"com_m"),true);
 a.equal(p.scDirectEligible({data:{...data,approver_role:"admin"}},"com_m"),false);
 a.equal(p.scDirectEligible({data},"com_w"),false);
 a.equal(p.scDirectEligible({data,error:{code:"403"}},"com_m"),false);
 a.match(s,/scRequest\(L\.map/);
 a.match(s,/p_expected_updated_at:r\.updated_at\?\?null/);
});
test("رفض المسح يفرق بين الكشف المقفل وتغير القيد ولا يبلغ بنجاح وهمي",()=>{
 a.match(p.scClearProblem({code:"55000",message:"كشف الشهر مقفل"}),/تسوية/);
 a.match(p.scClearProblem({code:"40001"}),/حدّث/);
 a.match(s,/if\(error\|\|data\?\.cleared!==true\)return toast/);
});
