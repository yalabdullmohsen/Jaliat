/* Actual portal notification UI, synthetic coordinator sessions and published circular only. */
const {chromium}=require(process.env.PW||"/opt/npm-tools/node_modules/playwright");
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict");
const R=path.resolve(__dirname,"../.."), A="abababababababababababababababab", B="cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd";
const id="11111111-1111-4111-8111-111111111111", title="تعميم اصطناعي للاختبار", at="2026-12-20T01:00:00Z";
const types={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css"};
(async()=>{
 const srv=http.createServer((q,r)=>{const f=path.join(R,new URL(q.url,"http://localhost").pathname);fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{"Content-Type":types[path.extname(f)]||"application/octet-stream"});r.end(b)})}).listen(0);
 await new Promise(r=>srv.on("listening",r));const base="http://127.0.0.1:"+srv.address().port;
 const b=await chromium.launch(process.env.CHROMIUM_EXEC?{executablePath:process.env.CHROMIUM_EXEC}:{});
 try { for(const [width,lang] of [[390,"ar"],[1440,"en"]]){
  const ctx=await b.newContext({ bypassCSP:true, viewport:{width,height:850},serviceWorkers:"block"});
  const p=await ctx.newPage(), errors=[], acknowledged=[]; let unread=true;
  p.on("pageerror",e=>errors.push(e.message));
  await p.addInitScript(l=>{localStorage.setItem("pc-tg1","1");localStorage.setItem("pc-tg2","1");localStorage.setItem("pc-lang",l)},lang);
  await ctx.route(u=>u.origin!==base,async r=>{
    const fn=r.request().url().split("/rpc/")[1];
    if(!fn)return r.fulfill({status:200,contentType:r.request().resourceType()==="stylesheet"?"text/css":"text/javascript",body:""});
    const args=r.request().postDataJSON()||{}, s=args.p_s; let data=[];
    if(fn==="portal_me") data={ok:true,comm:"جالية تجريبية",dept:s===A?"com_m":"com_w",me:{name:s===A?"منسق أول":"منسق ثانٍ",role:"منسق"},requests:[],approvals:[],acts:[],permits:[],accounts:[],circulars:s===A?[{no:12,kind:"تعميم",title,at,body:"نص التعميم الاصطناعي"}]:[]};
    if(fn==="portal_me_circular_alerts")data=s===A&&unread?[{id,no:12,title,at}]:[];
    if(fn==="portal_circular_alert_read"){acknowledged.push([s,args.p_id]);data=acknowledged.length>1;if(data)unread=false}
    await r.fulfill({status:200,contentType:"application/json",body:JSON.stringify(data)});
  });
  await p.goto(base+"/portal.html#s="+A);
  const slot=p.locator("#portal-circular-alerts");
  await slot.getByText(title,{exact:true}).waitFor({timeout:10000});
  assert.match(await slot.innerText(),lang==="ar"?/غير المقروءة/:/Unread circular alerts/);
  assert.equal(acknowledged.length,0);
  await p.evaluate(()=>{location.hash="#msg/circ"});
  await p.getByText("نص التعميم الاصطناعي",{exact:true}).waitFor();
  const read=slot.locator("[data-circ-read]"); await read.waitFor(); assert.equal(acknowledged.length,0);
  await read.click(); await read.waitFor();
  assert.equal(await read.count(),1);
  await read.click(); await read.waitFor({state:"detached"});
  assert.deepEqual(acknowledged,[[A,id],[A,id]]);
  unread=true;
  await p.evaluate(t=>enter(t),B);
  await p.waitForFunction(()=>document.querySelector("#cm").textContent.includes("منسق ثانٍ"));
  await p.evaluate(()=>{tab="msg";sub.msg="circ";draw()});
  assert.equal(await p.getByText(title,{exact:true}).count(),0);
  assert.deepEqual(errors,[]);await ctx.close();
 }}finally{await b.close();srv.close()}
 console.log("PASS portal circular alert + deep link + explicit acknowledgement + account isolation");
})().catch(e=>{console.error(e);process.exit(1)});
