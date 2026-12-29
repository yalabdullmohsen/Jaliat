// إدارة الطلبات: اللوحة (مؤشرات، بحث، تصفية، ترتيب، جدول/بطاقات) وصفحة التفاصيل لكل أنواع طلبات المنسقين، ولا حقل يضيع
// التشغيل: node tools/e2e/req-board.e2e.js   |   SHOTS=/tmp/shots   |   BEFORE=1 (لقطات فقط)
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const BEFORE = !!process.env.BEFORE;
const seed = () => { const D = window.__DB, H = n => new Date(Date.now() - n * 36e5).toISOString(), DY = n => new Date(Date.now() + n * 864e5 + 108e5).toISOString().slice(0, 10);
  const R = (id, no, h, st, d) => ({ id, no, dept:"com_m", status:st, files:d.files || [], created_at:H(h), updated_at:H(h / 2), data:{ src:"portal", comm:"الاختبارية - منسق أول", coord:"منسق أول", phone:"50000001", org:"مركز الاختبار", date:DY(0), by:{ id:"x", name:"منسق أول", role:"منسق" }, ...d, files:undefined } });
  const act = o => ({ type:"درس ديني", title:"شرح الأربعين", summary:"نبذة تجريبية عن الدرس", mosRaw:"مسجد التجربة", area:"السالمية", gov:"حولي", days:[1, 3], time:"بعد صلاة المغرب", lect:"محاضر أول", lectOk:"معتمد", people:"من 20 إلى 50", ...o });
  D.requests = [
    R("k1", 51, 3, "جديد", { kind:"جديد", subj:"طلب درس ديني", notes:"ملاحظة المنسق", acts:[act(), act({ title:"التفسير", mosRaw:"مسجد ثانٍ", lect:"", time:"", days:[5], people:"أقل من 20" })], files:["k1/1.pdf"] }),
    R("k2", 50, 20, "قيد المراجعة", { kind:"استبدال خطيب", subj:"استبدال خطيب مؤقت", ack:{ at:H(10), by:"u1" }, acts:[{ type:"استبدال خطيب", mosque:"مسجد الجمعة", mosRaw:"مسجد الجمعة", khatib:"خطيب أساسي", sub:"خطيب بديل", subPhone:"50000002", reason:"سفر", fridays:[DY(3), DY(10)], from:DY(3), to:DY(10) }] }),
    R("k3", 49, 30, "جديد", { kind:"حجز قاعة", subj:"حجز قاعة", hall:{ name:"مسرح الجاليات", title:"ورشة تجريبية", type:"ورشة", day:DY(12), from:"17:00", to:"19:00", people:40 }, notes:"مكبر صوت" }),
    R("k4", 48, 170, "قيد المراجعة", { kind:"تجديد", subj:"تجديد الموافقة 2606-0001", renew_of:"2606-0001", ack:{ at:H(100), by:"u1" }, owner:{ id:"u1", by:"u1", at:H(90) }, acts:[act({ title:"العقيدة" })] }),
    R("k5", 47, 60, "بانتظار الموافقة", { kind:"جديد", subj:"طلب محاضرة", ack:{ at:H(50), by:"u1" }, done:{ at:H(40), by:"u1" }, acts:[act({ type:"محاضرة دينية", title:"آداب الصيام" })] }),
    R("k6", 46, 300, "معتمد", { kind:"تعديل", subj:"تعديل نشاط", notes:"تغيير الوقت", act_ref:"a1", acts:[], reply:"تم التعديل" }),
    R("k7", 45, 400, "مرفوض", { kind:"تحديث بيانات", subj:"تحديث الفريق", acts:[], team:[{ name:"عضو أول", role:"نائب", phone:"50000003" }], reply:"سبق التحديث", decided:{ status:"مرفوض", at:H(390), by:"u1", name:"موظف تجريبي" } }),
    R("k8", 44, 5, "جديد", { kind:"استفسار", subj:"سؤال عن موعد", notes:"متى يصدر التصريح؟", acts:[] }),
    R("k9", 43, 8, "جديد", { kind:"نشاط غير مسجل", subj:"نشاط قائم", acts:[act({ docNo:"2605-0009", start:DY(-90), end:DY(60) })] }) ];
  for (let i = 0; i < 30; i++) D.requests.push(R("z" + i, 10 + i, 900 + i, "معتمد", { kind:"جديد", subj:"طلب سابق " + i, acts:[act({ title:"درس سابق " + i })] }));
  D.request_log = [{ id:1, req_id:"k4", status:"جديد", at:H(170), dept:"com_m" }, { id:2, req_id:"k4", status:"قيد المراجعة", at:H(100), dept:"com_m" }];
  D.bookings = [{ id:"bk1", dept:"com_m", hall:"jal", day:DY(12), t_from:"17:00", t_to:"19:00", status:"طلب بلا موافقة", data:{ src:"portal", req:49, title:"ورشة تجريبية" } }]; D.signed = location.origin + "/brand/kw-logo.png?";
  D.rpcFns = Object.assign(D.rpcFns || {}, { subst_preview:() => ({ kh_id:"k1", mosque:"مسجد الجمعة", area:"السالمية", pri:"خطيب أساسي", cid4:"4321", known:true, bank:true, fridays:[DY(3), DY(10)], issues:[] }), staff_portal_inbox:() => [], rec_del_list:() => ({ head:false, items:[] }), req_changes:() => ({ mode:"rejected", items:[{ f:"team", l:"عضو أول", was:"الهاتف القديم", now:"الهاتف: 50000003" }] }) }); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(process.env.CHROMIUM_EXEC ? {executablePath:process.env.CHROMIUM_EXEC} : {});
  for (const w of (process.env.WS || "395,820,1440").split(",").map(Number)) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript(seed); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`));
    const shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `rb-${n}-${w}.png`) }), T = s => p.waitForTimeout(s || 350);
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    const open = async id => { await p.evaluate(id => { __mkDoc(); return reqForm(id); }, id); await T(900); }, close = async () => { await p.evaluate(() => closeDrawer()); await T(200); };
    await p.evaluate(() => { document.getElementById("tg")?.remove(); window.__mkDoc = () => { if (S.docs.some(d => d.no === "2606-0001")) return; const d = { no:"2606-0001", comm:"الاختبارية - منسق أول", start:addDays(TODAY, -160), end:addDays(TODAY, 15) }; S.docs.push(d); docBy[d.no] = d; }; __mkDoc(); go("inbox"); }); await T(700); await shot("hub");
    if (!BEFORE) { const H = await p.evaluate(() => ({ t:document.querySelectorAll(".rk-t").length, r:document.querySelectorAll(".rk-r").length, y:document.querySelector(".rk-r")?.getBoundingClientRect().top, on:document.querySelector(".rk-t.on")?.dataset.rqt, nb:document.querySelector('#tabbar [data-nav="inbox"] .nb')?.textContent })); await shot("open"); ok(H.t === 4 && H.r === 6 && H.on === "act" && H.y < 430 && H.nb === "6", `${w}: الصفحة لا تفتح على الطلبات مباشرة ${JSON.stringify(H)}`);
      await p.evaluate(() => { S.f.rqt = "open"; render(); }); await T(); { const HH = await p.$$eval(".rk-r", L => L.map(x => [x.dataset.rq, Math.round(x.getBoundingClientRect().height)]).sort((a, b) => b[1] - a[1])[0]); ok(HH[1] < 240, `${w}: الصف طويل ${HH}`); }
        { const b = await p.evaluate(() => { const e = document.querySelector(".rk-by1"), q = e.querySelector(".rq-at"), h = e.offsetHeight; q.textContent = "· أُرسل 28/12/2026 12:58 م"; e.querySelector(".rk-who").textContent = "منسق باسم طويل من ثلاث كلمات، الاختبارية"; return [h, e.offsetHeight, q.scrollWidth - q.clientWidth]; }); ok(b[1] <= b[0] && b[2] <= 0, `${w}: سطر المرسل يلتف مع الوقت العريض ${b}`); }; }
    if (BEFORE) { for (const id of ["k1", "k2", "k3", "k4"]) { await open(id); await shot(id); await close(); } await ctx.close(); continue; }
    const ids = () => p.$$eval(".rk-r", L => L.map(x => x.dataset.rq)), txt = q => p.$eval(q, e => e.innerText).catch(() => "");
    /* اللوحة */
    ok(!(await p.$("#iz-drop")) && !/استقبال طلب/.test(await txt("#view")), `${w}: استقبال الطلب بالصور ما زال ظاهرًا`);
    ok((await ids()).length === 7 && (await ids())[0] === "k4", `${w}: المفتوحة والأهم أولًا: ${await ids()}`);
    ok((await p.$$eval(".rk-t>b", L => L.map(x => +x.textContent))).join() === "6,0,1,32", `${w}: المؤشرات ${await p.$$eval(".rk-t>b", L => L.map(x => x.textContent).join())}`);
    await p.evaluate(() => { const r = S.reqs.find(x => x.id === "k3"); r.data.reply = "أُرسل للجهة"; r.data.reply_at = new Date().toISOString(); S.f.rqt = "rep"; render(); }); await T(); await shot("rep");
    ok((await ids()).join() === "k3" && /تم الرد، لم يكتمل/.test(await txt(".rk-r")) && (await p.$$eval(".rk-t>b", L => L.map(x => x.textContent).join())) === "5,1,1,32", `${w}: ما رُدّ عليه لا ينتقل إلى خانته`);
    await p.evaluate(() => { const r = S.reqs.find(x => x.id === "k3"); delete r.data.reply; delete r.data.reply_at; S.f.rqt = "open"; render(); }); await T();
    const rows = await p.$$eval(".rk-r", L => Object.fromEntries(L.map(x => [x.dataset.rq, x.innerText])));
    for (const [id, re] of [["k1", [/ط-51/, /نشاط جديد/, /منسق أول/, /شرح الأربعين/, /مسجد التجربة، السالمية/, /محاضر أول/, /ومعه نشاط آخر/, /ينقصه: النشاط 2/, /أُرسل .*\d:\d\d/]], ["k2", [/استبدال خطيب/, /مسجد الجمعة/, /خطيب بديل/]], ["k3", [/حجز قاعة/, /ورشة تجريبية/, /مسرح الجاليات/, /5:00/]], ["k4", [/تجديد موافقة/, /2606-0001/, /متأخر/, /المسؤول/]], ["k8", [/استفسار/, /متى يصدر التصريح/]], ["k9", [/نشاط غير مسجل/]]]) for (const x of re) ok(x.test((rows[id] || "").replace(/\u00A0/g, " ")), `${w}: صف ${id} بلا ${x}`);
    /* v757: كتاب الطلب ظاهر في صفه، ومسار المعاملة أول ما يُرى داخل الطلب لا داخل السجل المطوي */
    ok(/لم يظهر كتابه في وثيقة/.test(rows.k5) && !/كتابه/.test(rows.k1), `${w}: طلب بلا كتاب لا ينبّه: ${rows.k5}`);
    await p.evaluate(() => { const r = S.reqs.find(x => x.id === "k5"); r.data.letters = [{ id:"w1", no:"2612-0001", date:addDays(TODAY, -6), acts:[1] }]; render();
      (window.__DB.rpcFns ||= {}).tx_flow = a => a.p_id !== "k5" ? null : { ref:"rq:k5", no:"ط-47", kind:"طلب منسق", status:"بانتظار الموافقة", open:true, next:"انتظار رد الجهة", tok:"wq:w1", why:"", due:addDays(TODAY, 8), late:0, steps:[{ t:"request", l:"طلب المنسق", st:"done", tok:"req:k5", at:TODAY }, { t:"wq", l:"كتاب الطلب", st:"done", tok:"wq:w1", n:"2612-0001" }, { t:"approval", l:"الموافقة", st:"now" }, { t:"act", l:"النشاط", st:"wait" }, { t:"permit", l:"التصريح", st:"wait" }] }; }); await T();
    ok(/ننتظر الرد منذ 6 أيام/.test((await txt('.rk-r[data-rq="k5"]')).replace(/\u00A0/g, " ")), `${w}: كتاب الطلب لا يظهر في صفه: ${await txt('.rk-r[data-rq="k5"]')}`); if (SHOTS) await (await p.$('.rk-r[data-rq="k5"]')).screenshot({ path:path.join(SHOTS, `rq-letter-${w}.png`) });
    await p.evaluate(() => { const r = S.reqs.find(x => x.id === "k5"); r.data.letters[0].cut = [{ act:1, why:"ينتهي الدرس عند أذان العشاء" }]; render(); }); await T(); ok(/ينتهي الدرس عند أذان العشاء[^]*استثنته الجهة/.test(await txt('.rk-r[data-rq="k5"]')), `${w}: المستثنى لا يظهر`); await p.evaluate(() => { delete S.reqs.find(x => x.id === "k5").data.letters[0].cut; render(); }); await T();
    await open("k5"); const fl = await p.evaluate(() => { const f = document.querySelector(".drawer-b .flow"); return { ok:!!f && f.offsetHeight > 0 && f.previousElementSibling?.className === "rd5-h", t:f?.innerText || "" }; }); ok(fl.ok && /2612-0001/.test(fl.t), `${w}: مسار المعاملة ليس أول الطلب ${JSON.stringify(fl)}`); await shot("flow"); await close();
    await p.evaluate(() => { const r = S.reqs.find(x => x.id === "k5"); r.data.acts.push({ ...r.data.acts[0], title:"درس بلا كتاب" }); S.rxx = "k5"; render(); }); await T(); { const t = await txt('.rk-r[data-rq="k5"]'); ok(/بلا كتاب/.test(t) && /تأكد من إرسال كتاب النشاط الباقي/.test(t), `${w}: الخطوة التالية تخالف الحالة: ${t}`); if (SHOTS) await (await p.$('.rk-r[data-rq="k5"]')).screenshot({ path:path.join(SHOTS, `rq-next-${w}.png`) }); }
    await p.fill("#rqq", "2612-0001"); await T(700); ok((await ids()).join() === "k5", `${w}: البحث برقم الكتاب: ${await ids()}`); await p.evaluate(() => { S.reqs.find(x => x.id === "k5").data.acts.pop(); S.rxx = ""; S.f.rqq = ""; S.f.rqt = "open"; render(); }); await T();
    await p.selectOption("[data-rxst]", "معتمد"); await T(); ok((await ids()).length === 25, `${w}: الترقيم`); await p.click("[data-rxn]"); await T(); ok((await ids()).length === 31, `${w}: عرض المزيد`);
    await p.selectOption("[data-rxst]", "all"); await T(); await p.selectOption('[data-rxf="rqk"]', "حجز قاعة"); await T(); ok((await ids()).join() === "k3", `${w}: تصفية النوع`);
    await p.evaluate(() => { go("permits"); }); await T(); await p.evaluate(() => go("inbox")); await T(); ok((await ids()).join() === "k3", `${w}: التصفية لا تبقى بعد العودة`); await p.click("[data-rxclr]"); await T(); await p.click("[data-rxfo]"); await T(); await p.selectOption("[data-rxst]", "all"); await T();
    await p.selectOption('[data-rxf="rxs"]', "old"); await T(); ok((await ids())[0] === "z29", `${w}: الترتيب التصاعدي`); await p.selectOption('[data-rxf="rxs"]', "new"); await p.selectOption('[data-rxf="rxd"]', "1"); await T(); ok(!(await ids()).some(x => /^z|k6|k7/.test(x)), `${w}: تصفية التاريخ`); await p.click("[data-rxclr]"); await T();
    await p.fill("#rqq", "خطيب بديل"); await T(500); ok((await ids()).join() === "k2", `${w}: البحث باسم البديل`); await p.fill("#rqq", "لا شيء كهذا"); await T(500); ok(/لا طلبات تطابق/.test(await txt(".rk-0")), `${w}: الحالة الفارغة`); await p.click("[data-rxclr]"); await T();
    const prv = await p.evaluate(() => { const o = { t:S.f.rqt, x:S.rxx }; S.f.rqt = "all"; S.rxx = "k7"; render(); return o; }); await T(); await T();   /* v413: من رفض ومتى، وما كان سيتغيّر */
    { const m = await txt(".rk-more"); ok(/رُفض بواسطة موظف تجريبي/.test(m), `${w}: لا يظهر من رفض الطلب`); ok(/ما كان سيتغيّر لو اعتُمد/.test(m) && /كان: الهاتف القديم/.test(m) && /أصبح: الهاتف: 50000003/.test(m), `${w}: لا تظهر تفاصيل تحديث البيانات`);
      if (process.env.SHOTS) await (await p.$('article[data-rq="k7"]')).screenshot({ path:path.join(process.env.SHOTS, `rq-decided-${w}.png`) }); }
    await p.evaluate(o => { S.f.rqt = o.t; S.rxx = o.x; render(); }, prv); await T();
    await p.click('[data-rxx="k1"]'); await T(); ok(/نبذة تجريبية/.test(await txt(".rk-more")) && /النشاط 2 من 2/.test(await txt(".rk-more")) && !(await p.evaluate(() => !$("#drawer").hidden)), `${w}: التوسع في القائمة`); await shot("expand"); await p.click('[data-rxx="k1"]'); await T();
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي في القائمة`);
    /* التفاصيل: لا حقل يضيع، والترتيب ثابت */
    const want = { k1:["منسق أول", "مركز الاختبار", "50000001", "شرح الأربعين", "نبذة تجريبية عن الدرس", "مسجد التجربة", "السالمية", "حولي", "الاثنين، الأربعاء", "بعد صلاة المغرب", "محاضر أول", "معتمد", "من 20 إلى 50", "مسجد ثانٍ", "الجمعة", "أقل من 20", "ملاحظة المنسق", "النشاط 1 من 2", "النشاط 2 من 2", "بيانات ناقصة"],
      k2:["مسجد الجمعة", "خطيب أساسي", "خطيب بديل", "50000002", "سفر", "الجمع (2)"], k3:["مسرح الجاليات", "ورشة تجريبية", "5:00", "7:00", "40", "مكبر صوت"], k4:["الموافقة السابقة", "المطلوب", "2606-0001", "العقيدة", "تأكيد الاستلام للمنسق", "إسناد الطلب"], k6:["تغيير الوقت", "تم التعديل"], k7:["عضو أول", "50000003"], k8:["متى يصدر التصريح؟"], k9:["2605-0009", "البداية", "النهاية"] };
    for (const [id, L] of Object.entries(want)) { await open(id); const t = await p.evaluate(() => [...document.querySelectorAll(".rd5")].map(x => x.textContent + " " + [...x.querySelectorAll("textarea")].map(y => y.value).join(" ")).join(" ")); for (const x of L) ok(t.includes(x), `${w}: تفاصيل ${id} بلا «${x}»`);
      const o = await p.evaluate(() => [...document.querySelectorAll(".rd5>*")].map(x => x.dataset.rd5 || x.className.split(" ")[0])); ok(id === "k8" ? o.join() === "rd5-h,reply,log" : o[0] === "rd5-h" && o.indexOf("who") > 0 && o[o.length - 1] === "rd5-s" && o.indexOf("log") < o.length - 1, `${w}: ترتيب أقسام ${id}: ${o}`); ok(await p.evaluate(() => [...document.querySelectorAll(".drawer-b *")].every(e => { const r = e.getBoundingClientRect(); return !r.width || r.right <= innerWidth + 2; })), `${w}: ${id} خارج الشاشة`);
      if (["k1", "k4"].includes(id)) { await shot(id); await p.evaluate(() => { const b = $(".drawer-b"); b.scrollTop = b.scrollHeight / 2; }); await T(200); await shot(id + "-mid"); } await close(); }
    await open("k1"); ok(await p.$("#rq-files a"), `${w}: المرفق بلا رابط`); await p.click('[data-rd5="need"]'); ok(/النشاط 2: الوقت، المحاضر/.test(await p.inputValue("#rq-reply")), `${w}: نص طلب الاستكمال`); await p.click('[data-rd5="send"]'); await T(900); ok(await p.evaluate(() => { const r = S.reqs.find(x => x.id === "k1"); return r.status === "جديد" && /نرجو استكمال/.test(r.data.reply) && r.data.acts.length === 2; }), `${w}: طلب الاستكمال غيّر الحالة أو لم يُحفظ`);
    await p.click('.rd5-n [data-rf340="ack"]'); await T(900); ok(await p.evaluate(() => !!S.reqs.find(x => x.id === "k1").data.ack), `${w}: تأكيد الاستلام`); await close();
    /* الاستفسار: زر واحد يرسل الرد ويغلقه، ولا يُغلق بلا رد */
    await open("k8"); const bt = await p.evaluate(() => [...document.querySelectorAll("#drawer .drawer-f .btn")].map(x => x.textContent.trim())); ok(bt[0] === "إرسال الرد وإغلاق الاستفسار" && bt.length <= 2 && !(await p.$('#drawer [data-rd5="no"],#drawer [data-rf340="ack"],#drawer .rd5-e')), `${w}: أزرار الاستفسار: ${bt}`); await shot("inquiry");
    await p.fill("#rq-reply", ""); await p.click('[data-rd5="send"]'); await T(); ok(await p.evaluate(() => S.reqs.find(x => x.id === "k8").status) === "جديد", `${w}: أُغلق الاستفسار بلا رد`); await p.fill("#rq-reply", "يصدر بعد الموافقة"); await p.click('[data-rd5="send"]'); await T(700); ok(await p.evaluate(() => { const r = S.reqs.find(x => x.id === "k8"); return r.status === "مكتمل" && r.data.reply === "يصدر بعد الموافقة" && $("#drawer").hidden; }), `${w}: لم يُغلق الاستفسار بالرد`);
    await p.evaluate(async()=>{
      const t = new Date().toISOString(), d={src:"portal",kind:"استفسار",comm:"جالية التجربة",coord:"منسق التجربة",subj:"استفسار تجريبي"};
      const fresh={id:"reply-q",no:84,dept:"com_m",created_at:t,updated_at:t,data:d,status:"جديد",files:[]};
      const later = { ...fresh, id:"reply-q2", no:85 };
      __DB.requests.push(...JSON.parse(JSON.stringify([fresh, later]))); S.reqs.push(fresh, later);
      __DB.rpcFns.staff_portal_inbox=()=>__DB.requests.filter(r=>r.data.src==="portal"&&!["مكتمل","معتمد","مرفوض","ملغى"].includes(r.status)).map(r=>({k:"request",id:r.id,no:r.no,at:r.created_at,comm:r.data.comm,sum:{status:r.status,kind:r.data.kind,subj:r.data.subj}}));
      go("inbox",{rqt:"act"});render();
    });
    /* v807: من القائمة نفسها إلى الرد فالمكتملة، بلا نسخة ثانية في صفحة الحسابات */
    const row = id => p.locator(`.rk-r[data-rq="${id}"]`); await row("reply-q").waitFor();
    for (const [id, no] of [["reply-q", "84"], ["reply-q2", "85"]]) { const content = await row(id).innerText(); ok(content.includes("ط-" + no) && content.includes("استفسار تجريبي") && !content.includes("مكرر"), `${w}: لم يظهر الطلب ${id} مستقلًا: ${content}`); }
    await row("reply-q").locator(".rk-tt").click();
    await p.fill("#rq-reply","هذا رد تجريبي ظاهر في البوابة"); await p.locator('[data-rd5="send"]').click();
    await p.waitForFunction(()=>S.reqs.find(x=>x.id==="reply-q")?.status==="مكتمل"); await T(500);
    ok((await row("reply-q").count()) === 0 && (await row("reply-q2").count()) === 1, `${w}: المجاب بقي في «لم يُرد عليها» أو اختفى الآخر`);
    await p.locator('.rk-t[data-rqt="done"]').click(); await T(); ok((await row("reply-q").count()) === 1 && /مكتمل/.test(await row("reply-q").innerText()), `${w}: السؤال لم ينتقل للمكتملة`); ok((await row("k5").count()) === 0, `${w}: المرفوع للإدارة ظهر مكتملًا (ط-47)`);
    if(SHOTS) await row("reply-q").screenshot({path:path.join(SHOTS,`rb-done-${w}.png`)});
    await p.locator('.rk-t[data-rqt="بانتظار الموافقة"]').click(); await T(); ok((await row("k5").count()) === 1, `${w}: المرفوع ليس في «بانتظار الموافقة»`);
    await p.evaluate(() => { S.f.pvt = "inbox"; go("portal"); }); await T(); ok((await p.locator("#view .rk-r, #view .pin-r").count()) === 0, `${w}: الطلبات مكررة في صفحة الحسابات`);
    await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL req-board\n" + errs.join("\n")); process.exit(1); } console.log("PASS req-board");
})().catch(e => { console.error(errs.join("\n"), String(e).slice(0, 200)); process.exit(1); });
