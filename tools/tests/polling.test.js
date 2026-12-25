// الفحص الدوري لا يضغط على الخادم بلا عمل: كل نافذة مفتوحة كانت ترسل 12 ألف طلب يوميًا (قفل الربط، وطابور الكتب، وجدولة الجسر)
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const rd = f => fs.readFileSync(path.join(__dirname, "../../src/modules", f), "utf8"), js = rd("add66.js"), i = js.indexOf("function autoLinkPlan()"), j = js.indexOf("setInterval", i);
const make = o => { const calls = [], upd = [], S = { admin:true, acts:new Map(Object.entries(o.acts || {})), docs:o.docs || [], permits:o.permits || [], E:o.E || [] }, docBy = Object.fromEntries(S.docs.map(d => [d.no, d]));
  const sb = { from:t => ({ select:() => ({ eq:(_, id) => ({ maybeSingle:async () => ({ data:{ data:S.acts.get(id) } }) }) }), update:v => ({ eq:async (_, id) => { upd.push([t, id, v]); return { error:null }; } }) }) };
  const run = new Function("S", "docBy", "sb", "T", "jobLease", "jobDone", "logErr", "toast", "arCount", js.slice(i, j) + "; return autoLinkRun;")(S, docBy, sb, { ref:async (k, L) => upd.push(["ref", k, L]) }, async n => { calls.push(n); return o.lease !== false; }, () => {}, e => { throw e; }, () => {}, n => n);
  return { run, calls, upd }; };
test("بلا عمل: لا قفل ولا طلب", async () => { const x = make({ acts:{ a1:{ comm:"س", lect:"محمد", doc:"1" } }, docs:[{ no:"1", comm:"س" }], permits:[{ id:"p1", act_id:"a1" }] }); await x.run(); await x.run(); assert.deepEqual(x.calls, []); });
test("يربط الجالية والموافقة والتصريح، ومرة واحدة", async () => {
  const x = make({ acts:{ a1:{ comm:"س", lect:"محمد علي", doc:"1" }, a2:{ comm:"", lect:"محمد علي / زيد" } }, docs:[{ no:"1" }], permits:[{ id:"p1", no:"ت", data:{ sheikh:"زيد عمر", mosque:"مسجد النور، حولي" } }], E:[{ id:"a9", lect:"زيد عمر", mosName:"مسجد النور", status:"مجدول" }] });
  await x.run(); await x.run(); assert.deepEqual(x.calls, ["auto_link"]);
  assert.equal(x.upd.find(u => u[1] === "a2")[2].data.comm, "س"); assert.equal(x.upd.find(u => u[0] === "ref")[2][0].comm, "س"); assert.deepEqual(x.upd.find(u => u[0] === "permits"), ["permits", "p1", { act_id:"a9" }]);
});
test("الغامض لا يُربط، ومن لم يحصل على القفل يعيد المحاولة", async () => {
  const x = make({ acts:{ a1:{ comm:"س", lect:"محمد" }, a2:{ comm:"ص", lect:"محمد" }, a3:{ comm:"", lect:"محمد" } } }); await x.run(); assert.deepEqual(x.calls, []);
  const y = make({ acts:{ a1:{ comm:"س", lect:"محمد" }, a3:{ comm:"", lect:"محمد" } }, lease:false }); await y.run(); await y.run(); assert.equal(y.calls.length, 2); assert.deepEqual(y.upd, []);
});
test("لا مؤقت يطلب الخادم أسرع من كل دقيقة بلا سبب", () => { assert.match(rd("add68.js"), /wqTick\(\); \} catch \(e\) \{ logErr\("add68:42", e\); \} \}, 60000\)/); assert.match(rd("add312.js"), /< 3e5 && !WQS_PLAN\(/); });
