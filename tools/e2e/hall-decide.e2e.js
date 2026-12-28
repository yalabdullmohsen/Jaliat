// v382: قرار حجز القاعة الوارد من البوابة: النموذج لا يؤكد حجزًا بلا قرار، والقرار يُكتب على الطلب، وبيانات الحجز لا تضيع عند الحفظ، وشاشة «صندوق عملي» على الجوال.
// التشغيل: node tools/e2e/hall-decide.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/hall-decide.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const seed = () => { const D = window.__DB, day = new Date(Date.now() + 17 * 864e5).toISOString().slice(0, 10), at = new Date().toISOString(), H = t => ({ id:"gm-women", day, from:"14:00", to:"20:00", name:"مسرح الجاليات، المسجد الكبير", type:"محاضرة", title:t, people:80 });
  const R = (id, no, t, status) => ({ id, no, dept:"com_m", status, files:[], created_at:at, updated_at:at, data:{ src:"portal", kind:"حجز قاعة", comm:"جالية الاختبار", coord:"منسق الاختبار", phone:"-", acts:[], date:at.slice(0, 10), subj:"حجز قاعة: " + t, hall:H(t), notes:`${t} (محاضرة)\n${day} من 14:00 إلى 20:00\nالحضور المتوقع: 80\nطاولة وثلاثة كراسٍ` } });
  const B = (id, no, t) => ({ id, dept:"com_m", hall:"gm-women", day, t_from:"14:00:00", t_to:"20:00:00", status:"طلب بلا موافقة", created_by:null, created_at:at, updated_at:at, data:{ req:no, src:"portal", comm:"جالية الاختبار", type:"محاضرة", title:t, people:80, contact:"منسق الاختبار" } });
  D.requests = [R("rq1", 28, "ورشة الاختبار", "مرفوض"), R("rq2", 29, "لقاء الاختبار", "قيد المراجعة"), { ...R("rq3", 30, "درس", "جديد"), data:{ src:"portal", kind:"جديد", comm:"جالية الاختبار", coord:"منسق الاختبار", acts:[], subj:"طلب درس ديني" } }];
  D.bookings = [B("bk1", 28, "ورشة الاختبار"), { ...B("bk2", 29, "لقاء الاختبار"), hall:"thunayan" }]; D.requests[1].data.hall={...D.requests[1].data.hall,id:"thunayan",name:"مسرح ثنيان الغانم"}; const dm = day.split("-").reverse().join("/").replace(/\/0?(\d+)\//, "/$1/"), W = o => ({ dept:"com_m", refs:[], links:[], status:"", synced_at:at, ...o });   /* كتاب حجز لليوم نفسه ورده، وكتاب ليوم آخر لا يظهر */
  D.watheqa_docs = [...(D.watheqa_docs || []), W({ id:"hw1", no:"2699-0001", dir:"out", kind:"طلب", subj:"طلب حجز قاعة علي ثنيان الغانم للجالية الهندية", body:`حجز القاعة يوم الجمعة ${dm} من الساعة 5:00م`, doc_date:"01/12/2026" }), W({ id:"hw2", no:"2699-0001-02", dir:"in", kind:"رد", parent:"hw1", subj:"رد", body:"نحيطكم علمًا بأن التاريخ متاح", doc_date:"02/12/2026" }), W({ id:"hw3", no:"2699-0009", dir:"out", kind:"طلب", subj:"طلب حجز قاعة علي ثنيان الغانم للجالية الهندية", body:"يوم 1/1/2020", doc_date:"01/12/2026" })]; };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(process.env.CHROMIUM_EXEC ? {executablePath:process.env.CHROMIUM_EXEC} : {});
  for (const w of [395, 1280]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript(seed); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`));
    const shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `hall-${n}-${w}.png`) }), T = s => p.waitForTimeout(s || 350);
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); go("myinbox"); }); await T(600); await shot("inbox");
    const g = await p.evaluate(() => { const h = document.querySelector(".ib-head"), b = h.querySelector("b"), t = document.getElementById("title"); const a = h.getBoundingClientRect(), c = b.getBoundingClientRect(), cs = getComputedStyle(h); return { pad:a.right - c.right, card:parseFloat(cs.borderRightWidth) > 0, cut:t.scrollWidth - t.clientWidth }; });
    ok(!g.card || g.pad >= 10, `${w}: عنوان البطاقة ملتصق بحافتها (${g.pad})`); ok(g.cut <= 1, `${w}: عنوان الصفحة مقصوص (${g.cut})`);
    /* نموذج الحجز المعلّق: الحالة كما هي، والحفظ لا يؤكد ولا يحذف ربط الطلب */
    await p.evaluate(() => bkForm("bk1")); await T(); await shot("form");
    ok(!await p.$("[data-hlok]") && /موقوف مؤقتًا/.test(await p.locator(".drawer-b").innerText()), `${w}: قاعة المسجد الكبير تظهر متاحة`);
    ok(await p.$eval("#bk-st", e => e.value) === "طلب بلا موافقة", `${w}: نموذج الحجز المعلّق يعرض حالة أخرى`); ok(!await p.$("[data-bkwa]"), `${w}: رسالة تأكيد لحجز بلا قرار`);
    ok(await p.$eval("#bk-cnt", e => e.value) === "80" && await p.$eval("#bk-coord", e => e.value) === "منسق الاختبار", `${w}: العدد أو المنسق غير ظاهر`);
    await p.click("[data-bksave]"); await T(); let x = await p.evaluate(() => __DB.bookings.find(b => b.id === "bk1"));
    ok(x.status === "طلب بلا موافقة" && x.data.req === 28 && x.data.src === "portal", `${w}: الحفظ غيّر القرار أو قطع الربط: ${JSON.stringify(x)}`);
    /* قرار الحجز من طلبه (صار «صندوق عملي» للعمل الشخصي وحده، fbc0bb4e): فيه تأكيد واعتذار، والقرار يُكتب على الطلب */
    await p.evaluate(() => { document.querySelector("#drawer [data-close]")?.click(); openLink("req:rq2"); }); await T(600); await shot("decide");
    { const txt = await p.locator(".drawer-b").innerText(); ok(/جالية الاختبار/.test(txt) && /8:00 م/.test(txt), `${w}: بيانات الحجز بلا جالية أو وقت نهاية`); }
    ok(await p.evaluate(() => document.querySelector(".rd5>.rd5-go").firstElementChild.matches(".rn2-hall") && [...document.querySelectorAll(".rn2-need li")].map(x => x.textContent).join() === "طاولة وثلاثة كراسٍ"), `${w}: بيانات الطلب ليست أولًا أو التجهيزات ناقصة`);
    { const lt = await p.locator(".rn2-lt").allInnerTexts(); ok(lt.length === 1 && /2699-0001/.test(lt[0]) && /القاعة متاحة في هذا اليوم/.test(lt[0]), `${w}: كتاب الحجز ورده لا يظهران في الطلب: ${JSON.stringify(lt)}`); }
    { const v = await p.evaluate(() => { const r = { created_at: "2026-12-21T09:00:00Z" }, w = d => ({ id: "z", no: "2699-0009", doc_date: d }), ok = { id: "y", no: "2699-0009-02", doc_date: "10/12/2026", body: "تاريخ الحجز متاح" }, no = { ...ok, body: "نعتذر، القاعة محجوزة" };
        return [hallPrior(r, { w: w("09/12/2026"), rep: ok }), hallPrior(r, { w: w("27/12/2026"), rep: ok }), hallPrior(r, { w: w("09/12/2026"), rep: no }), /سبق طلب هذا الموعد/.test(hallLetterRow({ w: w("09/12/2026"), rep: ok }, r))]; });
      ok(JSON.stringify(v) === "[true,false,false,true]", `${w}: حجز سابق لجهة أخرى: ${JSON.stringify(v)}`); }
    /* اعتماد حجز من كتاب وثيقة: تُفتح بطاقته لاختيار الجالية */
    { const v = await p.evaluate(async () => { const r0 = sb.rpc, l0 = loadBks, v0 = S.view; sb.rpc = (f, a) => f === "wqx_review_decide" ? Promise.resolve({ data: { ok: true, hall: "booked" } }) : r0.call(sb, f, a);
        loadBks = async () => { S.bks = [...S.bks.filter(x => x.id !== "wqb"), { id: "wqb", hall: HALLS[0].id, day: addDays(TODAY, 9), t_from: "17:00:00", t_to: "18:00:00", status: "مؤكد", created_at: new Date().toISOString(), data: { src: "watheqa", title: "حجز" } }]; };
        const b = document.createElement("button"); b.dataset.wqxrev = "1"; b.dataset.ok = "1"; document.body.append(b); b.click(); await new Promise(z => setTimeout(z, 500)); const out = [S.view, S.form?.kind, S.form?.id];
        b.remove(); sb.rpc = r0; loadBks = l0; S.bks = S.bks.filter(x => x.id !== "wqb"); closeDrawer(); go(v0); return out; });
      ok(JSON.stringify(v) === '["halls","bk","wqb"]', `${w}: بطاقة الحجز لا تُفتح بعد اعتماده من وثيقة: ${JSON.stringify(v)}`); await p.evaluate(() => openLink("req:rq2")); await T(600); }
    ok(await p.$("[data-hlok]") && await p.$("[data-hlno]"), `${w}: لا زر قرار`); await p.click("[data-hlok]"); await T();
    /* المتصفح يكتب الحجز وحده؛ الطلب والرد يكتبهما الخادم (hall_bk_sync) فلا يختلفان */
    x = await p.evaluate(() => ({ b:__DB.bookings.find(b => b.id === "bk2").status, l:S.bks.find(b => b.id === "bk2").status, r:__DB.requests.find(r => r.id === "rq2").status, n:ibCollect().some(o => o.key === "bk:bk2") }));
    ok(x.b === "مؤكد" && x.l === "مؤكد" && x.r === "قيد المراجعة" && !x.n, `${w}: القرار لم يُسجل، أو كتب المتصفح الطلب بنفسه: ${JSON.stringify(x)}`);
    /* v749: الاعتذار بسبب: يُقترح السبب من الواقع، ويُختار أو يُكتب أو يُترك، ويُحفظ مع الحجز */
    await p.evaluate(() => { document.querySelector("#drawer [data-close]")?.click(); openLink("req:rq1"); }); await T(600); await p.click("[data-hlno]"); await T();
    ok(await p.evaluate(() => __DB.bookings.find(b => b.id === "bk1").status) === "طلب بلا موافقة" && await p.locator('[data-hop] [aria-pressed="true"]').getAttribute("data-howhy") === "القاعة موقوفة مؤقتًا", `${w}: لا سبب مقترح، أو أُلغي قبل التأكيد`);
    await p.click('[data-howhy^="تعارض"]'); await p.fill("[data-hotxt]", "فعالية للوزارة."); await T(); ok(/السبب: تعارض مع حجز آخر في الوقت نفسه، فعالية للوزارة\. يمكنكم/.test(await p.locator(".ho-m").innerText()), `${w}: معاينة الرسالة`); await shot("why");
    ok(await p.evaluate(() => { const d = document.querySelector(".drawer-b"); return d.scrollWidth <= d.clientWidth + 1; }), `${w}: خانة السبب تتجاوز العرض`);
    await p.click("[data-hlno]"); await T(); x = await p.evaluate(() => __DB.bookings.find(b => b.id === "bk1")); ok(x.status === "ملغى" && x.data.off_reason === "تعارض مع حجز آخر في الوقت نفسه، فعالية للوزارة" && x.data.req === 28, `${w}: السبب لم يُحفظ: ${JSON.stringify(x)}`);
    /* من نموذج الحجز المؤكد: ضغطتان، وبلا سبب جائز */
    await p.evaluate(() => bkForm("bk2")); await T(); await p.click("[data-bkdel]"); await T(); ok(await p.locator("#bk-ho [data-hop]").isVisible(), `${w}: لا خانة سبب في نموذج الحجز`); await shot("why-form"); await p.click("[data-bkdel]"); await T();
    x = await p.evaluate(() => __DB.bookings.find(b => b.id === "bk2")); ok(x.status === "ملغى" && !("off_reason" in x.data) && x.data.src === "portal", `${w}: الإلغاء بلا سبب: ${JSON.stringify(x)}`);
    await p.evaluate(()=>go("halls")); await T();
    ok(await p.locator('button.hall-c[data-bknew^="gm-"][disabled]').count()===3,`${w}: إحدى قاعات المسجد الكبير لا تزال متاحة`);
    ok(await p.locator('button.hall-c[data-bknew="thunayan"]:not([disabled])').count()===1,`${w}: توقفت قاعة ثنيان خطأً`);
    await shot("pause"); await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL hall-decide\n" + errs.join("\n")); process.exit(1); } console.log("PASS hall-decide: قرار الحجز ونموذجه وشاشة الصندوق");
})().catch(e => { console.error(e); process.exit(1); });
