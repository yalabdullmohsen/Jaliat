const {test}=require("node:test"), assert=require("node:assert/strict"), fs=require("node:fs");
const source=fs.readFileSync("src/modules/add9.js","utf8");
const later=fs.readFileSync("src/modules/add257.js","utf8");
const fn=source.slice(source.indexOf("function srRewardMismatch("),source.indexOf("function srMissing("));
const compute=Function("SR_REWARD_KWD","srPendingReward",fn+";return srRewardMismatch;")(20,r=>["swap","temp","auto","khatib"].includes(r.src));
test("المبالغ غير المطابقة تُراجع دون تعديل أو احتساب المقترحات",()=>{
 const fri="2026-12-18",row=(amount,extra={})=>({fri,who:"pri",amount,...extra});
 const rows=[row(20),row("20.000"),row(19),row(null),row(0,{who:"none"}),row(0,{src:"swap"}),row(42,{fri:"2026-11-27"})];
 const snapshot=JSON.stringify(rows);
 assert.equal(compute(rows,[fri]),2);
 assert.equal(JSON.stringify(rows),snapshot);
});
test("القيمة الثابتة في واجهة الحفظ، ولا يحق لها تغيير سجلات سابقة تلقائياً",()=>{
 assert.match(source,/const SR_REWARD_KWD = 20;/);
 assert.match(source,/who !== "none" && SR\.rate !== SR_REWARD_KWD/);
 assert.match(source,/v !== SR_REWARD_KWD/);
 assert.match(later,/v !== SR_REWARD_KWD/);
 assert.match(source,/SR\.amtHidden \? 0 : srRewardMismatch/);
 assert.doesNotMatch(source,/لم يسلّموا تقرير الشهر/);
 assert.doesNotMatch(source,/sr-apply/);
 assert.doesNotMatch(later,/sb\.rpc\("sermon_rate_apply"/);
 const save=source.slice(source.indexOf("async function srRateSave("),source.indexOf("var srXls;"));
 assert.doesNotMatch(save,/\.from\("sermons"\)/);
});
