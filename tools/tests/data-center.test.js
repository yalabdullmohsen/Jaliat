const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "../..");
const load = f => fs.readFileSync(path.join(root, f), "utf8");
const src = load("src/modules/add442.js");
function fake(role = "admin", dept = "all", rpc, scripts) {
  const downloads = [], calls = [], toasts = [];
  const ctx = vm.createContext({
    TITLES:{}, S:{ me:{ role, dept, active:true, id:"fixture-id", civil_id:"secret-fixture-person-id" }, admin:role === "admin", view:"datacenter", privateData:"fixture-private-text" },
    URL:{ createObjectURL(blob){ downloads.push(blob); return "blob:fixture"; }, revokeObjectURL(){} }, Blob,
    toast:text=>toasts.push(text), setTimeout(){},
    sb:{rpc:function(name, args){ calls.push({name, args}); return rpc?.() || Promise.resolve({data:{at:"2026-12-20T07:00:00Z",data:{khatibs:[{civil_id:"fixture-id-retained-only-in-backup"}]}}}); }},
    document:{ scripts:(scripts || ["app.js?v=abcdef1234"]).map(x=>({getAttribute:()=>x})), addEventListener(type, listener){ ctx.listener = listener; }, createElement(){ return {click(){},remove(){}}; }, body:{appendChild(){}} },
    navigator:{online:true, onLine:true, serviceWorker:{}, userAgent:"fixture-full-user-agent"},
    bk342Name:(_, ext)=>"backup."+ext, go(){}
  });
  vm.runInContext(src, ctx);
  const button = { disabled:false, setAttribute(){}, removeAttribute(){} };
  return { ctx, downloads, calls, toasts, button, run:expr=>vm.runInContext(expr, ctx), click(name){ ctx.listener({target:{closest(){return {...button,hasAttribute:k=>k === name};}}}); } };
}
test("برمجيات التشخيص لا تقرأ سجلات الحساب وتصدّر JSON يشير إلى الإصدار", async()=>{
  const f=fake();
  assert.match(f.run("vDataCenter()"),/تنزيل حزمة التشخيص/);
  f.click("data-dc-diagnose");
  assert.equal(f.calls.length,0);
  assert.equal(f.downloads.length,1);
  const body=await f.downloads[0].text();
  assert.doesNotMatch(body,/fixture|civil_id|privateData|full-user-agent/);
  const result=JSON.parse(body);
  assert.equal(result.release.build_id,"abcdef1234");
  assert.equal(result.privacy.synthetic_examples_only,true);
  assert.equal(result.examples.permits[0].activity_id,result.examples.activities[0].record_id);
  assert.equal(fake("admin","all",null,["https://outside.invalid/app.js?v=aaaaaaaaaa"]).run("dcBuildInfo()"),null);
});
test("النسخة الداخلية تتطلب المدير بقسم all وتحافظ على رفض الخادم",async()=>{
  for (const [role,dept] of [["viewer","all"],["editor","all"],["admin","com_m"]]) {
    const f=fake(role,dept); await f.ctx.dcLatestBackup(f.button);
    assert.equal(f.calls.length,0);
    assert.doesNotMatch(f.run("vDataCenter()"),/data-dc-backup/);
  }
  const denied=fake("admin","all",()=>Promise.resolve({error:{code:"42501"}}));
  await denied.ctx.dcLatestBackup(denied.button);
  assert.equal(denied.downloads.length,0);
  assert.equal(denied.calls.length,1);
  assert.equal(denied.calls[0].name,"backup_get");
  assert.equal(denied.calls[0].args.p_id,null);
  const allowed=fake();
  await allowed.ctx.dcLatestBackup(allowed.button);
  const body=JSON.parse(await allowed.downloads[0].text());
  assert.equal(body.data.khatibs[0].civil_id,"fixture-id-retained-only-in-backup");
  assert.equal(body.at,"2026-12-20T07:00:00Z");
  assert.equal(body.counts.khatibs,1);
});
test("التشخيص لكل موظف مفعّل ولا يكشف صلاحية النسخة الداخلية", async()=>{
  for (const [role,dept] of [["viewer","com_m"],["editor","com_w"],["admin","daw_w"],["admin","all"]]) {
    const f=fake(role,dept);
    assert.match(f.run("vDataCenter()"),/data-dc-diagnose/);
    f.click("data-dc-diagnose");
    assert.equal(f.downloads.length,1);
    assert.equal(f.calls.length,0);
    assert.doesNotMatch(await f.downloads[0].text(),/fixture|civil_id|privateData/);
  }
  for (const person of [null,{id:"inactive",role:"admin",dept:"all",active:false}]) {
    const f=fake(); f.ctx.S.me=person;
    assert.doesNotMatch(f.run("vDataCenter()"),/data-dc-diagnose/);
    f.click("data-dc-diagnose"); await f.ctx.dcLatestBackup(f.button);
    assert.equal(f.downloads.length,0);
    assert.equal(f.calls.length,0);
  }
});
test("البيانات ظاهرة في قائمة العمل للجميع وليست ضمن الإدارة",()=>{
  const build=load("src/base/index.html"), nav=load("src/modules/add230.js"), compact=load("src/modules/add284.js");
  assert.match(build,/datacenter:vDataCenter/);
  assert.match(build,/data-nav="datacenter">/);
  assert.doesNotMatch(build,/data-nav="datacenter" class="admin-only"/);
  assert.match(nav,/"work", "العمل اليومي", [^\n]+"datacenter"/);
  assert.match(compact,/work:\[[^\]]+"datacenter"/);
});
