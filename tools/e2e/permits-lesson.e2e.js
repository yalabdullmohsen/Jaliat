// v387: التصاريح حسب الدرس (الموظف والبوابة)، إرفاق تصريح جاهز، ما ينقص الدرس، والكتب الإدارية لا تُعرض
// التشغيل: node tools/e2e/permits-lesson.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/permits-lesson.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const DAY = n => new Date(Date.now() + n * 864e5 + 108e5).toISOString().slice(0, 10);
const seed = () => { const D = window.__DB, at = new Date().toISOString(); D.signed = "https://nybuospfwbbtejvjivhd.supabase.co/storage/v1/object/sign/requests/"; window.__att = [];
  D.rpcFns = Object.assign(D.rpcFns || {}, { permit_attach:a => { window.__att.push(a); return { id:"px", no:a.p_no || "EXT-1", act_id:a.p_act, until:a.p_until, revoked:false, dept:"com_m", issued_at:at, issued_by:"u1", code:"AAAABBBB", data:{ ext_path:a.p_path, ext_url:a.p_url, sheikh:"محاضر أول", mosque:"مسجد التجربة، السالمية", kind:"درس ديني" } }; } }); };
const setup = () => { const at = new Date().toISOString(), mk = (id, o) => ({ id, n:9, comm:"الاختبارية - منسق أول", doc:"2612-0001", type:"درس ديني", title:"شرح الأربعين", lect:"محاضر أول", mosName:"مسجد التجربة", mosque:"mx", area:"السالمية", gov:"حولي", days:[1], time:"بعد صلاة المغرب", status:"قائم", live:true, ...o });
  S.docs.push({ no:"2612-0001", date:TODAY, start:TODAY, end:addDays(addMonths(TODAY, 6), -1), comm:"الاختبارية - منسق أول" }); docBy["2612-0001"] = S.docs[S.docs.length - 1]; S.coords.push({ comm:"الاختبارية - منسق أول", name:"منسق أول", role:"منسق", phone:"50000000" });
  const A = [mk("L1"), mk("L2", { lect:"", time:"", title:"" }), mk("L3", { title:"التفسير", lect:"محاضر ثالث" })]; A.forEach(e => { S.E.push(e); S.byId.set(e.id, e); });
  const P = (id, no, act, until, o) => ({ id, no, act_id:act, until, revoked:false, dept:"com_m", issued_at:at, issued_by:"u1", code:"AAAABBBB", data:{ sheikh:"محاضر ثالث", mosque:"مسجد التجربة، السالمية", time:"بعد صلاة المغرب", date:TODAY }, ...o });
  S.permits = [P("p1", "JL-1", "L3", addDays(TODAY, 100)), P("p2", "JL-0", "L3", addDays(TODAY, -10), { issued_at:"2026-05-01T00:00:00Z" })]; S.permitEpoch = ""; S.pdone = new Map(); S.grants = []; };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch();
  for (const w of [395, 1280]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("start91:u1", "1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript(seed); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`));
    const shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `pl-${n}-${w}.png`) }), T = s => p.waitForTimeout(s || 350);
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    await p.evaluate(setup); await p.evaluate(() => { document.getElementById("tg")?.remove(); S.f.ptab = "by"; go("permits"); }); await T(600); await shot("by"); ok(await p.$$eval(".pt-p", L => L.length) === 0 && await p.$$eval(".toolbar.pl-bar", L => L.length) === 1, `${w}: القائمة متداخلة مع «تحتاج تصريح»`);
    const card = async s => p.$$eval(".pl-i", (L, s) => (L.find(x => x.textContent.includes(s)) || {}).innerText || "", s);
    let c = await card("التفسير"); ok(/^درس ديني · التفسير/.test(c) && /محاضر ثالث/.test(c) && /التجربة/.test(c) && /JL-1/.test(c) && /تصاريح سابقة \(1\)/.test(c), `${w}: بطاقة الدرس: ${c}`);
    c = await card("شرح الأربعين"); ok(/قيد الإصدار/.test(c) && /إرفاق تصريح/.test(c), `${w}: الموافقة بلا تصريح: ${c}`); ok(await p.$$eval(".pl-miss", L => L.some(x => /اسم المحاضر/.test(x.textContent) && /الوقت/.test(x.textContent))), `${w}: ما ينقص الدرس لا يظهر`);
    ok(await p.$$eval(".pl-g h3", L => L.some(x => x.textContent === "الاختبارية")) && await p.$$eval(".pl-k summary b", L => L.some(x => x.textContent === "منسق أول")), `${w}: التقسيم حسب الجالية والمنسق`);
    const pn = await p.$('[data-pact="L2"]'); if (pn) { await pn.click(); await T(); ok(!(await p.evaluate(() => S.form?.kind === "permit")), `${w}: فُتح إصدار لدرس ناقص`); await p.evaluate(() => closeDrawer()); await T(); }
    await p.click('[data-pmat="L1"]'); await T(); await shot("attach"); await p.click("[data-pmatgo]"); await T(); ok(!(await p.evaluate(() => __att.length)), `${w}: قُبل بلا ملف`);
    await p.setInputFiles("#pa-f", { name:"t.pdf", mimeType:"application/pdf", buffer:Buffer.from("%PDF-1.4 test") }); await p.fill("#pa-e", DAY(250)); await p.click("[data-pmatgo]"); await T(); ok(!(await p.evaluate(() => __att.length)), `${w}: قُبلت مدة فوق 6 أشهر`);
    await p.fill("#pa-e", DAY(150)); await p.click("[data-pmatgo]"); await T(700); ok(await p.evaluate(() => __att.length === 1 && /^permits\/L1\/[0-9a-f-]{36}\.pdf$/.test(__att[0].p_path) && __att[0].p_url.includes(__att[0].p_path)), `${w}: لم يُرفق`); c = await card("شرح الأربعين"); ok(/EXT-1/.test(c) && !/قيد الإصدار/.test(c), `${w}: التصريح لم يحل محل «قيد الإصدار»: ${c}`);
    /* الكتب الإدارية */
    ok(await p.evaluate(() => wqKeepJal([{ id:"a", no:"2612-1", subj:"طلب درس ديني للجالية الهندية", body:"", refs:[] }, { id:"b", no:"2612-2", subj:"اعتماد إجازة مرضية", body:"", refs:[] }, { id:"c", no:"2612-1-02", subj:"نفيدكم بالموافقة", body:"", refs:["2612-1"] }]).map(x => x.id).join()) === "a,c", `${w}: ترشيح الكتب الإدارية`);
    await p.evaluate(() => go("watheqa")); await T(400); ok(!(await p.$("[data-wqall]")) && !/الإدارية/.test(await p.textContent("#view")), `${w}: زر الكتب الإدارية باقٍ`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`);
    await ctx.close(); }
  /* البوابة */
  for (const [w, lang] of [[390, "ar"], [1280, "ar"], [390, "en"]]) { const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:844 }, deviceScaleFactor:w < 500 ? 2 : 1, serviceWorkers:"block", timezoneId:"Asia/Kuwait" });
    await ctx.addInitScript(l => { localStorage.setItem("pc-tg1", "1"); localStorage.setItem("pc-tg2", "1"); if (l !== "ar") localStorage.setItem("pc-lang", l); }, lang);
    const PM = (id, no, act, o) => ({ id, no, act, kind:"درس ديني", topic:"شرح الأربعين", place:"مسجد التجربة، السالمية، محافظة حولي", sheikh:"محاضر أول", days:[1], time:"بعد صلاة المغرب", issued:DAY(-60), until:DAY(100), status:"ساري", code:"AAAABBBB", ...o });
    const list = { ok:true, pending:[{ k:"act:a9", act:"a9", type:"درس ديني", title:"التفسير", lect:"محاضر ثانٍ", mosque:"النور", area:"حولي", days:[4], time:"بعد صلاة العصر", since:DAY(-1) }],
      permits:[PM("1", "JL-10", "a1"), PM("2", "JL-5", "a1", { until:DAY(-70), status:"منتهٍ" }), PM("3", "EXT-7", "a2", { ext:true, url:"https://nybuospfwbbtejvjivhd.supabase.co/storage/v1/object/sign/requests/x.pdf?token=t", issued:DAY(-2), topic:"العقيدة" }), PM("4", "JL-2", "a3", { until:DAY(-5), status:"منتهٍ", topic:"السيرة" })] };
    const ME = { ok:true, comm:"الاختبارية", dept:"com_m", me:{ name:"منسق الاختبار", role:"منسق" }, mosques:[], acts:[], approvals:[], permits:[], requests:[], team:[], news:[], circulars:[], accounts:[] };
    await ctx.route(u => !u.href.startsWith(base), rt => { const fn = (/\/rpc\/(\w+)/.exec(rt.request().url()) || [])[1]; return rt.fulfill({ status:200, contentType:"application/json", body:JSON.stringify(fn === "portal_me" ? ME : fn === "portal_me_permits" ? list : fn ? [] : {}) }); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`portal ${w}: ${e.message}`)); await p.goto(`${base}/portal.html#s=11111111-1111-1111-1111-111111111111`); await p.waitForTimeout(1500);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); tab = "permits"; draw(); }); await p.waitForTimeout(700); if (SHOTS) await p.screenshot({ path:path.join(SHOTS, `pl-portal-${lang}-${w}.png`), fullPage:true });
    const C = await p.$$eval(".pl-c", L => L.map(x => x.innerText)); ok(C.length === 3, `portal ${lang}: ${C.length} بطاقات`);
    if (lang === "ar") { ok(/التفسير/.test(C[0]) && /تمت الموافقة، التصريح قيد الإصدار/.test(C[0]), `portal: الجديد أولًا: ${C[0]}`); ok(/EXT-7/.test(C[1]) && /JL-10/.test(C[2]), `portal: الترتيب: ${C.join(" | ")}`); ok(!/JL-5|JL-2(?!\d)/.test(await p.evaluate(() => document.body.innerText)), "portal: المنتهي لا يُعرض ولو أرسله الخادم"); }
    else ok(!/[؀-ۿ]/.test(C[0].replace(/شرح الأربعين|التفسير|العقيدة|السيرة|محاضر \S+|مسجد النور|حولي|النور|،/g, "")), `portal en: نص عربي متبقٍّ: ${C[0]}`);
    ok(await p.$eval('.pl-c a[href*="storage/v1"]', a => a.rel.includes("noopener")).catch(() => false), `portal ${lang}: رابط الملف المرفق`); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `portal ${w}: تمرير أفقي`); await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL permits-lesson\n" + errs.join("\n")); process.exit(1); } console.log("PASS permits-lesson");
})().catch(e => { console.error(e); process.exit(1); });
