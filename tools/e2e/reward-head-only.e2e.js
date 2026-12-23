/* Staff rewards page; fake authorizing server and synthetic data only. No financial writes. */
const path=require("node:path"),http=require("node:http"),fs=require("node:fs"),assert=require("node:assert/strict");
const {chromium}=require(process.env.PW||"/opt/npm-tools/node_modules/playwright");
const R=path.resolve(__dirname,"../.."), types={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css"};
(async()=>{
 const srv=http.createServer((q,r)=>{const f=path.join(R,new URL(q.url,"http://localhost").pathname);fs.readFile(f,(err,s)=>{if(err){r.writeHead(404);return r.end()}r.writeHead(200,{"Content-Type":types[path.extname(f)]||"application/octet-stream"});r.end(s)})}).listen(0);
 await new Promise(r=>srv.on("listening",r));const url="http://127.0.0.1:"+srv.address().port;
 const b=await chromium.launch(process.env.CHROMIUM_EXEC?{executablePath:process.env.CHROMIUM_EXEC}:{});
 try{for(const [width,uid,head] of [[390,"u7",false],[390,"u5",false],[1440,"u6",true],[1440,"u1",true]]){
  const ctx=await b.newContext({ bypassCSP:true, viewport:{width,height:825},serviceWorkers:"block"});
  await ctx.route(u=>u.origin!==url,r=>r.fulfill({status:200,contentType:/\.css|fonts\.g/.test(r.request().url())?"text/css":"text/javascript",body:""}));
  await ctx.addInitScript(id=>{localStorage.setItem("uid",id);localStorage.setItem("vd","com_m");localStorage.setItem("start91:"+id,"1");sessionStorage.setItem("sri-retry","1");},uid);
  await ctx.addInitScript({path:path.join(__dirname,"seed.js")});
  /* الصفة من reward_can_approve الوهمية في fake.js بقاعدة الخادم: مدير قسم عادي (u7) وموظف (u5) لا يعتمدان، ورئيس القسم (u6) ومدير النظام (u1) يعتمدان */
  await ctx.addInitScript(()=>{const D=window.__DB,P=(id,username,name)=>({id,username,name,role:"admin",dept:"com_m",active:true,title:""});D.profiles.push(P("u6","fayez","رئيس قسم تجريبي"),P("u7","mgr","مدير تجريبي"));D.reward_approvals=[{id:1,month:"2026-10",v:1,rows:[]}];});
  await ctx.addInitScript({path:path.join(__dirname,"fake.js")});
  const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto(url+"/index.html");await p.waitForFunction(()=>typeof S==="object"&&S.me,null,{timeout:20000});
  await p.evaluate(()=>{document.getElementById("tg")?.remove();SR.y=2026;SR.m=10;SR.tab="sheet";go("rewards");});
  if(head){
   await p.getByRole("button",{name:"اعتماد وإقفال الكشف",exact:true}).waitFor({timeout:20000});
   await p.evaluate(()=>{SR.y=2026;SR.m=9;render()});
   await p.locator("[data-aprclosed]").waitFor();
   assert.equal(await p.locator("[data-rhapprove]").count(),0);
  }else{
   await p.locator("[data-aprreview]").waitFor({timeout:20000});
   assert.equal(await p.locator("[data-rhapprove]").count(),0);
  }
  const approval=p.locator(".sr-sign");
  await approval.waitFor();
  /* خانتا توقيع لا أكثر: الإعداد للموظف، والاعتماد الواحد لرئيس القسم أو مدير النظام (قرار 20/12/2026، add55) */
  assert.deepEqual((await approval.innerText()).split("\n").map(x=>x.trim()).filter(Boolean),["إعداد الموظف","اعتماد رئيس القسم أو مدير النظام"]);
  assert.equal(await p.evaluate(()=>__DB.calls.filter(x=>x[0]==="rpc"&&x[1]==="reward_approve").length),0);
  assert.deepEqual(errors,[]);
  await ctx.close();
 }}finally{await b.close();srv.close()}
 console.log("PASS reward head UI: generic admin and editor denied, head and system admin allowed on open month only, printed signatures, no financial writes");
})().catch(e=>{console.error(e);process.exit(1)});
