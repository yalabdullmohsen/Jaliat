/* حفظ الرقم المدني من نموذج خطباء الجمعة الحقيقي. سجلات اصطناعية بالكامل. */
const path=require("node:path"),http=require("node:http"),fs=require("node:fs"),assert=require("node:assert/strict");
const {chromium}=require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT=path.resolve(__dirname,"../..");
const seed=()=>{
  const db=window.__DB, dept="com_m", civil="000000000001", name="خطيب تجريبي", comm="جالية الاختبار";
  const row=(id,mosque)=>({id,dept,updated_at:"2026-12-20T08:00:00.123456+00:00",updated_by:"u1",data:{n:1,mosque,comm,pri:name,pid:civil,bak:"",bid:""}});
  db.khatibs=[row("kh-a","مسجد اختباري"),row("kh-b","مسجد آخر للاختبار")];
  db.rpcFns={...db.rpcFns,kh_staff_save(args){
    if(db.failCivil)return {code:"23505",message:"sensitive fixture never shown"};
    const r=db.khatibs.find(x=>x.id===args.p_id);
    if(args.p_rev!==r.updated_at || args.p_bank.length!==0) return {code:"40001",message:"wrong synthetic transaction"};
    r.data=args.p_data; r.updated_at="2026-12-20T08:01:00.123456+00:00";
    db.khatibs[1].data.pid=r.data.pid; db.khatibs[1].updated_at=r.updated_at;
    return JSON.parse(JSON.stringify(r));
  }};
};
(async()=>{
  const types={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css"};
  const srv=http.createServer((q,r)=>{const src=path.join(ROOT,new URL(q.url,"http://localhost/").pathname);fs.readFile(src,(e,data)=>{if(e){r.writeHead(404);return r.end();} r.writeHead(200,{"Content-Type":types[path.extname(src)]||"application/octet-stream"});r.end(data);});}).listen(0);
  await new Promise(r=>srv.on("listening",r)); const base="http://127.0.0.1:"+srv.address().port;
  const b=await chromium.launch(process.env.CHROMIUM_EXEC?{executablePath:process.env.CHROMIUM_EXEC}:{});
  try { for(const width of [390,1440]){
    const ctx=await b.newContext({ bypassCSP:true, viewport:{width,height:850},locale:"ar",timezoneId:"Asia/Kuwait",serviceWorkers:"block"});
    await ctx.route(u=>!u.href.startsWith(base),rt=>rt.fulfill({status:200,contentType:/\.css|fonts\.g/.test(rt.request().url())?"text/css":"text/javascript",body:""}));
    await ctx.addInitScript(()=>{localStorage.setItem("uid","u1");localStorage.setItem("vd","com_m");localStorage.setItem("start91:u1","1");sessionStorage.setItem("sri-retry","1");});
    await ctx.addInitScript({path:path.join(__dirname,"seed.js")}); await ctx.addInitScript(seed); await ctx.addInitScript({path:path.join(__dirname,"fake.js")});
    const p=await ctx.newPage(), errors=[]; p.on("pageerror",e=>errors.push(e.message));
    await p.goto(base+"/index.html");
    await p.waitForFunction(()=>typeof S==="object"&&S.me&&S.khatibs.has("kh-a"),null,{timeout:20000});
    const open=async()=>{await p.evaluate(()=>{document.getElementById("tg")?.remove(); S.perms=[...new Set([...S.perms,"iban_edit"])]; RH.loaded=true; RH.kb.set(S.khatibs.get("kh-a").pid,{iban:"KW-SYNTHETIC-UNCHANGED",bank:"بنك تجريبي"}); khForm("kh-a");}); await p.locator("#kb-pi").waitFor(); };
    await open();
    assert.equal(await p.locator("#kb-pi").inputValue(),"KW-SYNTHETIC-UNCHANGED");
    const save=p.locator("#drawer [data-save]");
    await p.locator("#k-pid").fill("٠٠٠٠٠٠٠٠٠٠٠٢"); await save.click();
    await p.waitForFunction(()=>document.querySelector("#drawer").hidden);
    assert.equal(await p.evaluate(()=>S.khatibs.get("kh-a").pid),"000000000002");
    assert.equal(await p.evaluate(()=>S.khatibs.get("kh-b").pid),"000000000002");
    const reqs=()=>p.evaluate(()=>__DB.calls.filter(a=>a[0]==="rpc"&&["kh_staff_save","bank_upsert"].includes(a[1])));
    const sent=await reqs();
    assert.equal(sent.length,1); assert.equal(sent[0][1],"kh_staff_save");
    assert.deepEqual(sent[0][2].p_bank,[]); assert.equal(sent[0][2].p_rev,"2026-12-20T08:00:00.123456+00:00");
    await open(); await p.evaluate(()=>{__DB.failCivil=true;});
    await p.locator("#k-pid").fill("000000000003"); await save.click();
    await p.waitForFunction(()=>document.querySelector("#toast")?.textContent?.includes("مرتبط"));
    assert.equal(await p.locator("#drawer").isVisible(),true);
    assert.equal(await p.evaluate(()=>S.khatibs.get("kh-a").pid),"000000000002");
    assert.equal(await p.getByText("sensitive fixture never shown",{exact:true}).count(),0);
    assert.deepEqual(errors,[]);
    await ctx.close();
  }} finally { await b.close(); srv.close(); }
  console.log("PASS khatib-civil-save 390/1440");
})().catch(e=>{console.error(e);process.exit(1)});
