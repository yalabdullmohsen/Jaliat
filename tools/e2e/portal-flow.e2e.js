// مسار المنسق والخطيب عند البطء وتعطل الخادم وانتهاء الجلسة (بوابة إنجاز): خادم وهمي وبيانات اصطناعية.
// التشغيل: node tools/e2e/portal-flow.e2e.js   |   حالة واحدة: ONLY=subst node ...   |   SHOTS=/tmp/x للصور
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = process.env.ROOT || path.join(__dirname, "..", "..");
const T = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/json", ".mjs":"text/javascript" };
const D = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const ME = { ok:true, comm:"الإندونيسية", dept:"com_m", me:{ name:"منسق تجريبي", role:"منسق", phone:"50001234", email:"a@example.com" },
 mosques:[{name:"مسجد الاختبار الأول",gov:"العاصمة",area:"المرقاب"},{name:"مسجد الاختبار الثاني",gov:"حولي",area:"السالمية"}],
 acts:[{id:"a1",type:"درس ديني",title:"أحكام الصلاة",mosque:"مسجد الاختبار الأول",days:[1,3],time:"بعد صلاة المغرب",lect:"تجريبي أ",status:"جارٍ",grp:"now",doc:"9001",end:D(10)},{id:"a2",type:"حلقة تحفيظ",title:"تحفيظ جزء عم",mosque:"مسجد الاختبار الثاني",days:[0,1,2,3,4,5,6],time:"بعد صلاة العصر",lect:"تجريبي ب",status:"جارٍ",grp:"now",shared:true}],
 approvals:[{no:"9001",end:D(10),answer:null,acts:[{id:"a1",type:"درس ديني",mosque:"مسجد الاختبار الأول",days:[1],time:"بعد صلاة المغرب"}]}],
 permits:[{id:"p1",no:"77-1",code:"c0de",act:"a1",mosque:"مسجد الاختبار الأول",sheikh:"تجريبي أ",until:D(6)}],
 requests:[{no:501,kind:"جديد",subj:"طلب درس ديني",status:"قيد المراجعة",stage:"دراسة الطلب",date:D(-3),reply:"يرجى إرفاق السيرة الذاتية للمحاضر."},{no:502,kind:"استفسار",subj:"سؤال",status:"مكتمل",stage:"مكتمل",date:D(-1),reply:"الجمعة القادم"},{no:504,kind:"حجز قاعة",subj:"حجز",status:"مرفوض",date:D(-1)}],
 team:[{name:"منسق تجريبي",role:"منسق",phone:"50001234"}],news:[],circulars:[{no:7,kind:"تعميم",title:"مواعيد",body:"نص",at:"2026-12-16T07:05:00Z"}],accounts:[{id:"d1",name:"نائب تجريبي",role:"نائب",phone:"50001234",ready:false}] };
const J={stages:[{k:"in",t:"استلام الطلب",at:D(-3)},{k:"study",t:"دراسة الطلب",at:D(-2)},{k:"letter",t:"الكتاب الرسمي",typ:3},{k:"approval",t:"الموافقة",typ:7},{k:"permit",t:"التصريح",typ:2},{k:"start",t:"بدء النشاط",typ:3}],cur:1,eta:D(15),est:true};
const def = fn => fn==="portal_me"?ME:fn==="portal_me_journey"?J:fn==="portal_me_submit"||fn==="portal_me_hall"?{ok:true,no:601}:fn==="portal_me_requests"?{ok:true,items:[]}:fn==="portal_me_permits"?{ok:true,permits:ME.permits.map(p=>({...p,place:p.mosque,kind:"درس ديني",status:"ساري"})),pending:[]}
 :fn==="portal_me_khatibs"?{ok:true,items:[{id:"k1",mosque:"مسجد الاختبار الأول",area:"المرقاب",gov:"العاصمة",pri:"خطيب أول",pph:"50001234",bak:"خطيب ثان"}]}:fn==="portal_sermon_window"?{ok:true,opens:new Date().toISOString(),closes:new Date(Date.now()+36e5).toISOString(),fri:D(0),now:new Date().toISOString(),done:[]}
 :fn==="portal_me_rec_ctx"?{ok:true,mosques:[{name:"مسجد الاختبار الأول",khatibs:["خطيب أول"],acts:ME.acts.slice(0,1)}],all:[]}:fn==="portal_me_profile"?{ok:true,name:"خطيب تجريبي",phone:"50001234",civil:"•••",khatib:true}:fn==="portal_me_permit_seen"?{ok:true,seen:[]}:fn==="portal_me_topic"?null
 :fn==="portal_me_calendar"?{ok:true,acts:ME.acts}:fn==="portal_comms"?["الإندونيسية","الهندية"]:fn==="portal_me_lesson_rec"?{a2:{ok:true}}:fn==="portal_sermon_start"||fn==="portal_lesson_start"?{ok:true,ticket:"t1",now:new Date().toISOString(),closes:new Date(Date.now()+36e5).toISOString(),mosque:"مسجد الاختبار الأول"}
 :fn&&/sermons|reclinks|awards|recreqs|alerts|expiry|affil|hall_busy/.test(fn)?[]:{ok:true};
const start = async () => { const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{"Content-Type":T[path.extname(f)]||"application/octet-stream"});r.end(b)})}).listen(0);
 const base="http://localhost:"+srv.address().port,b=await chromium.launch({args:["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream"]});
 const mk=async(w,lang,over={},errs=[])=>{const ctx=await b.newContext({serviceWorkers:"block",viewport:{width:w,height:w<500?844:900},deviceScaleFactor:1,locale:"ar",timezoneId:"Asia/Kuwait",permissions:["microphone"]});
  await ctx.addInitScript(l=>{localStorage.setItem("pc-tg1","1");localStorage.setItem("pc-tg2","1");if(l!=="ar")localStorage.setItem("pc-lang",l)},lang);
  const calls=[];await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic/,async rt=>{const u=rt.request().url(),fn=(/\/rpc\/(\w+)/.exec(u)||[])[1];let p=null;try{p=JSON.parse(rt.request().postData()||"{}")}catch(_){}calls.push([fn||u,p]);
   const H={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"*"};let o=over[fn];if(typeof o==="function")o=await o(p);if(o==="abort")return rt.abort();
   if(o&&o.status)return rt.fulfill({status:o.status,headers:H,contentType:"application/json",body:JSON.stringify(o.body||{})}).catch(()=>{});
   return rt.fulfill({status:200,headers:H,contentType:"application/json",body:JSON.stringify(/portal-upload/.test(u)?(over.upload?await over.upload():{ok:true,path:"portal/a1/x.webm",url:"https://nybuospfwbbtejvjivhd.supabase.co/put"}):o!==undefined?o:def(fn))}).catch(()=>{})});
  const p=await ctx.newPage();p.on("pageerror",x=>errs.push(lang+w+": "+x.message));return{ctx,p,calls,errs}};
 return{base,b,srv,mk,url:base+"/portal.html#s=11111111-1111-1111-1111-111111111111"}};
const open = async (S, p) => { await p.goto(S.url); await until(p, () => !!I && !!document.querySelector("#tabs button,[data-out]")); await T0(p, 300); };
const T0 = (p, n = 400) => p.waitForTimeout(n), until = (p, f, a, ms = 8000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
const go = (p, t, s, k) => p.evaluate(([t, s, k]) => { tab = t; if (s) sub[t] = s; if (k) kind = k; draw(); }, [t, s, k]);
const C = {
  /* عدد الجمع المختارة يتغيّر أمام المنسق، ولا تنتقل جمع طلب سابق إلى الطلب التالي */
  async subst(S, ok, shot) { const { ctx, p, calls } = await S.mk(395, "ar"); await open(S, p);
    await go(p, "new", "", "استبدال"); await p.locator("[data-fri]").nth(0).click(); await p.locator("[data-fri]").nth(1).click(); await shot(p, "subst");
    ok(await until(p, () => /جمعتان محددتان/.test($("sb-k")?.textContent || $("sb-c")?.textContent || ""), null, 2000), "عدد الجمع المختارة لا يظهر: " + await p.innerText("#sb-k").catch(() => ""));
    await p.fill("#sb-m", "مسجد الاختبار الأول"); await p.fill("#sb-n", "بديل تجريبي"); await p.fill("#sb-c", "1".repeat(12)); await p.click('form[data-form="subst"] button[type="submit"]'); await until(p, () => !!document.querySelector(".ok-box"));
    ok(calls.some(c => c[0] === "portal_me_submit" && c[1].p.acts[0].fridays.length === 2), "طلب الاستبدال لم يُرسل بجمعتيه");
    await go(p, "new", "", "استبدال"); ok(!(await p.locator("[data-fri].on").count()), "جمع الطلب السابق بقيت محددة في طلب جديد"); await ctx.close(); },
  /* رحلة الطلب تُعرض وإن ظهر شريط «تعذّر تحديث بعض البيانات» أثناء تحميلها */
  async journey(S, ok) { const { ctx, p } = await S.mk(395, "ar", { portal_me_journey: () => new Promise(r => setTimeout(r, 500)) }); await open(S, p); await T0(p, 1000);
    await p.evaluate(() => { openJourney(501); staleSet("x", "تجربة"); });
    ok(await until(p, () => !!document.querySelector(".jr-s"), null, 3000), "الرحلة عالقة على «جارٍ التحميل»"); await ctx.close(); },
  /* عطل الخادم عند الفتح: الجلسة تبقى، وزر إعادة المحاولة يفتح البوابة */
  async boot(S, ok, shot) { let bad = { status: 503 }; const { ctx, p } = await S.mk(395, "ar", { portal_me: () => bad });
    await p.goto(S.url); ok(await until(p, () => !!document.querySelector("[data-reenter]")), "لا زر لإعادة المحاولة بعد عطل الخادم"); await shot(p, "boot-503");
    ok(!(await p.locator('[data-form="login"]').count()), "عطل الخادم أخرج المستخدم إلى شاشة الدخول"); ok(await p.evaluate(() => !!LS.g("s")), "الجلسة مُسحت بعطل الخادم");
    bad = undefined; await p.click("[data-reenter]").catch(() => {}); ok(await until(p, () => !!I && !!document.querySelector(".ph-svc")), "إعادة المحاولة لم تفتح البوابة");
    /* نسخة محفوظة: تُفتح ويُقال إنها ليست الأحدث، وتتحدّث بعودة الاتصال */
    bad = { status: 500 }; await p.goto(S.base + "/portal.html"); ok(await until(p, () => !!I && !!document.querySelector("#stale")), "النسخة المحفوظة تُعرض بلا تنبيه"); await shot(p, "boot-cached");
    bad = { ...ME, comm: "جالية محدّثة" }; await p.evaluate(() => dispatchEvent(new Event("online"))); ok(await until(p, () => I.comm === "جالية محدّثة" && !document.querySelector("#stale")), "البيانات لم تتحدّث بعودة الاتصال"); await ctx.close(); },
  /* جلسة انتهت بين زيارتين: يُقال السبب وتبقى مسودة صاحبها. وحساب أوقفه القسم تُمسح مسوداته */
  async expired(S, ok) { let me; const { ctx, p } = await S.mk(395, "ar", { portal_me: () => me }); await open(S, p); await go(p, "new", "", "جديد");
    await p.fill('[data-i="0"][data-k="title"]', "عنوان المسودة"); await T0(p, 700); const has = () => p.evaluate(() => Object.keys(localStorage).some(k => /draft-/.test(k)));
    me = { status: 400, body: { message: "انتهت الجلسة، سجّل الدخول من جديد" } }; await p.goto(S.base + "/portal.html"); await until(p, () => !!document.querySelector('[data-form="login"]'));
    ok(/انتهت الجلسة/.test(await p.innerText("#er")), "لا يُقال إن الجلسة انتهت"); ok(await has(), "المسودة مُسحت بانتهاء الجلسة"); ok(await p.evaluate(() => !LS.g("s") && !LS.g("I")), "بقيت جلسة منتهية");
    await p.evaluate(() => LS.s("s", "x")); me = { status: 400, body: { message: "أوقف القسم هذا الحساب، تواصل معه للاستفسار" } }; await p.goto(S.base + "/portal.html?2"); await until(p, () => !!document.querySelector('[data-form="login"]')); ok(!(await has()), "مسودة حساب موقوف بقيت"); await ctx.close(); },
  /* ما كتبه صاحبه يبقى إذا أُعيد رسم الشاشة نفسها، ولا ينتقل إلى نموذج آخر */
  async typed(S, ok, shot) { const { ctx, p } = await S.mk(395, "ar"); await open(S, p);
    await go(p, "msg", "ask"); await p.fill("#nt", "سؤال طويل كتبه المنسق"); await p.evaluate(() => draw()); ok(await p.inputValue("#nt") === "سؤال طويل كتبه المنسق", "رسالة المنسق ضاعت"); ok(await p.evaluate(() => document.activeElement.id === "nt"), "المؤشر خرج من الحقل");
    await go(p, "new", "", "استبدال"); await p.fill("#sb-n", "بديل"); await p.selectOption("#sb-r", { index: 1 }); await p.evaluate(() => draw()); ok(await p.inputValue("#sb-n") === "بديل" && await p.evaluate(() => $("sb-r").selectedIndex === 1), "بيانات الاستبدال ضاعت");
    await go(p, "new", "", "قاعة"); ok(await p.inputValue("#nt") === "", "نص انتقل إلى نموذج آخر");
    await go(p, "acts", "list"); await p.locator("[data-chg]").first().click(); ok(await p.inputValue("#nt") === "", "نص انتقل إلى طلب التعديل");
    await go(p, "msg", "serm"); await p.fill("#sm", "مسجد الاختبار الثاني"); await p.fill("#sk", "خطيب كتبه المنسق"); await p.evaluate(() => draw()); await shot(p, "serm-typed"); ok(await p.inputValue("#sm") === "مسجد الاختبار الثاني" && await p.inputValue("#sk") === "خطيب كتبه المنسق", "المسجد والخطيب ضاعا قبل التسجيل");
    ok(!(await p.locator('.pk[data-pk="sm"]').isVisible()), "قائمة المساجد انفتحت وحدها");
    await p.click('[data-smode="lesson"]'); ok(await p.inputValue("#sk") !== "خطيب كتبه المنسق", "اسم الخطيب انتقل إلى الدرس");
    await go(p, "me", "acc"); await p.evaluate(() => { document.querySelector('[data-form="dep"]').closest("details").open = true; }); await p.evaluate(() => draw()); await p.fill("#dn", "نائب جديد"); await p.evaluate(() => draw()); ok(await p.locator("#dn").isVisible() && await p.inputValue("#dn") === "نائب جديد", "بيانات النائب ضاعت أو انغلق نموذجه");
    await p.fill("#dc", "1".repeat(12)); await p.fill("#dp", "50001234"); await p.click('[data-form="dep"] button[type="submit"]'); await T0(p, 900); ok(await p.inputValue("#dn") === "" && await p.inputValue("#dc") === "", "بيانات نائب أُضيف بقيت في النموذج"); await ctx.close(); },
  /* انتهاء الجلسة أثناء التسجيل: يستمر حتى يوقفه صاحبه، ويُحفظ على الجوال، ويصل بعد دخوله */
  async recend(S, ok, shot) { let dead = false; const X = { status: 400, body: { message: "انتهت الجلسة، سجّل الدخول من جديد" } }, { ctx, p, calls, errs } = await S.mk(395, "ar", { portal_me_permits: () => dead ? X : undefined });
    await open(S, p); await go(p, "msg", "serm"); await p.fill("#sm", "مسجد الاختبار الأول"); await p.fill("#sk", "خطيب أول"); await p.evaluate(() => { document.activeElement.blur(); return recToggle(); }); await until(p, () => REC && REC.on); await T0(p, 1500);
    dead = true; await p.evaluate(() => rpc("portal_me_permits", { p_s: S_ }).catch(() => {})); await T0(p, 500); ok(await p.evaluate(() => !!S_ && !!REC && REC.on), "انتهاء الجلسة أخرج الخطيب أثناء التسجيل");
    await T0(p, 1500); await p.evaluate(() => recToggle()); ok(await until(p, () => !S_ && !!document.querySelector('[data-form="login"]')), "لم يُطلب الدخول بعد إيقاف التسجيل"); await shot(p, "rec-ended");
    ok(await p.evaluate(async () => (await QD.all()).filter(x => !x.rid && x.size > 0 && x.khatib === "خطيب أول").length === 1), "التسجيل ضاع بانتهاء الجلسة");
    dead = false; await p.evaluate(() => enter("2".repeat(32))); ok(await until(p, () => !!I && !QBUSY && !QL.length && SERMS === null || /وصل التسجيل المحفوظ/.test($("say")?.textContent)), "التسجيل المحفوظ لم يُرسل بعد الدخول"); ok(calls.some(c => c[0] === "portal_me_sermon" && c[1].p.mosque === "مسجد الاختبار الأول"), "لم يصل التسجيل للقسم: " + JSON.stringify(calls.filter(c => /sermon$/.test(c[0])))); ok(!errs.length, "أخطاء: " + errs); await ctx.close(); },
  /* تسجيل لم يُرسل: «خروج» لا يمحوه بصمت */
  async recout(S, ok) { const { ctx, p } = await S.mk(395, "ar", { portal_me: { ...ME, rec_only: true, rec: { kind: "any" }, me: { name: "مسجّل تجريبي", role: "مسجّل" } } }); await open(S, p);
    await p.evaluate(() => { LS.s("sm", "مسجد الاختبار الأول"); draw(); return recToggle(); }); await until(p, () => REC && REC.on); await T0(p, 1200); await p.evaluate(() => recToggle()); await until(p, () => REC && REC.path);
    await p.click("[data-out]"); await T0(p); ok(await p.evaluate(() => !!S_ && !!REC), "«خروج» محا تسجيلًا لم يُرسل"); await ctx.close(); },
  /* الطلب المرسل يظهر في الرئيسية ولو رجع إليها قبل اكتمال التحديث */
  async sent(S, ok) { let n = 0; const { ctx, p } = await S.mk(395, "ar", { portal_me: async () => { if (!n++) return ME; await new Promise(r => setTimeout(r, 1200)); return { ...ME, requests: [{ no: 601, kind: "استفسار", subj: "سؤال جديد", status: "جديد", date: D(0) }, ...ME.requests] }; } });
    await open(S, p); await go(p, "msg", "ask"); await p.fill("#nt", "سؤال جديد"); await p.click('[data-form="ask"] button[type="submit"]'); await until(p, () => !!document.querySelector(".ok-box")); await p.click('.ok-box [data-tab="home"]');
    ok(await until(p, () => /ط-601/.test(document.querySelector("#mr-card")?.innerText || ""), null, 4000), "الطلب الجديد لا يظهر في الرئيسية"); await ctx.close(); },
  /* بلا إنترنت: شاشة التسجيل لا تبقى على «جارٍ التحقق من وقت الخطبة» */
  async win(S, ok, shot) { const { ctx, p } = await S.mk(395, "ar", { portal_sermon_window: "abort" }); await open(S, p); await go(p, "msg", "serm");
    ok(await until(p, () => /التسجيل مفتوح/.test(document.querySelector("#wbox")?.innerText || ""), null, 3000), "«جارٍ التحقق من وقت الخطبة» باقية بلا إنترنت"); await shot(p, "win");
    await p.click('[data-smode="lesson"]'); const a = await p.innerText("#wbox"); await p.evaluate(() => wBox()); ok(await p.innerText("#wbox") === a, "صندوق الدروس استُبدل بصندوق الخطبة"); await ctx.close(); },
  async hall(S, ok) { const { ctx, p } = await S.mk(395, "en", { portal_me_hall_busy: [{ hall: "thunayan", from: "17:00", to: "21:30" }] }); await open(S, p); await go(p, "new", "", "قاعة"); await p.fill("#hd", D(5)); await p.locator("#hd").dispatchEvent("change");
    await until(p, () => /5:00/.test($("hb").textContent)); const t = await p.innerText("#hb"); if (process.env.SHOTS) await p.locator("#hb").screenshot({ path: path.join(process.env.SHOTS, "hall-busy.png") }); ok(/\b5:00/.test(t) && !/17:00/.test(t) && await p.evaluate(() => $("hb").classList.contains("hb-no")) && !/[\u0600-\u06ff]/.test(t), "أوقات القاعة المحجوزة غير مترجمة: " + t); await ctx.close(); },
};
(async () => { const S = await start(), bad = [], SH = process.env.SHOTS; if (SH) fs.mkdirSync(SH, { recursive: true });
  const shot = (p, n) => SH ? p.waitForTimeout(800).then(() => p.screenshot({ path: path.join(SH, n + ".png"), fullPage: true })) : null;
  for (const k of Object.keys(C)) { if (process.env.ONLY && !process.env.ONLY.split(",").includes(k)) continue; await C[k](S, (c, m) => { if (!c) bad.push(k + ": " + m); }, shot).catch(e => bad.push(k + ": " + e.message.split("\n")[0])); }
  await S.b.close(); S.srv.close(); if (bad.length) { console.error("FAIL portal-flow\n- " + bad.join("\n- ")); process.exit(1); } console.log("PASS portal-flow"); })().catch(e => { console.error("FAIL", e); process.exit(1); });
