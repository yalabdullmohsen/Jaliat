// v741: نافذة طلب المنسق قالب واحد. ما يحتاج الخادم يُسأل عنه معًا، والتنبيهات المهمة ظاهرة، والاعتماد مقفل حتى يرد الخادم، ولا يكتب طلب متأخر فوق نافذة أخرى
// التشغيل: SHOTS=/tmp/x node tools/e2e/req-form.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const LAG = 400;
const setup = LAG => { S.me = S.me || { id:"u1", role:"admin", name:"موظف الاختبار" }; S.admin = true; S.canWrite = true; $("#login").hidden = true; $("#app").hidden = false;
  const now = "2026-12-26T09:00:00Z", c = S.comms?.[0]?.name || "الهندية", m = S.mosques?.[0]?.id || "m1", ack = { ack:{ at:now, by:"u1" } }, act = { type:"درس ديني", mosque:m, days:[1], time:TIMES[0], lect:"محاضر تجريبي" };
  const base = { src:"portal", comm:c, coord:"منسق تجريبي", phone:"50000001", by:{ name:"منسق تجريبي", role:"المنسق" } }, R = (id, no, kind, d, st = "جديد") => ({ id, no, status:st, dept:"com_m", created_at:now, updated_at:now, files:[], data:{ ...base, kind, ...d } });
  S.acts.set("rf1", { type:"درس ديني", days:[1], ...[...S.acts.values()][0], n:951, comm:c, mosque:m, doc:"", status:"ملغى" }); derive(); S.permits.push({ id:"rfp", no:"P-951", act_id:"rf1", until:"2099-01-01", data:{ sheikh:"محاضر", mosque:"مسجد" } });
  S.reqs = [R("f1", 901, "جديد", { acts:[act], notes:"ملاحظة" }), R("f2", 902, "تجديد", { renew_of:"9999-1" }), R("f3", 903, "إيقاف", { act_ref:"rf1", ...ack }, "معتمد"), R("f4", 904, "إيقاف", { act_ref:"rf1" }), R("f5", 905, "جديد", { acts:[act], notes:"Please approve our weekly lesson" }), R("f6", 906, "استفسار", { notes:"متى يصدر التصريح" })];
  window.__DB.requests = S.reqs.map(r => ({ ...r, data:{ ...r.data } })); window.POL = { dept:"com_m", required:true, can_approve:true };
  const lag = (q, ms = LAG) => new Promise(r => setTimeout(r, ms)).then(() => q), rpc = sb.rpc.bind(sb), from = sb.from.bind(sb); window.__asked = [];
  const F = { injaz_approval_policy:() => window.POL, req_journey:() => ({ cur:0, stages:[{ k:"in", t:"الاستلام", at:now }, { k:"permit", t:"التصريح", typ:3 }] }), act_edit_preview:() => ({ ed:"stop", n:951, type:"درس ديني", mosque:"مسجد", changes:[], issues:[] }), tx_flow:() => ({ ref:"TX-1", open:true, next:"مراجعة", tok:"req:x", steps:[{ l:"الطلب", st:"now" }, { l:"الكتاب", st:"wait" }] }) };
  sb.rpc = (n, a) => { window.__asked.push([n, performance.now()]); return F[n] ? lag({ error:null, data:F[n](a) }) : rpc(n, a); }; };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch();
  for (const w of [390, 1280]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:900 }, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`)); const shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `rf-${n}-${w}.png`) });
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await p.waitForTimeout(1000);
    await p.evaluate(setup, LAG); await p.evaluate(() => document.querySelectorAll("#tg,.tour,.wn-pop,#tr-card,#tr-ov").forEach(x => x.remove()));
    const has = s => p.evaluate(s => !!document.querySelector("#drawer:not([hidden]) " + s), s), tx = s => p.evaluate(s => document.querySelector("#drawer " + s)?.textContent || "", s);
    /* 1) طلب بلا بطاقة قرار: يظهر فورًا قبل أي رد، والاعتماد مقفل حتى الرد */
    let x = await p.evaluate(() => { window.__p = reqForm("f1"); return new Promise(r => setTimeout(() => r({ body:!!document.querySelector(".rd5-h"), ap:document.querySelector("[data-rqapprove]")?.disabled }), 100)); });
    ok(x.body, `${w}: محتوى الطلب انتظر الخادم بلا حاجة`); ok(x.ap === true, `${w}: زر الاعتماد مفتوح قبل رد الخادم`);
    await p.evaluate(() => window.__p); ok(await p.evaluate(() => document.querySelector("[data-rqapprove]").disabled === false), `${w}: زر الاعتماد لم يُفتح للمخوّل`);
    await p.waitForFunction(() => document.querySelector('#drawer [data-rd5="log"] .flow'), null, { timeout:5000 }).catch(() => errs.push(`${w}: مسار المعاملة ليس في سجل المعاملة`));
    ok(!await has(".rd5-e .flow") && await has('[data-rd5="log"] .jr2') && await has('[data-rd5="log"] .rd5-l li'), `${w}: السجل ناقص`); ok(!await has("[data-aitr]"), `${w}: زر الترجمة على طلب عربي`); await shot("new");
    /* 2) تجديد موافقة غير مسجلة: التنبيه ظاهر لا داخل قسم مطوي */
    await p.evaluate(() => reqForm("f2")); ok(/غير مسجلة في «الموافقات»/.test(await tx(".rd5-go")), `${w}: تنبيه الموافقة غير المسجلة مخفي`); await shot("renew");
    /* 3) إيقاف معتمد وتصريحه سارٍ: زر فتح التصريح موجود */
    x = await p.evaluate(async () => { window.__asked = []; await reqForm("f3"); const t = Object.fromEntries(window.__asked); return Math.abs(t.act_edit_preview - t.injaz_approval_policy); });
    ok(await has('.ae354 [data-permit="rfp"]'), `${w}: ضاع زر فتح التصريح بعد الإيقاف`); ok(x < 100, `${w}: أسئلة الخادم متتابعة لا معًا: ${Math.round(x)} م.ث`); await shot("stop");
    /* 4) غير المخوّل: القرار مقفل والسبب مكتوب، ولا يختار «معتمد» */
    await p.evaluate(() => { window.POL = { dept:"com_m", required:true, can_approve:false, decide:[] }; return reqForm("f4"); });
    ok(await p.evaluate(() => document.querySelector('[data-ae354="ok"]')?.disabled && !document.querySelector("[data-rqapprove]") && ![...document.querySelector("#rq-st").options].some(o => o.value === "معتمد")) && /الاعتماد الرسمي لرئيس القسم/.test(await tx(".drawer-f")), `${w}: قفل الاعتماد لغير المخوّل`);
    /* 5) نص أجنبي: زر الترجمة يظهر */
    await p.evaluate(() => reqForm("f5")); ok(await has("[data-aitr]"), `${w}: لا زر ترجمة لنص إنجليزي`);
    /* 6) رد متأخر لطلب سابق لا يكتب فوق ما فُتح بعده، ولا يعيد فتح نافذة أُغلقت */
    await p.evaluate(() => { const a = reqForm("f4"), b = reqForm("f6"); return Promise.all([a, b]); }); await p.waitForTimeout(LAG + 200); ok(/ط-906/.test(await tx(".drawer-h h3")) && !await has(".ae354") && await has("#rq-reply") && !await has("[data-rqsave]"), `${w}: طلب متأخر كتب فوق المفتوح`); await shot("inq");
    await p.evaluate(() => { const a = reqForm("f4"); closeDrawer(); return a; }); await p.waitForTimeout(200); ok(await p.evaluate(() => $("#drawer").hidden && !S.form), `${w}: طلب متأخر أعاد فتح النافذة`);
    /* 7) نشاط تالف في البيانات: الطلب يُفتح ولا يعلق على «جارٍ التجهيز» */
    for (const bad of [[null], [{ days:"1" }], [{ alt:"x" }]]) { await p.evaluate(bad => { S.reqs[0].data.acts = bad; return reqForm("f1"); }, bad); ok(!await has(".rd5-wait") && (await has("[data-rqdel]") || await has(".drawer-b .check.bad")), `${w}: بيانات تالفة علّقت الطلب ${JSON.stringify(bad)}`); }
    await p.evaluate(() => { S.reqs[0].data.acts = []; });
    /* 8) اطلاع فقط: بلا أزرار تغيّر الطلب */
    await p.evaluate(() => { S.canWrite = false; return reqForm("f1"); }); ok(!await p.evaluate(() => document.querySelector("#drawer").querySelector("[data-rqadd],[data-rqedit],[data-rqrm],[data-rq2wa],[data-rqdone],[data-rqsave],[data-rqapprove],[data-rf340],[data-rqdel]")), `${w}: أزرار كتابة لحساب اطلاع`);
    await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL\n" + errs.join("\n")); process.exit(1); } console.log("req-form: ok");
})().catch(e => { console.error(e); process.exit(1); });
