/* تعارضات المصادر في «البيانات الناقصة»: تُعرض مجمّعة، وتفتح السجل، ولا تكتب شيئًا. بيانات اصطناعية بلا خادم. */
const path=require("node:path"),http=require("node:http"),fs=require("node:fs"),assert=require("node:assert/strict");
const {chromium}=require(process.env.PW || "/opt/npm-tools/node_modules/playwright"); const ROOT=path.resolve(__dirname,"../.."), SHOT=process.env.SHOT;
(async()=>{
  const types={".html":"text/html",".js":"text/javascript",".json":"application/json",".css":"text/css",".woff2":"font/woff2"};
  const srv=http.createServer((q,r)=>fs.readFile(path.join(ROOT,new URL(q.url,"http://localhost/").pathname),(e,d)=>{ if(e){r.writeHead(404);return r.end();} r.writeHead(200,{"Content-Type":types[path.extname(new URL(q.url,"http://x/").pathname)]||"application/octet-stream"}); r.end(d); })).listen(0);
  await new Promise(r=>srv.on("listening",r)); const base=`http://127.0.0.1:${srv.address().port}`;
  const b=await chromium.launch(process.env.CHROMIUM_EXEC||process.env.CHROME?{executablePath:process.env.CHROMIUM_EXEC||process.env.CHROME}:{});
  try{ for(const width of [390,820,1440]) for(const scheme of ["light","dark"]){
    const ctx=await b.newContext({ bypassCSP:true, viewport:{width,height:900},locale:"ar",timezoneId:"Asia/Kuwait",serviceWorkers:"block",colorScheme:scheme});
    await ctx.route(u=>!u.href.startsWith(base),rt=>rt.fulfill({status:200,contentType:/\.css|fonts\.g/.test(rt.request().url())?"text/css":"text/javascript",body:""}));
    await ctx.addInitScript(()=>{localStorage.setItem("uid","u1");localStorage.setItem("vd","com_m");sessionStorage.setItem("sri-retry","1");});
    await ctx.addInitScript({path:path.join(__dirname,"seed.js")});
    await ctx.addInitScript(()=>{ const D=window.__DB; D.rpcFns={...(D.rpcFns||{}),source_conflicts:()=>[
      {kind:"permit_over",title:"تصريح يمتد بعد نهاية موافقته",subject:"JL-TEST-1",detail:"التصريح حتى 2027-07-29، الموافقة 0000-0001 حتى 2027-01-29",action:"قرار بشري: اربط الموافقة الجديدة أو عدّل مدة التصريح",view:"permits",ref:"x"},
      {kind:"bank_name",title:"اسم الخطيب يختلف في سجل الآيبان",subject:"خطيب <b>تجريبي</b>",detail:"في سجل الآيبان: اسم آخر",action:"تأكد من الاسم قبل الصرف",view:"iban",ref:"k1"},
      {kind:"bank_name",title:"اسم الخطيب يختلف في سجل الآيبان",subject:"خطيب ثان",detail:"في سجل الآيبان: اسم ثالث",action:"تأكد من الاسم قبل الصرف",view:"iban",ref:"k2"},
      {kind:"bank_other",title:"الآيبان قد يكون باسم شخص آخر",subject:"خطيب ثالث",detail:"في سجل الآيبان: شخص آخر",action:"لا يُصرف قبل التأكد من صاحب الحساب",view:"iban",ref:"k3"},
      {kind:"permit_act",title:"تصريح مختلف",subject:"JL-TEST-2",detail:"أ",action:"إجراء ألف",view:"permits",ref:"y"},{kind:"permit_act",title:"تصريح مختلف",subject:"JL-TEST-3",detail:"ب",action:"إجراء باء",view:"permits",ref:"z"},
      {kind:"act_coord",title:"منسق النشاط يختلف عن منسق كتابه",subject:"محاضر رابع",detail:"النشاط 9: ج1، والكتاب 2600-0001: ج2",action:"افتح النشاط واختر المنسق المكتوب في الكتاب، وإن كان النقل مقصودًا فاضغط «النقل مقصود»",view:"acts",ref:"a9"}].filter(r=>r.ref!==D.okAct), act_coord_ok:a=>{ D.okAct=a.p_act; return 1; }}; });
    await ctx.addInitScript({path:path.join(__dirname,"fake.js")});
    const p=await ctx.newPage(), errors=[]; p.on("pageerror",e=>errors.push(e.message)); await p.goto(base+"/index.html");
    await p.waitForFunction(()=>typeof S==="object"&&S.me&&S.khatibs,null,{timeout:20000}); await p.evaluate(()=>{document.getElementById("tg")?.remove(); go("fix");});
    const box=p.locator("#sc-box"); await box.waitFor(); assert.equal(await box.locator("details").count(),5); assert.ok(await box.locator("details").first().evaluate(d=>d.open&&/شخص آخر/.test(d.innerText)&&/لا يُصرف/.test(d.innerText)),"الآيبان باسم شخص آخر ليس أولًا ومفتوحًا"); assert.match(await box.innerText(),/القرار لك/);
    await box.locator("summary").nth(1).click(); await box.locator("summary").nth(2).click(); await box.locator("summary").nth(3).click(); assert.match(await box.locator(".fx2-r",{hasText:"JL-TEST-3"}).innerText(),/المطلوب: إجراء باء/); assert.match(await box.innerText(),/خطيب <b>تجريبي<\/b>/); assert.doesNotMatch(await box.innerText(),/2027-07-29/);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"تجاوز عرضي "+width);
    await box.locator("summary").nth(4).click(); if(SHOT){ await box.scrollIntoViewIfNeeded(); await p.screenshot({path:`${SHOT}/sc-${width}-${scheme}.png`}); }
    const w=await p.evaluate(()=>__DB.calls.filter(c=>c[0]==="from"&&c[1]!=="page_views"&&/insert|update|upsert|delete/.test(c[2]||"")).length);
    await box.locator("[data-sck=act_coord]").click(); await p.waitForFunction(()=>!document.querySelector("[data-sck=act_coord]")&&document.querySelector("#sc-box")); assert.deepEqual(await p.evaluate(()=>__DB.calls.find(c=>c[1]==="act_coord_ok")[2]),{p_act:"a9"});
    await box.locator('[data-scgo="iban"]').first().click(); await p.waitForFunction(()=>S.view==="rewards"&&SR.tab==="iban"); assert.equal(await p.evaluate(()=>__DB.calls.filter(c=>c[0]==="from"&&c[1]!=="page_views"&&/insert|update|upsert|delete/.test(c[2]||"")).length),w);
    /* بحث الاستبدالات: يرشّح القوائم، ويفتح استبدال المسجد المختار، ولا يفقد التركيز أثناء الكتابة */
    await p.evaluate(()=>{ S.khatibs.set("kq1",{mosque:"مسجد البحث",area:"منطقة أولى",comm:"جالية",pri:"خطيب ألف"}); S.khatibs.set("kq2",{mosque:"مسجد آخر",area:"منطقة ثانية",comm:"جالية",pri:"خطيب باء"}); go("swaps"); });
    const q=p.locator("#sw355-q"); await q.waitFor(); await q.click(); await p.keyboard.type("البحث",{delay:90}); await p.waitForFunction(()=>document.querySelectorAll("[data-sw355mos]").length===1);
    assert.equal(await p.evaluate(()=>document.activeElement.id+"|"+document.activeElement.value),"sw355-q|البحث"); assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(SHOT) await p.screenshot({path:`${SHOT}/sw-${width}-${scheme}.png`});
    await p.locator("[data-sw355mos]").click(); await p.waitForFunction(()=>S.form?.kind==="kswap"&&S.form.id==="kq1");
    await p.evaluate(()=>closeDrawer()); await q.fill("خطيب باء"); await p.waitForFunction(()=>document.querySelector("[data-sw355mos]")?.dataset.sw355mos==="kq2"); await q.fill("لا يوجد شيء"); await p.waitForFunction(()=>/لا مسجد مطابق/.test(document.querySelector("#view").innerText));
    /* سجل التصاريح التلقائية: المعلّق بسببه وقراره، والصادر مطوي. القرار بضغطتين ولا كتابة قبلهما */
    await p.evaluate(()=>{ __DB.permit_auto=[{id:2,dept:"com_m",letter_id:"L1",letter_no:"2600-0001",reply_id:"R1",reply_no:"2600-0001-02",act_key:"act:a",state:"review",reason:"تعذّر فتح مرفقات الرد في وثيقة، تأكد منها ثم أصدر",detail:{lect:"محاضر <i>أول</i>",mosque:"مسجد تجريبي",can:true}},{id:3,dept:"com_m",letter_id:"L2",letter_no:"2600-0002",reply_id:"R2",reply_no:"2600-0002-02",act_key:"act:c",act_id:"c",state:"excluded",reason:"الجهة لم توافق على توقيت هذا الدرس (النشاط نفسه غير مرفوض)، لمخالفة التعميم",detail:{lect:"محاضر ثالث",mosque:"مسجد تجريبي ثان",dec:"time",ev:"مع العلم بعدم الموافقة على توقيت درس يوم السبت القائم بعد العشاء لمخالفة التعميم",todo:"اتفق مع المنسق على موعد آخر يوافق التعميم، ثم أرسل كتابًا جديدًا بالموعد"}},{id:1,dept:"com_m",letter_id:"L0",letter_no:"2600-0000",reply_id:"R0",reply_no:"2600-0000-02",act_key:"act:b",state:"issued",reason:"",detail:{lect:"محاضر ثان",no:"JL-T-1"}}];
      __DB.rpcFns.permit_auto_decide=a=>({ok:true,no:"JL-T-2"}); S.me.can_permit=true; PAU.off=false; PAU.at=0; go("permits"); });
    const pb=p.locator("#pau-box"); await pb.waitFor(); assert.match(await pb.innerText(),/تعذّر فتح مرفقات الرد/); assert.match(await pb.innerText(),/محاضر <i>أول<\/i>/); assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"تجاوز pau "+width);
    assert.equal(await pb.locator(".pau-g").count(),3,"كل كتاب مجموعة"); assert.match(await pb.locator(".pau-g").first().innerText(),/كتابنا/);
    const ex=pb.locator(".fx2-r",{hasText:"محاضر ثالث"}); assert.match(await ex.innerText(),/المستثنى: /); assert.match(await ex.innerText(),/المطلوب\s+اتفق مع المنسق/); assert.equal(await ex.locator('[data-pau="yes"],[data-pau="form"]').count(),0,"لا إصدار للمستثنى");
    assert.match(await p.evaluate(()=>wqMsg({id:"R2",no:"2600-0002-02",subj:"طلب",approval:true,appr_scope:"جزئية"},"موافقة",{name:"منسق"})),/استُثني من الموافقة:\*\n- محاضر ثالث، مسجد تجريبي ثان/);
    assert.equal(await p.evaluate(()=>wqRes({approval:true,appr_scope:"جزئية",body:"لا مانع مع عدم الموافقة على توقيت السبت"})+wqRes({approval:true,body:"نفيدكم بعدم الموافقة"})),"okno");
    if(SHOT) await p.screenshot({path:`${SHOT}/pau-${width}-${scheme}.png`});
    const yes=pb.locator('[data-pau="yes"]'); await yes.click(); assert.equal(await p.evaluate(()=>__DB.calls.filter(c=>c[1]==="permit_auto_decide").length),0); await yes.click(); await p.waitForFunction(()=>__DB.calls.some(c=>c[1]==="permit_auto_decide"&&c[2].p_issue===true));
    assert.deepEqual(errors,[]); await ctx.close(); }
    console.log("source-conflicts PASS"); } finally { await b.close(); srv.close(); }
})().catch(e=>{console.error(e);process.exit(1);});
