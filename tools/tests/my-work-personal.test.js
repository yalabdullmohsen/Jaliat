const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const src=fs.readFileSync("src/modules/add231.js","utf8");
const chunk=src.slice(src.indexOf("const ibFollowupKey"), src.indexOf("function ibPrivateScope"));
const {ibFollowupKey,ibPrivateLists}=new Function("TK_OPEN",chunk+"return {ibFollowupKey,ibPrivateLists};")(["جديدة","قيد التنفيذ"]);
const r=(id,at)=>({id,data:{kind:"حجز قاعة",owner:{at}}});
test("صندوقي يفصل ما أنهيته عن المفتوح ومهام زميل آخر",()=>{
 const a=r("a","2026-12-21T12:00:00Z"), b=r("b","2026-12-21T12:01:00Z");
 const tasks=[{assignee:"user",status:"جديدة"},{assignee:"other",status:"جديدة"},{assignee:"user",status:"منجزة"}];
 const l=ibPrivateLists([a,b],tasks,"user",new Set([ibFollowupKey(a)]));
 assert.deepEqual(l.pending,[b]); assert.deepEqual(l.finished,[a]); assert.deepEqual(l.tasks,[tasks[0]]);
 const reassigned=r("a","2026-12-21T13:12:00Z");
 assert.deepEqual(ibPrivateLists([reassigned],tasks,"user",new Set([ibFollowupKey(a)])).pending,[reassigned]);
});
test("زر إنهاء المتابعة لا يكتب إلى طلبات المنسقين أو الحجوزات",()=>{
 const fn=src.slice(src.indexOf("async function ibPrivateFinish"),src.indexOf("const ibPrivateReqCard"));
 const service=fs.readFileSync("src/modules/add340.js","utf8").split("function ibSaveFollowup(")[1].split("function rq340Flow(")[0];
 assert.match(fn,/ibSaveFollowup\(/);
 assert.match(service,/sb.from\("personal_work_followup"\)/);
 assert.doesNotMatch(service,/from\("(?:bookings|requests)"\)/);
 assert.doesNotMatch(fn,/from\("(?:bookings|requests)"\)|rqDone\(|hallDecide\(/);
});
