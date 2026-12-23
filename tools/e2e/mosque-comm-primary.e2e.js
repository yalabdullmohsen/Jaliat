/* Catalogue link workflow on the real staff drawer and coordinator Home. Synthetic data only. */
const path=require("node:path"),http=require("node:http"),fs=require("node:fs"),assert=require("node:assert/strict");
const {chromium}=require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT=path.resolve(__dirname,"../.."), x="abababababababababababababababab", y="cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd";
const seed=()=>{
  const D=window.__DB, d="com_m";
  for(const r of D.refs){
    if(r.id==="mosques")r.data.list=[{id:"mos-a",name:"مسجد اختبار المدنية",area:"القبلة",gov:"العاصمة"}];
    if(r.id==="comms")r.data.list=[{name:"جالية أولى"},{name:"جالية ثانية"},{name:"جالية معلقة",pending:true}];
  }
  D.acts=[{id:"act-original",dept:d,data:{comm:"جالية أولى",mosque:"mos-a"}}];
  D.khatibs=[{id:"kh-original",dept:d,data:{mosque:"مسجد اختبار المدنية",pri:"خطيب تجريبي",comm:"جالية أولى"}}];
  let seq=1;
  D.links={id:"mos-a",comm:"جالية أولى",rev:"synthetic-1"};
  D.rpcFns={...D.rpcFns,mosque_comm_list:()=>[JSON.parse(JSON.stringify(D.links))],mosque_comm_set(a){
    if(a.p_mosque!=="mos-a"||a.p_expected!==D.links.rev)return {code:"40001",message:"synthetic version conflict"};
    D.links={id:a.p_mosque,comm:a.p_comm,rev:"synthetic-"+(++seq)};
    return JSON.parse(JSON.stringify(D.links));
  }};
};
(async()=>{
  const types={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css"};
  const srv=http.createServer((q,r)=>{const src=path.join(ROOT,new URL(q.url,"http://localhost/").pathname);fs.readFile(src,(e,data)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{"Content-Type":types[path.extname(src)]||"application/octet-stream"});r.end(data);});}).listen(0);
  await new Promise(r=>srv.on("listening",r));const base="http://127.0.0.1:"+srv.address().port;
  const b=await chromium.launch(process.env.CHROMIUM_EXEC?{executablePath:process.env.CHROMIUM_EXEC}:{});
  try{ for (const [width,lang] of [[390,"ar"],[1440,"en"]]){
    const ctx=await b.newContext({ bypassCSP:true, viewport:{width,height:850},locale:"ar",timezoneId:"Asia/Kuwait",serviceWorkers:"block"});
    await ctx.route(u=>!u.href.startsWith(base),r=>{
      const fn=r.request().url().split("/rpc/")[1];
      if(!fn)return r.fulfill({status:200,contentType:/\.css|fonts\.g/.test(r.request().url())?"text/css":"text/javascript",body:""});
      const s=r.request().postDataJSON()?.p_s;
      let data=[];
      if(fn==="portal_me") data={ok:true,dept:"com_m",comm:s===x?"جالية ثانية":"جالية أولى",me:{name:"منسق تجريبي",role:"منسق"},approvals:[],requests:[],acts:[],permits:[],accounts:[]};
      if(fn==="portal_me_mosque_affiliations"&&s===x)data=[{id:"mos-a",name:"مسجد اختبار المدنية",area:"القبلة"}];
      return r.fulfill({status:200,contentType:"application/json",body:JSON.stringify(data)});
    });
    await ctx.addInitScript(l=>{if(location.pathname==="/portal.html"){localStorage.setItem("pc-tg1","1");localStorage.setItem("pc-tg2","1");localStorage.setItem("pc-lang",l);return;}localStorage.setItem("uid","u1");localStorage.setItem("vd","com_m");localStorage.setItem("start91:u1","1");sessionStorage.setItem("sri-retry","1");},lang);
    await ctx.addInitScript({path:path.join(__dirname,"seed.js")});await ctx.addInitScript(seed);await ctx.addInitScript({path:path.join(__dirname,"fake.js")});
    const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
    await p.goto(base+"/index.html");await p.waitForFunction(()=>typeof S==="object"&&S.me&&S.mosques.some(x=>x.id==="mos-a"),null,{timeout:20000});
    await p.evaluate(()=>{document.getElementById("tg")?.remove();go("mosques");});
    const card=p.locator('.mq-card[data-open="mos:mos-a"]');
    await card.getByText("الجالية الرئيسية: جالية أولى",{exact:true}).waitFor();
    await card.click();
    const sel=p.getByRole("combobox",{name:"الجالية الرئيسية للمسجد"});
    assert.equal(await sel.inputValue(),"جالية أولى");
    assert.equal(await sel.locator('option[value="جالية معلقة"]').count(),0);
    await sel.selectOption("جالية ثانية");
    await p.getByRole("button",{name:"حفظ ربط الجالية",exact:true}).click();
    await card.getByText("الجالية الرئيسية: جالية ثانية",{exact:true}).waitFor();
    assert.deepEqual(await p.evaluate(()=>[__DB.acts[0].data.comm,__DB.khatibs[0].data.comm]),["جالية أولى","جالية أولى"]);
    await p.evaluate(()=>{closeDrawer();S.comm="جالية ثانية";go("comm");});
    await p.locator("[data-mc361-list]").getByText(/مسجد اختبار المدنية/).waitFor();
    await p.evaluate(()=>p360Open("mos","mos-a"));
    await p.locator("[data-mc361-profile]").getByText("الجالية الرئيسية: جالية ثانية",{exact:true}).waitFor();
    const portal=await ctx.newPage(),perr=[];portal.on("pageerror",e=>perr.push(e.message));
    await portal.goto(base+"/portal.html#s="+x);
    const own=portal.locator("#portal-affiliated-mosques");
    const title=lang==="ar"?"المساجد المرتبطة بجاليتك":"Mosques linked to your community";
    await own.getByText(title,{exact:false}).waitFor({timeout:10000});
    await own.locator("summary").click();await own.getByText("مسجد اختبار المدنية",{exact:true}).waitFor();
    await Promise.all([portal.waitForResponse(z=>z.url().endsWith("/rpc/portal_me_mosque_affiliations")&&z.request().postDataJSON().p_s===y),portal.evaluate(t=>enter(t),y)]);
    await portal.waitForFunction(()=>document.querySelector("#cm").textContent.includes("جالية أولى"));
    assert.equal(await own.innerText(),"");
    assert.deepEqual(errors,[]); assert.deepEqual(perr,[]);
    await ctx.close();
  }}finally{await b.close();srv.close()}
  console.log("PASS mosque community 390/1440: stable link, staff profile/cards, existing records preserved, portal isolation");
})().catch(e=>{console.error(e);process.exit(1)});
