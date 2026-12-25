// v391: درس تصريحه ساري أو جُدِّد لا يُطلب تجديده في البوابة ولا يدخل كتاب التجديد. v711: لا مطالبة بالتجديد عند الموظف في أي شاشة
// التشغيل: node tools/e2e/renew-cover.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/renew-cover.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const DAY = n => new Date(Date.now() + n * 864e5 + 108e5).toISOString().slice(0, 10);
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch({ args:["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  for (const [w, lang] of [[390, "ar"], [1280, "ar"], [390, "en"]]) { const tag = `portal ${lang} ${w}`, sent = {};
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:844 }, deviceScaleFactor:w < 500 ? 2 : 1, serviceWorkers:"block", timezoneId:"Asia/Kuwait" });
    await ctx.addInitScript(l => { localStorage.setItem("pc-tg1", "1"); localStorage.setItem("pc-tg2", "1"); if (l !== "ar") localStorage.setItem("pc-lang", l); }, lang);
    const A = (id, mosque, o) => ({ id, type:"درس ديني", title:"شرح الأربعين", mosque, area:"السالمية", gov:"حولي", days:[5], time:"بعد صلاة المغرب", lect:"محاضر أول", ...o });
    const cov = { until:DAY(170), due:false, pno:"JL-T-1", pu:DAY(170), by:"N1" };
    const ME = { ok:true, comm:"الاختبارية", dept:"com_m", me:{ id:"a1", name:"منسق الاختبار", role:"منسق" }, mosques:[{ name:"مسجد النور", area:"السالمية", gov:"حولي" }],
      acts:[A("O1", "مسجد مجدد", { doc:"1", end:DAY(-3), status:"منتهٍ", grp:"past", ren:cov }), A("N1", "مسجد مجدد", { doc:"2", end:DAY(170), status:"قائم", grp:"now" }), A("O3", "مسجد النور", { doc:"3", end:DAY(10), status:"قائم", grp:"now" })],
      approvals:[{ no:"1", end:DAY(-3), answer:null, due:false, rend:DAY(170), acts:[A("O1", "مسجد مجدد", cov)] }, { no:"2", end:DAY(170), answer:null, due:false, rend:DAY(170), acts:[A("N1", "مسجد مجدد", { until:DAY(170), due:false, pno:"JL-T-1", pu:DAY(170) })] },
        { no:"3", end:DAY(10), answer:null, due:true, rend:DAY(10), acts:[A("O2", "مسجد مغطى", cov), A("O3", "مسجد النور", { until:DAY(10), due:true })] }],
      permits:[{ id:"p1", no:"JL-T-1", code:"c", act:"N1", mosque:"مسجد مجدد", until:DAY(170) }], requests:[], team:[], news:[], circulars:[], accounts:[] };
    const RES = { portal_me:() => ME, portal_me_submit:() => ({ ok:true, no:9 }), portal_me_permits:() => ({ ok:true, permits:[] }) };
    await ctx.route(u => !u.href.startsWith(base), rt => { const q = rt.request(), u = q.url(), fn = (/\/rpc\/(\w+)/.exec(u) || [])[1]; if (fn && q.method() === "POST") (sent[fn] = sent[fn] || []).push(JSON.parse(q.postData() || "{}"));
      return rt.fulfill({ status:200, contentType:"application/json", headers:{ "access-control-allow-origin":"*", "access-control-allow-headers":"*", "access-control-allow-methods":"*" }, body:JSON.stringify(fn ? (RES[fn] ? RES[fn]() : []) : {}) }); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${tag}: ${e.message}`)); const T = s => p.waitForTimeout(s || 400), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `rc-${n}-${lang}-${w}.png`), fullPage:true });
    await p.goto(`${base}/portal.html#s=11111111-1111-1111-1111-111111111111`); await T(1500); await p.evaluate(() => { document.getElementById("tg")?.remove(); tab = "home"; draw(); }); await T(600); await shot("home");
    const R = await p.$$eval('[data-ra="نعم"]', L => L.map(x => x.dataset.no)); ok(R.join() === "3", `${tag}: أزرار التجديد: ${R}`);
    const tx = await p.$eval(".ph-todo", x => x.innerText); ok(/مسجد النور/.test(tx) && !/مسجد (مغطى|مجدد)/.test(tx), `${tag}: «ما ينتظرك» فيه درس مغطى: ${tx}`);
    ok(!(await p.evaluate(() => [...document.querySelectorAll("button,h2,b")].some(x => /التقرير الشهري/.test(x.textContent)))), `${tag}: التقرير الشهري ظاهر`);
    await p.evaluate(() => { tab = "msg"; sub.msg = "rep"; draw(); }); await T(600); await shot("rep"); ok(await p.evaluate(() => !document.querySelector('[data-form="rep"],[data-srmode]') && !document.getElementById("rep") && !document.querySelector("[data-srstart],.sr,[data-sub=rep]")), `${tag}: تقرير الخطبة الملغى ما زال يظهر`);
    await p.evaluate(() => { tab = "new"; kind = "تجديد"; draw(); }); await T(); ok((await p.$$eval("#ren option", L => L.filter(x => !x.disabled).map(x => x.value))).join() === ",3", `${tag}: قائمة التجديد`);
    await p.selectOption("#ren", "3"); await T(); ok((await p.$$eval('[data-k="mosRaw"]', L => L.map(x => x.value))).join() === "مسجد النور" && await p.$eval('[data-k="lect"]', x => x.value) === "محاضر أول" && await p.$eval("#ren", x => x.value) === "3", `${tag}: التعبئة من الموافقة`); await shot("new");
    ok(await p.$eval("#ren-n", x => getComputedStyle(x).display !== "none" && x.innerText.length > 20), `${tag}: الشرح مخفي`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${tag}: تمرير أفقي`);
    await p.evaluate(() => { tab = "acts"; sub.acts = "list"; AVF = "past"; draw(); }); await T(500); await shot("acts"); ok(/JL-T-1/.test(await p.evaluate(() => document.body.innerText)), `${tag}: الدرس المجدد بلا تصريحه`);
    if (lang !== "ar") ok(!/جُدِّد|تظهر هنا/.test(await p.evaluate(() => document.body.innerText)), `${tag}: نص بلا ترجمة`);
    await p.evaluate(() => { I.approvals.forEach(a => a.due = false); tab = "new"; kind = "تجديد"; ref = ""; acts = [{}]; draw(); }); await T(); ok(await p.evaluate(() => !document.getElementById("ren") && !document.querySelector('[data-kind="تجديد"]') && kind === "جديد"), `${tag}: التجديد ظاهر قبل موعده في «طلب جديد»`); await p.evaluate(() => { tab = "home"; draw(); }); await T(600); ok(await p.evaluate(() => !document.querySelector('[data-svk="تجديد"],[data-ra]') && !!document.querySelector('[data-svk="جديد"]')), `${tag}: التجديد ظاهر قبل موعده في الرئيسية`); await shot("none"); await ctx.close(); }
  /* الموظف */
  for (const w of [395, 1280]) { const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript(d => { const D = window.__DB; D.rpcFns = Object.assign(D.rpcFns || {}, { staff_lesson_cover:() => [{ act:"zA", until:d, pid:"p", pno:"JL-T-1", by:"zN", n:"900", doc:"Z-2" }] }); }, DAY(170)); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message} ${(e.stack || "").split("\n").slice(1, 4).join(" ")}`)); const T = s => p.waitForTimeout(s || 400), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `rc-${n}-staff-${w}.png`) });
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    await p.evaluate(async () => { await lcLoad(); const c = S.E.find(e => e.comm)?.comm, mk = (id, doc, m) => ({ cf:[], issues:[], days:[], ...S.E[0], id, doc, n:id, comm:c, mosName:m, lect:"محاضر " + m, status:"مجدول", live:true, gov:"حولي" });
      S.docs.unshift({ no:"Z-1", comm:c, end:addDays(TODAY, 5) }, { no:"Z-3", comm:c, end:addDays(TODAY, 6) }); S.E.push(mk("zA", "Z-1", "المغطى"), mk("zB", "Z-3", "الباقي"), { ...mk("zA", "Z-3", "المغطى") }); go("home"); }); await T(900); await shot("renew");
    const r = await p.evaluate(() => ({ k:rnLetters("Z-3").map(x => x.n + x.html).join(), b:rnBlock("Z-3") }));
    ok(/الباقي/.test(r.k) && !/المغطى/.test(r.k), `${w}: كتاب التجديد فيه درس مغطى`); ok(/JL-T-1/.test(r.b), `${w}: صندوق الكتاب`);
    for (const v of ["home", "renew", "docs", "acts", "tasks", "radar"]) { const t = await p.evaluate(async v => { go(v); await new Promise(r => setTimeout(r, 700)); return document.querySelector("#view").innerText; }, v); await shot("staff-" + v);
      const m = /[^\n]*(جدّد|تذكير التجديد|بلا مهمة تجديد|لا طلب تجديد|تذكير المنسق|تنتهي خلال \d+ يومًا ولم)[^\n]*/.exec(t); ok(!m, `${w} ${v}: مطالبة بالتجديد عند الموظف: ${m && m[0]}`); }
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`); await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL renew-cover\n" + errs.join("\n")); process.exit(1); } console.log("PASS renew-cover");
})().catch(e => { console.error(e); process.exit(1); });
