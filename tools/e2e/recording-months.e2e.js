/* Actual staff recording view: synthetic month, cross-month upload and kind filters. */
const path=require("node:path"),http=require("node:http"),fs=require("node:fs"),assert=require("node:assert/strict");
const {chromium}=require(process.env.PW||"/opt/npm-tools/node_modules/playwright");
const ROOT=path.resolve(__dirname,"../..");
const seed=()=>{
 const D=window.__DB, dept="com_m", comm="جالية تجريبية", mosque="مسجد تجريبي";
 const row=(id,fri,created_at,khatib,kind="sermon")=>({id,fri,created_at,khatib,kind,dept,comm,mosque,status:"done",secs:61,proof:{}});
 D.sermon_recs=[
  row("rec-current","2026-12-11","2026-12-11T11:00:00Z","خطيب ديسمبر"),
  row("rec-late","2026-11-27","2026-12-02T10:00:00Z","خطيب نوفمبر المرفوع لاحقًا"),
  row("rec-lesson","2026-11-21","2026-11-21T19:00:00Z","درس نوفمبر","lesson"),
  row("rec-old","2024-02-09","2024-02-09T10:00:00Z","خطيب فبراير القديم"),
  {...row("other-dept","2026-11-20","2026-11-20T10:00:00Z","تسجيل من قسم آخر"),dept:"com_w"}
 ];
};
(async()=>{
 const types={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css"};
 const srv=http.createServer((q,r)=>{const f=path.join(ROOT,new URL(q.url,"http://localhost").pathname);fs.readFile(f,(e,data)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{"Content-Type":types[path.extname(f)]||"application/octet-stream"});r.end(data)})}).listen(0);
 await new Promise(r=>srv.on("listening",r));const base="http://127.0.0.1:"+srv.address().port;
 const b=await chromium.launch(process.env.CHROMIUM_EXEC?{executablePath:process.env.CHROMIUM_EXEC}:{});
 try{for(const width of [390,1440]){
  const ctx=await b.newContext({ bypassCSP:true, viewport:{width,height:850},locale:"ar",timezoneId:"Asia/Kuwait",serviceWorkers:"block"});
  await ctx.route(u=>!u.href.startsWith(base),r=>r.fulfill({status:200,contentType:/\.css|fonts\.g/.test(r.request().url())?"text/css":"text/javascript",body:""}));
  await ctx.addInitScript(()=>{localStorage.setItem("uid","u1");localStorage.setItem("vd","com_m");sessionStorage.setItem("sri-retry","1");});
  await ctx.addInitScript({path:path.join(__dirname,"seed.js")});await ctx.addInitScript(seed);await ctx.addInitScript({path:path.join(__dirname,"fake.js")});
  const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto(base+"/index.html");await p.waitForFunction(()=>typeof S==="object"&&S.me,null,{timeout:20000});
  await p.evaluate(()=>{document.getElementById("tg")?.remove();go("sermrec");});
  const period=p.locator("#sr-month-filter"), card=id=>p.locator("#sra-"+id);
  await card("rec-current").waitFor();assert.equal(await period.inputValue(),"2026-12");
  assert.equal(await card("rec-late").count(),0);
  await period.selectOption("2026-11");await card("rec-late").waitFor();
  assert.equal(await card("rec-lesson").count(),1);assert.equal(await card("rec-current").count(),0);
  assert.equal(await card("other-dept").count(),0);
  await p.locator('[data-srtab="lesson"]').click();await card("rec-lesson").waitFor();assert.equal(await card("rec-late").count(),0);
  await p.locator('[data-srtab="all"]').click();await card("rec-late").waitFor();
  await p.locator("#sr-q").fill("المرفوع لاحقًا");await card("rec-lesson").waitFor({state:"detached"});assert.equal(await card("rec-late").count(),1);
  await p.locator("#sr-q").fill("");await period.selectOption("2024-02");await card("rec-old").waitFor();
  assert.equal(await card("rec-current").count(),0);
  await period.selectOption("2026-10");await p.getByText("لا توجد تسجيلات في الفترة المختارة.",{exact:true}).waitFor();
  /* من تبويب «التسجيلات» في البوابة، والرد متأخر كما في الواقع (31/12/2026: بقيت على «جارٍ تحميل» أبدًا) */
  await p.evaluate(()=>{Object.assign(SRM70,{scope:""});window.sbAll0=sbAll;sbAll=async(...a)=>{const r=await sbAll0(...a);if(a[0]==="sermon_recs")await new Promise(x=>setTimeout(x,700));return r};S.srecs=[];go("portal");});
  await p.locator('[data-pvt="srec"]').click();await p.locator(".pv-srec .loading").waitFor();await card("rec-current").waitFor({timeout:8000});assert.equal(await p.locator("#view .loading").count(),0,"البوابة لا تبقى على التحميل");
  /* تسجيل بتاريخ تالف لا يُسقط القائمة، وقراءة تفشل يظهر معها زر الإعادة */
  await p.evaluate(()=>{const r=S.srecs.find(x=>x.id==="rec-current");r.proof={started:"تالف"};r.secs=5;render();});assert.match(await p.locator(".pv-srec").innerText(),/تعذّر عرض بيانات هذا التسجيل/);
  await p.evaluate(()=>{sbAll=async()=>{throw Error("x")};Object.assign(SRM70,{scope:""});render();});await p.locator("[data-srmonth-retry]").waitFor({timeout:8000});assert.equal(await p.locator("#view .loading").count(),0);
  assert.deepEqual(errors,[]);await ctx.close();
 }}finally{await b.close();srv.close()}
 console.log("PASS staff recording months 390/1440, event month, archive, kind and search preserved");
})().catch(e=>{console.error(e);process.exit(1)});
