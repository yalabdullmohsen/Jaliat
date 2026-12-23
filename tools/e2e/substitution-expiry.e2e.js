// Synthetic portal account, no real submissions. PW=/path/to/playwright CHROMIUM_EXEC=/path/to/chromium node tools/e2e/substitution-expiry.e2e.js
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const fs = require("node:fs"), path = require("node:path"), http = require("node:http"), assert = require("node:assert/strict");
const R = path.join(__dirname,"..","..");
const A="abababababababababababababababab", B="cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd";
const T={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css"};
(async()=>{
 const srv=http.createServer((q,r)=>{
  const f=path.join(R,new URL(q.url,"http://localhost").pathname);
  if(!f.startsWith(R+path.sep)){r.writeHead(404);return r.end()}
  fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{"Content-Type":T[path.extname(f)]||"application/octet-stream"});r.end(b)});
 }).listen(0);
 await new Promise(resolve=>srv.on("listening",resolve));
 const url="http://127.0.0.1:"+srv.address().port;
 const browser=await chromium.launch(process.env.CHROMIUM_EXEC?{executablePath:process.env.CHROMIUM_EXEC}:{});
 try{
  for(const [width,lang] of [[390,"ar"],[1440,"en"]]){
   const ctx=await browser.newContext({ bypassCSP:true, viewport:{width,height:850},serviceWorkers:"block"});
   const p=await ctx.newPage(), errors=[], calls=[];
   p.on("pageerror",e=>errors.push(e.message));
   await p.addInitScript(l=>{localStorage.setItem("pc-tg1","1");localStorage.setItem("pc-tg2","1");localStorage.setItem("pc-lang",l)},lang);
   await ctx.route(u=>u.origin!==url,async r=>{
    const fn=r.request().url().split("/rpc/")[1];
    if(!fn)return r.fulfill({status:200,contentType:r.request().resourceType()==="stylesheet"?"text/css":"text/javascript",body:""});
    const s=r.request().postDataJSON()?.p_s;
    let data=[];
    if(fn==="portal_me") data={ok:true,comm:"جالية تجريبية",dept:"com_m",me:{name:s===A?"منسق أول":"منسق ثانٍ",role:"منسق"},requests:[],approvals:[],acts:[],permits:[],accounts:[]};
    if(fn==="portal_me_substitution_expiry"){
     calls.push(s);
     data=s===A?[{no:99,expires_on:"2026-12-25",scheduled_count:2}]:[];
    }
    if(fn==="portal_me_topic") data=null;
    await r.fulfill({status:200,contentType:"application/json",body:JSON.stringify(data)});
   });
   await p.goto(url+"/portal.html#s="+A);
   const slot=p.locator("#portal-expiry-notices"), title=lang==="ar"?"انتهت مدة استبدال الخطيب":"The substitute preacher’s assignment has ended";
   await slot.getByText(title,{exact:true}).waitFor({timeout:8000});
   assert.match(await slot.innerText(),/99/);
   assert.match(await slot.innerText(),lang==="ar"?/عدد الخطب المجدولة: [2٢]/:/Scheduled sermons: 2/);
   await p.evaluate(()=>{document.getElementById("tg")?.remove();tab="msg";sub.msg="ask";draw()});
   await slot.getByText(title,{exact:true}).waitFor({timeout:8000});
   assert.equal(calls.filter(s=>s===A).length,1,"shares one lookup across Home and Messages");
   await Promise.all([
    p.waitForResponse(res=>res.url().endsWith("/rpc/portal_me_substitution_expiry")&&res.request().postDataJSON().p_s===B),
    p.evaluate(t=>enter(t),B)
   ]);
   await p.waitForFunction(()=>document.querySelector("#cm").textContent.includes("منسق ثانٍ"));
   assert.equal(await slot.innerText(),"","another coordinator in the same community has no notice");
   assert.deepEqual(errors,[]);
   await ctx.close();
  }
  console.log("PASS substitution expiry notices: mobile Arabic and desktop English, Home/Messages, same-community account switch");
 }finally{await browser.close();srv.close()}
})().catch(e=>{console.error(e);process.exit(1)});
