/* Synthetic new-activity form in the real portal. No data sent outside this test. */
const {chromium}=require(process.env.PW||"/opt/npm-tools/node_modules/playwright");
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict");
const R=path.resolve(__dirname,"../.."), A="abababababababababababababababab";
const types={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css"};
(async()=>{
 const srv=http.createServer((q,r)=>{const f=path.join(R,new URL(q.url,"http://localhost").pathname);fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{"Content-Type":types[path.extname(f)]||"application/octet-stream"});r.end(b)})}).listen(0);
 await new Promise(r=>srv.on("listening",r)); const base="http://127.0.0.1:"+srv.address().port;
 const b=await chromium.launch(process.env.CHROMIUM_EXEC?{executablePath:process.env.CHROMIUM_EXEC}:{});
 try { for(const [width,lang] of [[390,"ar"],[1440,"en"]]){
  const ctx=await b.newContext({ bypassCSP:true, viewport:{width,height:850},serviceWorkers:"block"});
  const p=await ctx.newPage(), errors=[], submitted=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.addInitScript(l=>{localStorage.setItem("pc-tg1","1");localStorage.setItem("pc-tg2","1");localStorage.setItem("pc-lang",l)},lang);
  await ctx.route(u=>u.origin!==base,async r=>{
    const fn=r.request().url().split("/rpc/")[1];
    if(!fn)return r.fulfill({status:200,contentType:r.request().resourceType()==="stylesheet"?"text/css":"text/javascript",body:""});
    let data=[];
    if(fn==="portal_me")data={ok:true,comm:"جالية تجريبية",dept:"com_m",me:{name:"منسق اصطناعي",role:"منسق"},approvals:[],requests:[],acts:[],accounts:[],permits:[],mosques:[
      {id:"test-one",name:"مسجد حولي للاختبار",area:"الرميثية",gov:"حولي"},
      {id:"test-two",name:"مسجد آخر للاختبار",area:"الفروانية",gov:"الفروانية"}
    ]};
    if(fn==="portal_me_submit"){submitted.push(r.request().postDataJSON().p);data={no:17}}
    await r.fulfill({status:200,contentType:"application/json",body:JSON.stringify(data)});
  });
  await p.goto(base+"/portal.html#s="+A);
  await p.waitForFunction(()=>I?.ok===true);
  await p.evaluate(()=>{document.getElementById("tg")?.remove();tab="new";kind="جديد";acts=[{mosRaw:"مسجد آخر للاختبار",gov:"الفروانية",time:"بعد صلاة العشاء"}];draw()});
  const gov=p.locator('select[data-i="0"][data-k="gov"]'),time=p.locator('select[data-i="0"][data-k="time"]'),note=p.locator("#haw-note-0");
  const option=v=>time.locator('option[value="'+v+'"]');
  assert.equal(await option("بعد صلاة العشاء").evaluate(o=>o.disabled),false);
  await gov.selectOption("حولي");
  assert.equal(await option("بعد صلاة العشاء").evaluate(o=>o.disabled),true);
  for(const slot of ["بعد صلاة العصر","بعد صلاة المغرب","بين المغرب والعشاء"]) assert.equal(await option(slot).evaluate(o=>o.disabled),false);
  assert.equal(await note.isVisible(),true);
  assert.match(await note.innerText(),lang==="ar"?/موقوفة مؤقتًا/:/temporarily paused/);
  // A previously picked value cannot be submitted even through the attachment shortcut.
  await p.evaluate(()=>{FILES=[{path:"synthetic/test.pdf",t:"application/pdf"}];document.querySelector('form[data-form="req"]').dispatchEvent(new Event("submit",{cancelable:true,bubbles:true}));});
  await p.waitForFunction(()=>!document.querySelector("#er").hidden);
  assert.equal(submitted.length,0);
  await gov.selectOption("الفروانية");
  assert.equal(await option("بعد صلاة العشاء").evaluate(o=>o.disabled),false);
  assert.equal(await time.inputValue(),"بعد صلاة العشاء");
  const m=p.locator('input[data-i="0"][data-k="mosRaw"]');
  await m.fill("مسجد حولي للاختبار");assert.equal(await option("بعد صلاة العشاء").evaluate(o=>o.disabled),true);
  await p.click('[data-kind="نشاط غير مسجل"]');assert.equal(await option("بعد صلاة العشاء").evaluate(o=>o.disabled),false);
  assert.deepEqual(errors,[]);await ctx.close();
 }}finally{await b.close();srv.close()}
 console.log("PASS Hawalli-only new request, older draft/PDF guard, alternative slots, Farwaniya and prior-registration flow");
})().catch(e=>{console.error(e);process.exit(1)});
