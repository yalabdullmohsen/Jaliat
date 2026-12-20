/* Staff rewards page; fake authorizing server and synthetic data only. No financial writes. */
const path=require("node:path"),http=require("node:http"),fs=require("node:fs"),assert=require("node:assert/strict");
const {chromium}=require(process.env.PW||"/opt/npm-tools/node_modules/playwright");
const R=path.resolve(__dirname,"../.."), types={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css"};
(async()=>{
 const srv=http.createServer((q,r)=>{const f=path.join(R,new URL(q.url,"http://localhost").pathname);fs.readFile(f,(err,s)=>{if(err){r.writeHead(404);return r.end()}r.writeHead(200,{"Content-Type":types[path.extname(f)]||"application/octet-stream"});r.end(s)})}).listen(0);
 await new Promise(r=>srv.on("listening",r));const url="http://127.0.0.1:"+srv.address().port;
 const b=await chromium.launch(process.env.CHROMIUM_EXEC?{executablePath:process.env.CHROMIUM_EXEC}:{});
 try{for(const [width,head] of [[390,false],[1440,true]]){
  const ctx=await b.newContext({viewport:{width,height:825},serviceWorkers:"block"});
  await ctx.route(u=>u.origin!==url,r=>r.fulfill({status:200,contentType:/\.css|fonts\.g/.test(r.request().url())?"text/css":"text/javascript",body:""}));
  await ctx.addInitScript(()=>{localStorage.setItem("uid","u1");localStorage.setItem("vd","com_m");localStorage.setItem("start91:u1","1");sessionStorage.setItem("sri-retry","1");});
  await ctx.addInitScript({path:path.join(__dirname,"seed.js")});
  await ctx.addInitScript(h=>{const D=window.__DB;D.rpcFns={...D.rpcFns,reward_can_approve:a=>h&&(!a.p_month||a.p_month==="2026-11")};},head);
  await ctx.addInitScript({path:path.join(__dirname,"fake.js")});
  const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto(url+"/index.html");await p.waitForFunction(()=>typeof S==="object"&&S.me,null,{timeout:20000});
  await p.evaluate(()=>{document.getElementById("tg")?.remove();SR.y=2026;SR.m=10;SR.tab="sheet";go("rewards");});
  if(head){
   await p.getByRole("button",{name:"اعتماد رئيس القسم وإقفال الكشف"}).waitFor({timeout:20000});
   await p.evaluate(()=>{SR.y=2026;SR.m=9;render()});
   await p.locator("[data-aprclosed]").waitFor();
   assert.equal(await p.locator("[data-rhapprove]").count(),0);
  }else{
   await p.locator("[data-aprreview]").waitFor({timeout:20000});
   assert.equal(await p.locator("[data-rhapprove]").count(),0);
  }
  const approval=p.locator(".sr-sign");
  await approval.waitFor();
  assert.match(await approval.innerText(),/اعتماد رئيس القسم/);
  assert.doesNotMatch(await approval.innerText(),/مدير|اعتماد الموظف/);
  assert.equal(await p.evaluate(()=>__DB.calls.filter(x=>x[0]==="rpc"&&x[1]==="reward_approve").length),0);
  assert.deepEqual(errors,[]);
  await ctx.close();
 }}finally{await b.close();srv.close()}
 console.log("PASS reward head UI: generic admin denied, allowed head/open month, printed signatures, no financial writes");
})().catch(e=>{console.error(e);process.exit(1)});
