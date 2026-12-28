/* v786: صفحة «حلقات التحفيظ»، وحسم التعارض («المسجد يتسع» و«مسجدان مختلفان») فلا يعود. بيانات اصطناعية */
const path=require("node:path"),http=require("node:http"),fs=require("node:fs"),assert=require("node:assert/strict");
const {chromium}=require(process.env.PW || "/opt/npm-tools/node_modules/playwright"); const ROOT=path.resolve(__dirname,"../.."), SHOT=process.env.SHOTS||"/tmp/halaqat-shots"; fs.mkdirSync(SHOT,{recursive:true});
(async()=>{
  const types={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css",".woff2":"font/woff2"};
  const srv=http.createServer((q,r)=>fs.readFile(path.join(ROOT,new URL(q.url,"http://localhost/").pathname),(e,d)=>{ if(e){r.writeHead(404);return r.end();} r.writeHead(200,{"Content-Type":types[path.extname(new URL(q.url,"http://x/").pathname)]||"application/octet-stream"}); r.end(d); })).listen(0);
  await new Promise(r=>srv.on("listening",r)); const base=`http://127.0.0.1:${srv.address().port}`, b=await chromium.launch();
  try{ for(const width of [390,1280]){
    const ctx=await b.newContext({bypassCSP:true,viewport:{width,height:900},locale:"ar",timezoneId:"Asia/Kuwait",serviceWorkers:"block"});
    await ctx.route(u=>!u.href.startsWith(base),rt=>rt.fulfill({status:200,contentType:/\.css|fonts\.g/.test(rt.request().url())?"text/css":"text/javascript",body:""}));
    await ctx.addInitScript(()=>{localStorage.setItem("uid","u1");localStorage.setItem("vd","com_m");sessionStorage.setItem("sri-retry","1");});
    for(const f of ["seed.js","fake.js"]) await ctx.addInitScript({path:path.join(__dirname,f)});
    const p=await ctx.newPage(),errors=[]; p.on("pageerror",e=>errors.push(e.message)); await p.goto(base+"/index.html");
    await p.waitForFunction(()=>typeof S==="object"&&S.me&&S.got.size>=7,null,{timeout:20000});
    await p.evaluate(()=>{ document.getElementById("tg")?.remove(); const A=(id,n,o)=>S.acts.set(id,{n,type:"درس ديني",title:"درس ديني",status:"مجدول",days:[5],time:"بعد صلاة المغرب",start:"2026-01-01",end:addDays(TODAY,200),lect:"محاضر "+n,...o});
      S.mosques=[{id:"q1",name:"سالم التجريبي",area:"منطقة أولى",gov:"الفروانية"},{id:"q2",name:"سالم أحمد التجريبي",area:"منطقة أولى",gov:"الفروانية"}]; S.acts.clear();
      A("h1",1,{title:"حلقة تحفيظ القرآن الكريم",mosque:"q1",comm:"جالية أ",days:[1]}); A("h2",2,{title:"حلقة تحفيظ القرآن الكريم",mosque:"q2",comm:"جالية ب",days:[2],status:"ملغى"}); A("x1",3,{mosque:"q1",comm:"جالية أ"}); A("x2",4,{mosque:"q2",comm:"جالية ب"});
      S.permits=[]; S.wq=[{id:"w1",no:"0000-0001",dir:"out",kind:"طلب",subj:"طلب إقامة حلقات تحفيظ القرآن الكريم",doc_date:"01/12/2026",body:"",refs:[]}]; derive(); go("halaqat"); });
    assert.equal(await p.textContent("#title"),"حلقات التحفيظ"); assert.equal(await p.locator('#nav [data-nav="halaqat"]').count(),1);
    assert.equal(await p.locator('#view [data-open^="act:"]').count(),1); assert.match(await p.locator('#view [data-open="act:h1"]').innerText(),/بلا تصريح/); assert.match(await p.locator('#view [data-open="wq:w1"]').innerText(),/بانتظار الرد/);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"تجاوز عرضي "+width); await p.screenshot({path:`${SHOT}/halaqat-${width}.png`});
    await p.click('[data-avst="hlq:off"]'); assert.equal(await p.locator('#view [data-open="act:h2"]').count(),1);
    await p.click("[data-hlqnew]"); assert.equal(await p.inputValue("#f-title"),"حلقة تحفيظ القرآن الكريم"); await p.evaluate(()=>closeDrawer());
    assert.equal(await p.evaluate(()=>cfPairs().length),1); await p.evaluate(()=>actForm("x1")); await p.locator('[data-cfok*="مسجدان مختلفان"]').first().waitFor(); await p.locator('[data-cfok]').first().scrollIntoViewIfNeeded(); await p.screenshot({path:`${SHOT}/cf-${width}.png`});
    await p.evaluate(()=>{ T.put=async(t,id,v)=>{ S.acts.set(id,v); derive(); }; }); await p.locator('[data-cfok*="مسجدان مختلفان"]').first().click(); await p.waitForFunction(()=>cfPairs().length===0);
    await p.evaluate(()=>{ const a=S.acts.get("x2"); S.acts.set("x2",{...a,days:[5,6]}); derive(); }); assert.equal(await p.evaluate(()=>cfPairs().length),1,"تغيّر اليوم فلم يعد التعارض");
    await p.evaluate(()=>cfBulk()); await p.waitForTimeout(300); await p.screenshot({path:`${SHOT}/bulk-${width}.png`}); assert.equal(await p.locator("#drawer [data-cfok]").count(),1);
    assert.deepEqual(errors,[]); await ctx.close(); } console.log("PASS halaqat"); }
  finally{ await b.close(); srv.close(); }
})().catch(e=>{ console.error("FAIL",e.message||e); process.exit(1); });
