// v747: قاعدة البيانات: بحث واحد متساهل على كل السجلات، وكل اسم ومكان يُضغط؛ وبحث الجاليات
// التشغيل: SHOTS=/tmp/x node tools/e2e/dbase.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const setup = () => { S.me = S.me || { id:"u1", role:"admin" }; S.admin = S.canWrite = true; const at = new Date().toISOString(), C = ["الهندية المليبارية", "البنغالية"];
  S.comms = C.map(n => ({ name:n })); commNames.length = 0; commNames.push(...C);
  S.mosques = [["m1", "أحمد الجابر", "السالمية", "حولي"], ["m2", "عبد الله المبارك", "الصالحية", "العاصمة"], ["m3", "الهدى", "الرميثية", "حولي"]].map(([id, name, area, gov]) => ({ id, name, area, gov })); for (const m of S.mosques) mosBy[m.id] = m;
  S.coords = [{ name:"منسق الاختبار", comm:C[0], role:"منسق", phone:"50000001", status:"نشط" }]; S.khatibs.clear(); S.khatibs.set("k1", { mosque:"الهدى", area:"الرميثية", gov:"حولي", comm:C[1], pri:"خطيب تجريبي أول", pph:"50000001", pid:"280010112345", bak:"لا يوجد" });
  S.docs = [{ no:"2612-1001", comm:C[0], subj:"موافقة دروس", start:addDays(TODAY, -10), end:addDays(TODAY, 90) }]; docBy["2612-1001"] = S.docs[0]; S.acts.clear();
  S.acts.set("a1", { n:11, type:"درس ديني", title:"أحكام الصلاة", days:[1], time:TIMES[0], comm:C[0], mosque:"m1", gov:"حولي", lect:"محمد التجريبي / سالم الثاني", status:"مجدول", start:addDays(TODAY, -9), end:addDays(TODAY, 80), doc:"2612-1001" });
  S.acts.set("a2", { n:12, type:"محاضرة", days:[2], time:TIMES[0], comm:C[1], mosque:"m2", gov:"العاصمة", lect:"يوسف الثالث", status:"مجدول", start:addDays(TODAY, -9), end:addDays(TODAY, 80) }); derive();
  S.permits = [{ id:"p1", no:"JL-20261201-001", act_id:"a1", until:addDays(TODAY, 80), issued_at:at, data:{ sheikh:"محمد التجريبي", mosque:"أحمد الجابر" } }]; S.reqs = [{ id:"r1", no:77, status:"جديد", created_at:at, updated_at:at, files:[], dept:"com_m", data:{ src:"portal", kind:"جديد", comm:C[0], coord:"منسق الاختبار", acts:[{ type:"محاضرة", mosRaw:"مسجد جديد", lect:"زائر", area:"بيان" }] } }];
  S.wq = Array.from({ length:1200 }, (_, i) => ({ id:"w" + i, no:"2612-" + (5000 + i), dir:i % 2 ? "in" : "out", subj:"كتاب تجريبي", body:(i === 700 ? "عبارة نادرة جدا " : "") + "نص الكتاب الطويل للتجربة ".repeat(50), doc_date:"01/12/2026", created_at:at })); S.bks = [];
  S.perms = ["iban_edit", "iban_view", "comms_coords"]; S.coords.push({ name:"خطيب تجريبي رشيد", comm:C[1], role:"نائب منسق", phone:"+965 50000001", status:"نشط" }); S.pacc = [{ id:"x1", name:"خطيب تجريبي أول", role:"نائب", comm:C[1], phone:"50000001", civil:"••••2345", ready:true, last:at }];
  RH.kb = new Map([["280010112345", { cid:"280010112345", name:"خطيب تجريبي أول", bank:"بنك التجربة", iban:"KW00TEST0000000000000000000000" }]]); RH.loaded = true; go("datacenter"); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch();
  for (const w of [390, 1280]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:900 }, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`)); const T = n => p.waitForTimeout(n || 450), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `db-${n}-${w}.png`) });
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(1000); await p.evaluate(setup); await p.evaluate(() => document.querySelectorAll("#tg,.tour,.wn-pop,#tr-card,#tr-ov").forEach(x => x.remove())); await T(); await shot("all");
    const titles = () => p.$$eval(".db-t", A => A.map(x => x.textContent)), find = async q => { await p.fill("#dbq", q); await T(); return titles(); };
    ok((await titles()).length >= 10 && await p.$$eval(".db-g", A => A.length) === 8, `${w}: الأقسام: ${await p.$$eval(".db-g h3", A => A.map(x => x.textContent).join())}`);
    let L = await find("محمد السالميه"); await shot("find"); ok(L.some(t => t === "محمد التجريبي") && L.some(t => /#11/.test(t)) && L.some(t => /أحمد الجابر/.test(t)) === false, `${w}: كلمتان غير متجاورتين: ${L}`); ok(await p.$$eval(".dbp mark", A => A.length) > 0, `${w}: لا إبراز`);
    for (const [q, re] of [["عبدالله", /عبد الله المبارك/], ["الرميثيه", /الهدى/], ["تجريبى اول", /خطيب تجريبي أول/], ["280010112345", /خطيب تجريبي أول/], ["٢٦١٢-١٠٠١", /موافقة 2612-1001/], ["مسجد احمد الجابري", /أحمد الجابر/], ["زائر بيان", /ط-77/], ["عبارة نادرة", /كتاب 2612-5700/]]) { L = await find(q); ok(L.some(t => re.test(t)), `${w}: «${q}»: ${L.slice(0, 5)}`); }
    L = await find("محمدد"); ok(L.some(t => /محمد التجريبي/.test(t)) && /أقرب النتائج/.test(await p.textContent(".dbp")), `${w}: حرف زائد: ${L}`);
    ok(await p.evaluate(() => { S.reqs[0].status = "معتمد"; return dbRows().find(r => r.k === "req").st === "معتمد"; }), `${w}: حالة الطلب قديمة`);
    const ms = await p.evaluate(() => { S.f.dbq = "محمد المبارك"; const t = performance.now(); vDbase(); return performance.now() - t; }); ok(ms < 400, `${w}: البحث بطيء: ${Math.round(ms)}`);
    L = await find("لا وجود لهذا"); ok(!L.length && /لا سجل يطابق/.test(await p.textContent(".dbp")), `${w}: بلا نتيجة`); await p.click("[data-dbclr]"); await T(); ok(await p.inputValue("#dbq") === "" && (await titles()).length >= 10, `${w}: المسح`);
    /* الشخص سجل واحد: خطيب ونائب منسق وحساب وآيبان، وأمام كل بيان تعديله. والهاتف المشترك مع اسم مختلف لا يجمع شخصين */
    for (const q of ["خطيب تجريبي أول", "KW00TEST", "280010112345", "تجريبي رشيد"]) { L = await find(q); ok(L[0] === "خطيب تجريبي أول" && L.filter(t => /^خطيب/.test(t)).length === 1, `${w}: الشخص بالبحث «${q}»: ${L}`); }
    { const t = await p.textContent(".pe-d"); for (const x of ["خطيب تجريبي رشيد", "280010112345", "نائب منسق", "خطيب أساسي", "KW00TEST0000000000000000000000", "بنك التجربة", "حساب البوابة"]) ok(t.includes(x), `${w}: ينقص بطاقة الشخص: ${x}`); await shot("person"); }
    for (const [sel, id] of [["[data-khben]", "[data-bnsave]"], ["[data-ibed]", "#ib-iban"], ['.pe-e[data-open^="co:"]', "#l-name"]]) { await p.locator(".pe-d " + sel).first().click(); await T(700); ok(await p.locator("#drawer " + id).count() > 0, `${w}: التعديل ${sel}`); await p.evaluate(() => closeDrawer()); await T(); }
    ok(await p.evaluate(() => { const k = S.khatibs.get("k1"); S.khatibs.set("k1", { ...k, pph:"50000000" }); return dbRows().find(r => r.t === "خطيب تجريبي أول").ph === "50000000"; }), `${w}: التعديل لا يظهر فورًا`); await p.evaluate(() => { S.khatibs.set("k1", { ...S.khatibs.get("k1"), pph:"50000001" }); });
    /* لا يُجمع شخصان: السميّ بلا رقم مدني لا يأخذ آيبان غيره، والسميّان بهاتفين وجاليتين، وآخر أربعة أرقام مختلفة */
    ok(await p.evaluate(() => { const keep = [S.coords, S.pacc, RH.kb, new Map(S.khatibs)], C = commNames; S.khatibs.set("k9", { mosque:"الهدى", comm:C[0], pri:"سمي الاختبار الأول" }); RH.kb = new Map([...RH.kb, ["290010112345", { cid:"290010112345", name:"سمي الاختبار الأول", iban:"x" }]]);
      S.coords = [...S.coords, { name:"سمي ثان", comm:C[0], phone:"50000001" }, { name:"سمي ثان", comm:C[1], phone:"50000000" }]; S.pacc = [...S.pacc, { id:"x9", name:"خطيب تجريبي أول", role:"شيخ", comm:C[0], civil:"••••9999" }];
      const n = t => peGroups().filter(g => g.some(x => x.name === t)).length, r = [n("سمي الاختبار الأول"), n("سمي ثان"), n("خطيب تجريبي أول")]; [S.coords, S.pacc, RH.kb] = keep; S.khatibs.clear(); keep[3].forEach((v, k) => S.khatibs.set(k, v)); return r.join(); }) === "2,2,2", `${w}: جُمع شخصان مختلفان`);
    await p.click("[data-dbclr]"); await T(); await p.locator('[data-dbk="per"]').first().click(); await T(); await p.click('[data-dbr="co"]'); await T(); ok((await titles()).length === 2, `${w}: تصفية المنسقين: ${await titles()}`); await shot("people"); await p.click('[data-dbk=""]'); await T();
    ok(await p.locator('.ng339-b [data-nav="datacenter"] .nv-new').count() === 1, `${w}: القائمة بلا «جديد»`);
    /* الضغط: المكان يبحث، والاسم يفتح ملفه، والسجل نافذته */
    await find("احكام الصلاه"); await p.locator(".db-x", { hasText:/^السالمية$/ }).first().click(); await T(); ok(await p.inputValue("#dbq") === "السالمية" && (await titles()).some(t => /أحمد الجابر/.test(t)), `${w}: ضغط المنطقة`);
    await p.locator('[data-dbk="act"]').first().click(); await T(); await p.locator(".db-t", { hasText:"#11" }).first().click(); await T(); ok(await p.evaluate(() => !$("#drawer").hidden && S.form?.kind === "act"), `${w}: فتح النشاط`); await p.evaluate(() => closeDrawer()); await T();
    await p.locator(".db-x", { hasText:"سالم الثاني" }).first().click(); await T(); ok(await p.evaluate(() => !$("#drawer").hidden && /سالم الثاني/.test($("#drawer").innerText)), `${w}: فتح المحاضر الثاني`); await p.evaluate(() => closeDrawer()); await T();
    await p.locator(".db-x", { hasText:"أحمد الجابر" }).first().click(); await T(700); ok(await p.evaluate(() => S.view === "p360" && /أحمد الجابر/.test($("#view").innerText)), `${w}: ملف المسجد: ${await p.evaluate(() => S.view)}`);
    ok(await p.evaluate(() => { go("datacenter"); return document.documentElement.scrollWidth <= innerWidth + 1; }), `${w}: تمرير أفقي`);
    /* الجاليات */
    await p.evaluate(() => go("comms")); await T(); const cards = () => p.$$eval(".ccard h3", A => A.map(x => x.textContent)); ok((await cards()).length === 2 && await p.locator("#cmq").isVisible(), `${w}: خانة بحث الجاليات`); await shot("comms");
    await p.fill("#cmq", "مليباريه"); await T(); ok((await cards()).join() === "الهندية المليبارية", `${w}: بحث الجالية: ${await cards()}`); await p.fill("#cmq", "خطيب الهدي"); await T(); ok((await cards()).join() === "البنغالية", `${w}: بحث الجالية بالخطيب والمسجد: ${await cards()}`); await p.fill("#cmq", "غير موجودة"); await T(); ok(/لا جالية تطابق/.test(await p.textContent("#view")) && await p.locator("#cmq").isVisible(), `${w}: جالية بلا نتيجة`);
    await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL dbase\n" + errs.join("\n")); process.exit(1); } console.log("PASS dbase");
})().catch(e => { console.error(e); process.exit(1); });
