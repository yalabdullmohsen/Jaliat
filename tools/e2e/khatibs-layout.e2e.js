/* عرض الخطباء المختصر والمفصل والطباعة: بيانات اختبار اصطناعية. */
const path=require("node:path"),http=require("node:http"),fs=require("node:fs"),assert=require("node:assert/strict");
const {chromium}=require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT=path.resolve(__dirname,"../..");
const seed=()=>{
 const row=(id,data)=>({id,dept:"com_m",updated_at:"2026-12-20T08:00:00+00:00",updated_by:"u1",data});
 const d={comm:"جالية الاختبار",pri:"خطيب تجريبي أساسي",pph:"00000001",pid:"000000000001",bak:"خطيب تجريبي احتياط",bph:"00000002",bid:"000000000002",note:"ملاحظة تجريبية"};
 window.__DB.khatibs=[row("kh-a",{...d,mosque:"مسجد الاختبار الأول",gov:"العاصمة",area:"الشرق"}),row("kh-b",{...d,mosque:"مسجد الاختبار الثاني",gov:"الجهراء",area:"المطلاع",bak:""})];
};
(async()=>{
 const types={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css"};
 const srv=http.createServer((q,r)=>{const src=path.join(ROOT,new URL(q.url,"http://localhost/").pathname);fs.readFile(src,(e,data)=>{if(e){r.writeHead(404);return r.end();} r.writeHead(200,{"Content-Type":types[path.extname(src)]||"application/octet-stream"});r.end(data);});}).listen(0);
 await new Promise(r=>srv.on("listening",r)); const base="http://127.0.0.1:"+srv.address().port;
 const b=await chromium.launch(process.env.CHROMIUM_EXEC?{executablePath:process.env.CHROMIUM_EXEC}:{});
 try{for(const width of [390,1024,1440]){
  const ctx=await b.newContext({bypassCSP:true,viewport:{width,height:850},locale:"ar",timezoneId:"Asia/Kuwait",serviceWorkers:"block"});
  await ctx.route(u=>!u.href.startsWith(base),rt=>rt.fulfill({status:200,contentType:/\.css|fonts\.g/.test(rt.request().url())?"text/css":"text/javascript",body:""}));
  await ctx.addInitScript(()=>{localStorage.setItem("uid","u1");localStorage.setItem("vd","com_m");sessionStorage.setItem("sri-retry","1");});
  await ctx.addInitScript({path:path.join(__dirname,"seed.js")}); await ctx.addInitScript(seed); await ctx.addInitScript({path:path.join(__dirname,"fake.js")});
  const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto(base+"/index.html#khatibs");
  await p.waitForFunction(()=>typeof S==="object"&&S.me&&S.khatibs.has("kh-a"),null,{timeout:20000});
  await p.evaluate(()=>{document.getElementById("tg")?.remove();go("khatibs")});
  const t=p.locator(".kh-compact");
  await t.waitFor();assert.equal(await t.locator("tbody tr").count(),2);
  assert.equal(await t.locator("tbody tr").first().locator("[data-kh-pdf='8']").textContent(),"مسجد الاختبار الأول");
  assert.equal(await t.locator("thead th").count(),await p.evaluate(()=>S.canWrite?7:6));
  const before=await p.evaluate(()=>khPdfTable().rows);
  assert.equal(before[0].length,12);
  if(process.env.KH_SHOTS)await p.screenshot({path:process.env.KH_SHOTS+"/khatibs-"+width+".png"});
  await p.locator("[data-khdetail]").click();await p.locator(".kh-t:not(.kh-compact)").waitFor();
  assert.deepEqual(await p.evaluate(()=>khPdfTable().rows),before);
  await p.locator("[data-khdetail]").click();await t.waitFor();
  await p.locator("[data-kmiss]").click();assert.equal(await t.locator("tbody tr").count(),1);
  await p.locator("[data-kmiss]").click();assert.equal(await t.locator("tbody tr").count(),2);
  await p.locator("#kq").fill("مسجد الاختبار الأول");await p.waitForFunction(()=>document.querySelectorAll(".kh-compact tbody tr").length===1);
  await p.locator("[data-kclr]").click();assert.equal(await t.locator("tbody tr").count(),2);
  if(width>1100){await p.locator("[data-ksort='mosque']").click();await p.locator("[data-ksortreset]").click();}
  assert.deepEqual(await p.evaluate(()=>khPdfTable().rows),before);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  if(width>1100)assert.equal(await p.evaluate(()=>[...document.querySelectorAll(".kh-compact .kh-bc")].every(td=>[...td.querySelectorAll("button")].every(btn=>btn.getBoundingClientRect().left>=td.getBoundingClientRect().left-1&&btn.getBoundingClientRect().right<=td.getBoundingClientRect().right+1))),true);
  assert.deepEqual(errors,[]);
  await ctx.close();
 }}finally{await b.close();srv.close();}
 console.log("PASS khatibs-layout 390/1024/1440");
})().catch(e=>{console.error(e);process.exit(1)});
