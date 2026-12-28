// v790: تعثر تنزيل مرفق لا يستبعد كتابه حتى إعادة فتح الصفحة، ولا يُسجَّل خطأ من أول تعثر
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "../../src/modules/add201.js"), "utf8"), body = src.slice(src.indexOf("const wqAttSweep ="), src.indexOf("/* إكمال الأنشطة"));
function rig(answers){ const log = [], S = { canWrite:true, view:"x", wq:[{ id:"1", att_meta:[{ path:"a.txt", name:"a.txt" }], att_text:null }] }; let now = 1e6, n = 0;
  const sb = { storage:{ from:() => ({ download:async () => answers[Math.min(n++, answers.length - 1)] }) }, rpc:async () => ({ data:true }) };
  const f = new Function("S", "sb", "jobLease", "jobDone", "logErr", "actFillSweep", "digits", "wqAttClean", "wqAttJoin", "attText", "setTimeout", "Date", body + "; return wqAttSweep;")(S, sb, async () => true, () => {}, (k, e) => log.push(k), () => {}, s => s, s => s, w => w, async () => "نص", r => r(), { now:() => now });
  return { S, log, run:f, calls:() => n, tick:ms => now += ms }; }
const ok = { data:new Blob(["x"]) }, bad = { error:{ message:"net" } };
test("تعثر عابر: يُعاد مرة وينجح بلا خطأ مسجل", async () => { const r = rig([bad, ok]); await r.run(); assert.match(r.S.wq[0].att_text, /نص/); assert.deepEqual(r.log, []); });
test("تعثر متكرر: يُسجَّل مرة، ويعود بعد عشر دقائق لا قبلها", async () => { const r = rig([bad, bad, ok]); await r.run(); assert.deepEqual(r.log, ["wq_att"]); await r.run(); assert.equal(r.calls(), 2); r.tick(6e5 + 1); await r.run(); assert.match(r.S.wq[0].att_text, /نص/); });
test("ملف غير موجود لا يُعاد", async () => { const r = rig([{ error:{ originalError:{ status:404 } } }]); await r.run(); assert.equal(r.calls(), 1); });
