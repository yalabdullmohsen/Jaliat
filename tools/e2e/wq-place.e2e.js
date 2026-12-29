/* v790: «كتب تحتاج حركة»: حالة كل كتاب مرسل، وكتاب المتابعة بجدوله، والنواقص. بيانات اصطناعية */
const path=require("node:path"),http=require("node:http"),fs=require("node:fs"),assert=require("node:assert/strict");
const {chromium}=require(process.env.PW || "/opt/npm-tools/node_modules/playwright"); const ROOT=path.resolve(__dirname,"../.."), SHOT=process.env.SHOTS||"/tmp/wqplace-shots"; fs.mkdirSync(SHOT,{recursive:true});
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
    await p.evaluate(()=>{ document.getElementById("tg")?.remove(); const M="مدير تجريبي أول الاسم",A="موظف جهة ثاني الاسم",B="رئيس قسم ثالث الاسم",d=n=>addDays(TODAY,-n),s=n=>d(n).replace(/-/g,"/"),f=n=>d(n).split("-").reverse().join("/");
      const send=n=>`جديد ${M} ${A} لعمل اللازم ${s(n)} 09:00`, W=(id,no,subj,n,actions,o={})=>({id,no,dir:"out",kind:"طلب",is_kw:true,subj,doc_date:f(n),to_whom:"السيد الفاضل مدير إدارة الإسناد المحترم",body:"يرجى التكرم بالموافقة على إقامة دروس للجالية وفقاً للجدول الآتي:ماسم الشيخالبرنامجالمسجدالمنطقةالمحافظةاليومالوقت1محاضر تجريبي أولدرس دينيالاختبار الأولالنقرةحوليالأحدبعد صلاة العصروتفضلوا بقبول فائق الاحترام",refs:[],links:[],actions,...o});
      S.wq=[W("1","0000-0001","طلب إقامة حلقات تحفيظ القرآن الكريم للجالية",10,`${send(10)} | قيد المعالجة ${A} ${M} لعمل اللازم ${s(9)} 14:34`), W("2","0000-0002","طلب حجز قاعة للجالية",12,`${send(12)} | قيد المعالجة ${A} ${M} للإحاطة ${s(8)} 10:41 يرجى إرفاق موافقة الجهة المختصة`,{body:"يرجى حجز القاعة للجالية"}),
        W("3","0000-0003","طلب درس ديني للجالية الأولى",20,`${send(20)} | قيد المعالجة ${A} ${B} ${s(19)} 09:00`,{body:"درس للجالية"}), W("4","0000-0004","طلب درس ديني للجالية الثانية",20,`${send(20)} | قيد المعالجة ${A} ${B} ${s(19)} 09:00`,{links:["99"],body:"درس للجالية"}), W("5","0000-0005","طلب درس ديني للجالية الثالثة",20,`${send(20)} | قيد المعالجة ${A} ${B} ${s(19)} 09:00`,{body:"درس للجالية"}), W("6","0000-0006","متابعة طلب درس ديني للجالية الثالثة (كتابنا رقم 0000-0005)",0,`${send(0)}`,{body:"درس للجالية"}), W("7","0000-0007","طلب حجز قاعة للجالية الرابعة",20,`${send(20)} | قيد المعالجة ${A} ${M} ${s(9)} 09:00`), {...W("8","0000-0007-02","طلب حجز قاعة للجالية الرابعة",10,""),dir:"in",kind:"رد",parent:"7",parent_by:"thread",approval:false,body:"نحيطكم علماً بأن تاريخ الحجز 1/1/2030م متاح، ويرجى الالتزام بشروط حجز القاعة"}];
      derive(); S.view="watheqa"; go("watheqa"); });
    const t=async id=>p.locator(`.wp-r:has([data-wq="${id}"])`).innerText(); await p.locator(".wp-r").first().waitFor();
    assert.match(await t(1),/رجع بلا قرار/); assert.match(await t(2),/الجهة تطلب شيئًا[\s\S]*|ملاحظة الجهة/); assert.match(await t(2),/إرفاق موافقة/); assert.equal(await p.locator('[data-wpfu="2"]').count(),0,"لا متابعة لما ينتظر ورقة منا");
    assert.match(await t(3),/تأخر الرد/); assert.match(await t(4),/الرد مكتوب ولم يصل نصه/); assert.equal(await p.locator('.wp-r [data-wq="5"]').count(),0,"له كتاب أحدث"); assert.equal(await p.locator('.wp-r [data-wq="7"]').count(),0);
    assert.match(await p.locator('.wq-i[data-wq="7"]').innerText(),/موافقة/); assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"تجاوز عرضي "+width);
    await p.evaluate(()=>{ S.wqOut=[{id:"o1",src:"follow:0000-0003",status:"drafted",created_at:TODAY+"T08:00:00Z"},{id:"o2",src:"follow:0000-0001",status:"cancelled",created_at:TODAY+"T08:00:00Z"}]; render(); });
    assert.equal(await p.locator('[data-wpfu="3"]').count(),0,"متابعة جهّزها زميل لا تُكرَّر"); assert.match(await t(3),/جُهّزت المتابعة/); assert.equal(await p.locator('[data-wpfu="1"]').count(),1,"الملغاة لا تمنع");
    await p.locator(".wp").screenshot({path:`${SHOT}/box-${width}.png`}); await p.click('[data-wpfu="1"]'); const L=await p.locator("#drawer .lt").innerText(); assert.match(L,/متابعة طلب إقامة حلقات تحفيظ القرآن الكريم للجالية \(كتابنا رقم 0000-0001\)/); assert.match(L,/محاضر تجريبي أول/); assert.doesNotMatch(L,/شاكرين|نعتذر|لم يردنا/);
    await p.waitForTimeout(500); const T=await p.evaluate(()=>{const b=document.querySelector("#drawer .lt-b"),t=b.querySelector("table"),c=t.tBodies[0].rows[0].cells[0];return {cards:t.classList.contains("tx-cards"),cell:getComputedStyle(c).display,bg:getComputedStyle(c).backgroundColor,over:document.documentElement.scrollWidth<=innerWidth+1};});
    assert.deepEqual([T.cards,T.cell,T.over],[false,"table-cell",true],"جدول الكتاب يبقى جدولًا كما يصل للجهة"); assert.notEqual(T.bg,"rgba(0, 0, 0, 0)","رقم الصف على خلفيته");
    await p.locator("#drawer .lt-b table").scrollIntoViewIfNeeded(); await p.screenshot({path:`${SHOT}/letter-${width}.png`}); assert.deepEqual(errors,[]); await ctx.close(); } console.log("PASS wq-place"); }
  finally{ await b.close(); srv.close(); }
})().catch(e=>{ console.error("FAIL",e.message||e); process.exit(1); });
