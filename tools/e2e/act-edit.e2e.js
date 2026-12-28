// v384: طلب تعديل النشاط يُطبَّق باعتماد واحد، وصفحة التسجيلات بثلاثة تبويبات وبحث بلا «إرسال طلب تسجيل»، وطلب الحساب بلا جالية لا يُرسل قبل اختيارها.
// التشغيل: node tools/e2e/act-edit.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/act-edit.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const seed = () => { const D = window.__DB, at = new Date().toISOString(), b = { src:"portal", kind:"تعديل", comm:"جالية أ", coord:"منسق أ", phone:"-", date:at.slice(0, 10), acts:[], act_ref:"ax1", ack:{ at, by:"u1" } };
  const R = (id, no, d) => ({ id, no, dept:"com_m", status:"قيد المراجعة", files:[], created_at:at, updated_at:at, data:{ ...b, ...d } });
  D.requests = [R("e1", 50, { subj:"تعديل درس", edit:{ ed:"edit", time:"بعد صلاة العصر" }, notes:"الوقت: بعد صلاة العصر" }), R("e2", 51, { subj:"ليس لي", edit:{ ed:"notmine" } }), R("e3", 52, { subj:"تعديل قديم", notes:"نص حر" })];
  D.acts = [{ id:"ax1", dept:"com_m", data:{ n:900, type:"درس ديني", lect:"محاضر قديم", time:"بعد صلاة المغرب", days:[1], comm:"جالية أ", status:"مجدول", mosque:"" } }]; D.refs = D.refs.filter(r => r.id !== "comms").concat({ id:"comms", dept:"com_m", data:{ list:[{ name:"جالية أ" }, { name:"جالية ب" }] } });
  const M = { act:"ax1", n:"900", type:"درس ديني", lect:"محاضر قديم", mosque:"مسجد الاختبار", comm:"جالية أ", permits:0, need_mosque:false };
  const S0 = (id, kind, khatib) => ({ id, dept:"com_m", kind, khatib, comm:"جالية أ", mosque:"مسجد", status:"done", created_at:at, fri:at.slice(0, 10), translation:"نص" });
  D.sermon_recs = [S0("r1", "sermon", "خطيب واحد"), S0("r2", "sermon", "خطيب اثنان"), S0("r3", "lesson", "محاضر ثلاثة")];
  D.rpcFns = Object.assign(D.rpcFns || {}, { act_edit_preview:a => a.p_req === "e1" ? { ...M, ed:"edit", need_comm:false, issues:[], changes:[{ k:"الوقت", from:"بعد صلاة المغرب", to:"بعد صلاة العصر" }, { k:"الأيام", days:true, from:"[1]", to:"[2, 4]" }], permits:1 } : a.p_req === "e2" ? { ...M, ed:"notmine", need_comm:true, issues:["اختر المنسق الذي يتبع له النشاط"], changes:[{ k:"المنسق", from:"جالية أ", to:"؟" }] } : null,
    act_edit_approve:a => { const r = D.requests.find(x => x.id === a.p_req), x = D.acts[0]; r.status = "معتمد"; x.data = { ...x.data, ...(a.p_comm ? { comm:a.p_comm } : { time:"بعد صلاة العصر" }) }; return { req:{ ...r }, act:x }; },
    staff_portal_signups:() => [{ id:"g1", kind:"sheikh", name:"شيخ بلا جالية", civil:"0", phone:"0", status:"pending", at }, { id:"g2", kind:"sheikh", name:"شيخ مقترح", civil:"0", phone:"0", status:"pending", at, guess:"جالية ب" }], staff_portal_accounts:() => [], staff_portal_decide:a => { D.decided = a; return { ok:true }; } }); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(process.env.CHROMIUM_EXEC ? { executablePath:process.env.CHROMIUM_EXEC } : {});
  for (const w of [395, 1280]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript(seed); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`));
    const shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `edit-${n}-${w}.png`) }), T = s => p.waitForTimeout(s || 350);
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); go("inbox"); }); await T(600); await shot("list");
    ok(/كان بعد صلاة المغرب، والمطلوب بعد صلاة العصر/.test(await p.locator("#view").innerText()), `${w}: القائمة لا تعرض ما كان والمطلوب`);
    /* الاعتماد الرسمي لرئيس القسم أو مدير النظام وحدهما (injaz_approval_policy): غيرهما يرى البطاقة وزرّها معطّل، ولا يصل قراره للخادم */
    await p.evaluate(() => { __DB.rpcFns.injaz_approval_policy = () => ({ dept:"com_m", required:true, can_approve:false, approver_role:null }); __DB.calls.length = 0; return reqForm("e1"); }); await p.waitForSelector(".ae354");
    await p.waitForFunction(() => __DB.calls.some(c => c[1] === "injaz_approval_policy")); await T();
    ok(await p.$eval('[data-ae354="ok"]', b => b.disabled), `${w}: زر الاعتماد مفعّل لغير المخوّل`);
    await p.evaluate(async () => { const b = document.querySelector('[data-ae354="ok"]'); b.disabled = false; b.click(); }); await T(); ok(await p.evaluate(() => !__DB.calls.some(c => c[1] === "act_edit_approve") && S.reqs.find(r => r.id === "e1").status !== "معتمد"), `${w}: اعتمد غير المخوّل`);
    await p.evaluate(() => { delete __DB.rpcFns.injaz_approval_policy; closeDrawer(); });
    await p.evaluate(() => reqForm("e1")); await T(500); await shot("card"); let x = await p.evaluate(() => ({ f:document.querySelector(".rd5>.rd5-go").firstElementChild.matches(".ae354"), t:document.querySelector(".ae354-t").innerText, dup:/ما كتبه المنسق|ملاحظات المنسق/.test(document.querySelector("#drawer").innerText), a:document.querySelector("[data-rqapprove]")?.offsetParent }));
    ok(x.f && /بعد صلاة العصر/.test(x.t) && /الثلاثاء، الخميس/.test(x.t), `${w}: بطاقة التعديل: ${JSON.stringify(x)}`); ok(!x.a, `${w}: زر إضافة أنشطة ظاهر في طلب تعديل`);
    await p.click('[data-ae354="ok"]'); await T(500); ok(await p.evaluate(() => S.reqs.find(r => r.id === "e1").status === "معتمد" && S.E.find(e => e.id === "ax1")?.time === "بعد صلاة العصر"), `${w}: النشاط لم يتحدث في الشاشة`);
    /* v752 «كان» و«أصبح»: الفرق ظاهر قبل الاعتماد وبعده، ولا يتكرر في الملاحظات */
    ok(/كان\s*بعد صلاة المغرب\s*سيصبح\s*بعد صلاة العصر/.test(x.t) && !x.dup, `${w}: كان ويصير: ${JSON.stringify(x)}`);
    await p.evaluate(() => { const f = __DB.rpcFns.act_edit_preview; __DB.rpcFns.act_edit_preview = a => a.p_req === "e1" ? { ...f(a), issues:["لا تغيير"], done_at:new Date().toISOString() } : f(a); return reqForm("e1"); }); await T(500); await shot("was");
    ok(/كان\s*بعد صلاة المغرب\s*أصبح\s*بعد صلاة العصر/.test(await p.locator(".ae354-t").innerText()), `${w}: الفرق اختفى بعد الاعتماد`);
    await p.evaluate(() => reqForm("e2")); await T(500); await shot("notmine"); await p.click('[data-ae354="ok"]'); await T(); ok(await p.evaluate(() => S.reqs.find(r => r.id === "e2").status) !== "معتمد", `${w}: اعتُمد بلا منسق`);
    await p.selectOption("#ae354-c", "جالية ب"); await p.click('[data-ae354="ok"]'); await T(500); ok(await p.evaluate(() => S.E.find(e => e.id === "ax1")?.comm) === "جالية ب", `${w}: لم يُنقل النشاط`);
    await p.evaluate(() => reqForm("e3")); await T(400); ok(!await p.$(".ae354") && await p.$(".rq-done:not([hidden])"), `${w}: الطلب القديم بالنص الحر تغيّر`); await p.evaluate(() => closeDrawer());
    /* v696: البيانات الجاهزة تصل نموذج النشاط (كانت تضيع بين الطبقات منذ v205): النسخ، ونشاط من طلب المنسق */
    await p.evaluate(() => actForm("ax1")); await T(); await p.evaluate(() => document.querySelector("[data-dup]").click()); await T(500); await shot("dup");
    x = await p.evaluate(() => ({ id:S.form?.id || null, lect:$("#f-lect")?.value, comm:$("#f-comm")?.value, time:readAct().time, days:readAct().days })); ok(!x.id && x.lect === "محاضر قديم" && x.comm === "جالية ب" && x.time === "بعد صلاة العصر" && x.days.length === 1, `${w}: نسخ النشاط فتح نموذجًا ناقصًا: ${JSON.stringify(x)}`); await p.evaluate(() => { closeDrawer(); LS.del?.("draft"); });
    await p.evaluate(() => { S.rqBack = "e3"; actForm(undefined, { type:"درس ديني", lect:"محاضر الطلب", comm:"جالية أ", days:[2], time:"بعد صلاة المغرب", status:"مجدول" }); S.rqBack = null; }); await T(); x = await p.evaluate(() => [$("#f-lect")?.value, S.form?.rq]); ok(x[0] === "محاضر الطلب" && x[1] === "e3", `${w}: نشاط الطلب بلا بيانات: ${x}`); await p.evaluate(() => { closeDrawer(); LS.del?.("draft"); });
    /* v754: نشاط بمسجد غير مسجل يُحفظ مع مسجده (كان المسجد يُحفظ ثم يتوقف حفظ النشاط) */
    await p.evaluate(() => { S.rqBack = null; closeDrawer(); actForm(undefined, { type:"درس ديني", lect:"محاضر المسجد الجديد", comm:"جالية أ", days:[2], time:"بعد صلاة المغرب", status:"مجدول", start:"2026-12-29", end:"2027-06-01" }); }); await T();
    x = await p.evaluate(async () => { const m = document.querySelector("#f-mos"); if (![...m.options].some(o => o.value === "__new")) m.add(new Option("جديد", "__new")); m.value = "__new"; m.dispatchEvent(new Event("change", { bubbles:true })); document.querySelector("#f-mname").value = "مسجد لم يسجل"; document.querySelector("#f-marea").value = "منطقة تجريبية"; const n = __DB.acts.length; await saveAct0(); const e = __DB.acts.length > n && __DB.acts.at(-1); return { act:!!e, mos:S.mosques.find(m => m.id === e?.data?.mosque)?.name || "" }; });
    ok(x.act && x.mos === "لم يسجل", `${w}: نشاط بمسجد جديد لم يُحفظ: ${JSON.stringify(x)}`); await p.evaluate(() => closeDrawer());
    /* v696: ما ينتظر قرار رئيس القسم يظهر في «صندوق عملي» (كان يُجمع ولا يُعرض)، ولغيره لا يظهر */
    await p.evaluate(() => { closeDrawer(); RCD.items = [{ id:"d1", rec_id:"r1", status:"pending", khatib:"خطيب واحد", reason:"تجربة", by:"موظف", at:new Date().toISOString() }]; RCD.head = false; go("myinbox"); }); await T(700); ok(!/تنتظر قرارك/.test(await p.locator("#view").innerText()), `${w}: قرار الرئيس ظهر لغيره`);
    await p.evaluate(() => { RCD.head = true; render(); }); await T(500); await shot("decide"); x = await p.locator("#view").innerText(); ok(/تنتظر قرارك/.test(x) && /خطيب واحد/.test(x), `${w}: قرار الرئيس لا يظهر: ${x.slice(0, 200)}`);
    await p.click('#view [data-go="sermrec"]'); await T(500); ok(await p.evaluate(() => S.view) === "sermrec", `${w}: زر القرار لا يفتح صفحته`); await p.evaluate(() => { RCD.items = []; RCD.head = false; });
    /* التسجيلات */
    await p.evaluate(() => { S.f.srtab = undefined; go("sermrec"); }); await p.waitForSelector("#sra-r1"); await shot("recs"); x = await p.evaluate(() => ({ tabs:[...document.querySelectorAll("[data-srtab]")].map(b => b.childNodes[0].textContent.trim()), n:document.querySelectorAll(".sr-i").length, month:document.querySelector("#sr-month-filter")?.value, sel:document.querySelectorAll("#view .sr-fl select, #view [data-srf], #view [data-lrsend]").length, t:document.getElementById("view").innerText }));
    ok(JSON.stringify(x.tabs) === JSON.stringify(["تسجيل الخطب", "تسجيل الدروس", "الكل"]) && x.n === 3 && x.month === new Date().toISOString().slice(0, 7) && !x.sel && !/طلب تسجيل|حسب المنسق/.test(x.t), `${w}: صفحة التسجيلات: ${JSON.stringify(x).slice(0, 300)}`);
    await p.click('[data-srtab="lesson"]'); await T(); ok(await p.$$eval(".sr-i", L => L.length) === 1, `${w}: تبويب الدروس`); await p.click('[data-srtab="sermon"]'); await T(); await p.fill("#sr-q", "اثنان"); await T(700); ok(await p.$$eval(".sr-i", L => L.length) === 1, `${w}: البحث`);
    /* كشف المكافآت: إشارة زرقاء على البديل وحده */
    await p.evaluate(() => { const f = "2026-11-06"; S.khatibs.set("kz", { mosque:"مسجد الكشف", pri:"خطيب أساسي", pid:"1".repeat(12) }); S.khatibs.set("ky", { mosque:"مسجد ثانٍ", pri:"غيره", pid:"3".repeat(12) }); SR.loaded = true; SR.rate = 1; SR.tab = "sheet"; SR.y = 2026; SR.m = 10; SR.rows.clear();
      SR.rows.set(f + "|kz", { fri:f, kh_id:"kz", who:"pri", amount:1 }); SR.rows.set(f + "|ky", { fri:f, kh_id:"ky", who:"other", name:"خطيب بديل", pid:"2".repeat(12), amount:1, src:"swap" }); RH.loaded = true; go("rewards"); }); await T(600); await shot("sheet");
    x = await p.$$eval("#sr-sheet tbody tr", L => L.map(r => [r.querySelector(".nm").innerText.includes("خطيب بديل"), !!r.querySelector(".sub-mk")])); ok(x.length === 1 && x.every(v => !v[0] && !v[1]), `${w}: إشارة البديل: ${JSON.stringify(x)}`);
    await p.evaluate(() => {
      const f = "2026-11-06";
      KS.loaded = KT.loaded = KS.ok = KT.ok = true;
      KS.swaps.set(f + "|kz", { fri:f, kh_id:"kz", sub_name:"خطيب مقترح غير مسجّل" });
      SR.rows.set(f + "|kz", { fri:f, kh_id:"kz", who:"pri", name:"الخطيب الذي ألقى", amount:1 });
      render();
    });
    await p.click(".sr-proposals summary"); await p.waitForFunction(() => /الخطيب الذي ألقى/.test(document.querySelector(".sr-proposals")?.innerText || ""), null, { timeout:5000 }).catch(() => {}); await shot("proposals");
    const proposals = await p.locator(".sr-proposals").innerText();
    ok(/مسجد الكشف/.test(proposals) && /خطيب مقترح غير مسجّل/.test(proposals) && /المسجّل أنه خطب: الخطيب الذي ألقى/.test(proposals) && /سجل آلي سابق؛ يحتاج تحققًا/.test(proposals), `${w}: فصل المقترح عن الإلقاء المسجّل`);
    ok(await p.locator("#sr-sheet tbody tr").count() === 1, `${w}: فتح المقترحات لا يضيف صفًا إلى الكشف`);
    await p.evaluate(() => KS.swaps.delete("2026-11-06|kz"));
    /* صفحة الاستبدالات */
    await p.evaluate(() => { const sw = (fri, kh, sub) => KS.swaps.set(fri + "|" + kh, { fri, kh_id:kh, orig_name:"خطيب أساسي", sub_name:sub, reason:"سفر" }); KS.loaded = KT.loaded = true; sw(addDays(nextFri(), 7), "kz", "بديل قادم"); sw("2026-11-06", "ky", "خطيب بديل");
      S.reqs.push({ id:"sx", no:60, status:"جديد", created_at:new Date().toISOString(), data:{ kind:"استبدال خطيب", coord:"منسق أ", acts:[{ mosque:"مسجد الكشف", sub:"بديل معلق", fridays:["2026-12-18"], reason:"مرض" }] } }); go("swaps"); }); await T(600); await shot("swaps");
    x = await p.evaluate(() => ({ n:document.querySelectorAll(".sw-r").length, tab:document.querySelector(".vg-bar .on")?.textContent, t:document.getElementById("view").innerText })); ok(x.n === 3 && x.tab === "استبدالات الخطبة" && /بديل معلق/.test(x.t) && /بديل قادم/.test(x.t) && /مقترح؛ يحتاج مراجعة/.test(x.t), `${w}: صفحة الاستبدالات: ${JSON.stringify(x).slice(0, 400)}`);
    await p.selectOption("#sw355-m", "ky"); await p.click("[data-sw355new]"); await T(500); ok(await p.evaluate(() => S.form?.kind === "kswap" && S.form.id === "ky"), `${w}: استبدال جديد لا يفتح`); await p.evaluate(() => closeDrawer());
    /* طلبات الحسابات */
    await p.evaluate(async () => { await paLoad(); S.f.pvt = "sign"; go("portal"); }); await T(600); await p.click('[data-sgok="g1"]'); await T(); ok(await p.$eval('[data-sgok="g1"]', b => b.textContent) === "موافقة" && await p.$("#sg-c-g1.sg-need"), `${w}: طلب بلا جالية تجاوز الاختيار`); await shot("sign");
    ok(await p.$eval("#sg-c-g2", e => e.value) === "جالية ب", `${w}: الجالية المقترحة غير مختارة`); await p.evaluate(() => { waOpen = () => {}; }); await p.click('[data-sgok="g2"]'); await p.click('[data-sgok="g2"]'); await T(); ok(await p.evaluate(() => __DB.decided?.p_comm) === "جالية ب", `${w}: لم يُرسل القرار`);
    await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL act-edit\n" + errs.join("\n")); process.exit(1); } console.log("PASS act-edit: تعديل النشاط والتسجيلات وطلبات الحسابات");
})().catch(e => { console.error(e); process.exit(1); });
