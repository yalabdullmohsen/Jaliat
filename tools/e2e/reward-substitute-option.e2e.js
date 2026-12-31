/* اختبار نافذة اختيار الخطيب الفعلية. كل السجلات محلية اصطناعية ولا اتصال بالخادم. */
const path=require("node:path"),http=require("node:http"),fs=require("node:fs"),assert=require("node:assert/strict");
const {chromium}=require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT=path.resolve(__dirname,"../.."), dates=["2026-02-27","2026-03-06","2026-03-20"];
const seed=()=>{
  const db=window.__DB, dept="com_m", mosque="مسجد اختباري", comm="جالية اصطناعية";
  const format=n=>String(n).padStart(12,"0");
  db.khatibs=[{id:"kh-a",dept,data:{mosque,comm,pri:"الخطيب الأول",pid:format(1),bak:"الخطيب الثاني",bid:format(2)}}];
  db.requests=[{id:"rq-sub",dept,status:"معتمد",data:{src:"portal",kind:"استبدال خطيب",comm}}];
  db.khatib_swaps=["2026-02-27","2026-03-06","2026-03-20"].map((fri,i)=>({id:"swap-"+i,dept,req_id:"rq-sub",kh_id:"kh-a",fri,sub_name:"الخطيب الثالث",sub_cid:format(3)}));
  db.sermons=[];
  const rec=(id,khatib,proof)=>({id,dept,comm,mosque,fri:"2026-03-06",khatib,kind:"sermon",path:"portal/synthetic/"+id+".m4a",secs:82,proof});
  db.sermon_recs=[rec("audio-primary","الخطيب الأول",{uploaded:"2026-03-06",bytes:100000,civil:format(1)}),rec("audio-sub","الخطيب الثالث",{uploaded:"2026-03-06",bytes:101000,civil:format(3),ref:"nogeo"})];
};
(async()=>{
  const types={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css"};
  const srv=http.createServer((q,r)=>{const src=path.join(ROOT,new URL(q.url,"http://localhost/").pathname);fs.readFile(src,(e,data)=>{if(e){r.writeHead(404);return r.end();} r.writeHead(200,{"Content-Type":types[path.extname(src)]||"application/octet-stream"});r.end(data);});}).listen(0);
  await new Promise(r=>srv.on("listening",r)); const base=`http://127.0.0.1:${srv.address().port}`;
  const b=await chromium.launch(process.env.CHROMIUM_EXEC?{executablePath:process.env.CHROMIUM_EXEC}:{});
  try { for(const width of [390,1440]){
    const ctx=await b.newContext({ bypassCSP:true, viewport:{width,height:850},locale:"ar",timezoneId:"Asia/Kuwait",serviceWorkers:"block"});
    await ctx.route(u=>!u.href.startsWith(base),rt=>rt.fulfill({status:200,contentType:/\.css|fonts\.g/.test(rt.request().url())?"text/css":"text/javascript",body:""}));
    await ctx.addInitScript(()=>{localStorage.setItem("uid","u1");localStorage.setItem("vd","com_m");sessionStorage.setItem("sri-retry","1");});
    await ctx.addInitScript({path:path.join(__dirname,"seed.js")}); await ctx.addInitScript(seed); await ctx.addInitScript({path:path.join(__dirname,"fake.js")});
    const p=await ctx.newPage(), errors=[]; p.on("pageerror",e=>errors.push(e.message));
    await p.goto(base+"/index.html");
    await p.waitForFunction(()=>typeof S==="object"&&S.me&&S.khatibs.has("kh-a"),null,{timeout:20000});
    await p.evaluate(()=>{document.getElementById("tg")?.remove(); SR.y=2026;SR.m=2;go("rewards");});
    const key=dates[1]+"|kh-a", slot=p.locator(`.sr-grid [data-src="${key}"]`);
    await slot.waitFor(); assert.equal((await slot.innerText()).trim(),"—");
    await p.waitForFunction(()=>!SR_SUB.loading&&!SR_REC.loading&&SR_SUB.rows.size===2);
    assert.equal(await p.evaluate(()=>__DB.sermons.length),0);
    await slot.click();
    const pop=p.locator(".sr-pop");
    assert.match(await pop.locator('[data-srw="pri"]').innerText(),/الخطيب الأول.*سُجّل الصوت/s);
    assert.match(await pop.locator('[data-srw="bak"]').innerText(),/الخطيب الثاني.*لا يوجد تسجيل صوتي مطابق/s);
    const third=pop.locator('[data-srw="approved"]');
    assert.match(await third.innerText(),/الخطيب الثالث.*وصل التسجيل؛ يحتاج مراجعة/s);
    assert.match(await pop.innerText(),/2 من 3/); assert.match(await pop.innerText(),/انتهت المدة/);
    assert.equal(await p.evaluate(()=>__DB.sermons.length),0);
    /* المقترح: يقول هل سُجّلت، ولا يكتب شيئًا قبل الاعتماد، والإلغاء لا يكتب */
    const ask=pop.locator("[data-sr-ask]"); assert.match(await ask.innerText(),/سُجّلت هذه الخطبة[\s\S]*الخطيب الأول · الأساسي/); assert.match(await ask.innerText(),/وصل التسجيل، ويحتاج مراجعة/); assert.equal(await ask.locator("[data-srask]").count(),1,"ما يحتاج مراجعة لا يُعتمد بضغطة");
    if(process.env.SHOTS){require("node:fs").mkdirSync(process.env.SHOTS,{recursive:true});await p.waitForTimeout(300);await p.screenshot({path:`${process.env.SHOTS}/ask-${width}.png`});}
    await ask.locator(".srp-do [data-srpx]").first().click(); assert.equal(await pop.count(),0); assert.equal(await p.evaluate(()=>__DB.sermons.length),0);
    await slot.click(); await ask.locator('[data-srask="audio-primary"]').click(); await p.waitForFunction(()=>__DB.sermons.length===1);
    assert.deepEqual(await p.evaluate(()=>[__DB.sermons[0].who,__DB.sermons[0].name]),["pri","الخطيب الأول"]);
    await slot.click(); assert.match(await ask.innerText(),/سُجّلت واعتُمدت/); assert.equal(await ask.locator("[data-srask]").count(),0);
    await p.evaluate(()=>{__DB.sermons.length=0;SR.rows.clear();srPopClose();render();}); await slot.click();
    await p.keyboard.press("Escape");
    await p.locator('.sr-grid [data-src="2026-03-13|kh-a"]').click(); assert.match(await ask.innerText(),/لم تُسجَّل هذه الخطبة/); assert.equal(await ask.locator("[data-srask]").count(),0);
    await p.evaluate(()=>{SR_REC.data.push({id:"loose",fri:"2026-03-13",kh_id:null,mosque:"اسم آخر للمسجد",khatib:"الخطيب الأول",proof:{},path:"portal/a/b.m4a",secs:900,dept:"com_m"});srRefreshPopEvidence();}); assert.match(await ask.innerText(),/يوجد تسجيل لم تتأكد مطابقته/); await p.evaluate(()=>{SR_REC.data.pop();});
    await pop.getByText("لا يوجد بديل معتمد لهذه الجمعة.").waitFor();
    assert.equal(await pop.locator('[data-srw="approved"]').count(),0);
    await p.keyboard.press("Escape");
    await slot.click(); await third.click();
    await p.waitForFunction(()=>__DB.sermons.length===1);
    assert.deepEqual(await p.evaluate(()=>__DB.sermons.map(({fri,kh_id,who,name,src})=>[fri,kh_id,who,name,src])),[[dates[1],"kh-a","other","الخطيب الثالث",null]]);
    assert.deepEqual(errors,[]);
    await ctx.close();
  } } finally { await b.close(); srv.close(); }
  console.log("PASS reward-substitute-option 390/1440");
})().catch(e=>{ console.error(e);process.exit(1); });
