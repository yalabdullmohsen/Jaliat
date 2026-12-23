// v390: وضع الطيران الحقيقي (عامل الخدمة مفعّل): فتح البوابة من الصفر بلا إنترنت، التسجيل مع الموقع، الاستعادة بعد إغلاق الصفحة، ثم عرض الموقع للموظف
// التشغيل: node tools/e2e/rec-air.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/rec-air.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2", ".webmanifest":"application/manifest+json" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
(async () => {
  let down = false; const srv = http.createServer((q, r) => { if (down) return q.socket.destroy(); const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch({ args:["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  const ACT = { id:"L1", type:"درس ديني", lect:"محاضر أول", mosque:"مسجد التجربة", days:[0, 1, 2, 3, 4, 5, 6], time:"بعد صلاة المغرب", status:"قائم", grp:"now" }, ME = { ok:true, comm:"الاختبارية", dept:"com_m", me:{ id:"a1", name:"منسق الاختبار", role:"منسق" }, mosques:[{ name:"مسجد التجربة" }], acts:[ACT], approvals:[], permits:[], requests:[], team:[], news:[], circulars:[], accounts:[] };
  const sent = [], ctx = await b.newContext({ bypassCSP:true, viewport:{ width:390, height:844 }, deviceScaleFactor:2, locale:"ar", timezoneId:"Asia/Kuwait", permissions:["microphone", "geolocation"], geolocation:{ latitude:29.33391, longitude:48.07605, accuracy:30 } });
  await ctx.addInitScript(() => { localStorage.setItem("pc-tg1", "1"); localStorage.setItem("pc-tg2", "1"); });
  await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic/, rt => { if (down) return rt.abort("internetdisconnected"); const q = rt.request(), fn = (/\/rpc\/(\w+)/.exec(q.url()) || [])[1]; if (fn === "portal_me_sermon") sent.push(JSON.parse(q.postData()).p);
    return rt.fulfill({ status:200, contentType:"application/json", headers:{ "access-control-allow-origin":"*", "access-control-allow-headers":"*", "access-control-allow-methods":"*" }, body:JSON.stringify(/portal-upload/.test(q.url()) ? { ok:true, path:"portal/a1/x.webm", url:"https://nybuospfwbbtejvjivhd.supabase.co/put" } : fn === "portal_me" ? ME : fn === "portal_me_lesson_rec" ? { L1:{ ok:true } } : fn === "portal_me_sermon" ? { ok:true } : fn ? [] : {}) }); });
  let p = await ctx.newPage(); const hook = x => { x.on("pageerror", e => errs.push("JS: " + e.message)); x.on("dialog", d => d.accept()); }; hook(p); const T = s => p.waitForTimeout(s || 500), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `air-${n}.png`) });
  await p.goto(`${base}/portal.html#s=11111111-1111-1111-1111-111111111111`); await T(5000);
  ok(await p.evaluate(async () => { for (const k of await caches.keys()) if (await (await caches.open(k)).match(location.origin + "/portal.html", { ignoreSearch:true }) && (await (await caches.open(k)).keys()).some(r => /portal-geo\.js/.test(r.url))) return true; return false; }), "ملفات البوابة لم تُحفظ على الجوال");
  const air = async on => { down = on; await ctx.setOffline(on); };
  /* 1) وضع الطيران ثم فتح البوابة من الصفر */
  await p.close(); await air(true); p = await ctx.newPage(); hook(p); await p.goto(`${base}/portal.html`).catch(e => errs.push("لم تُفتح بلا إنترنت: " + e.message)); await T(2500);
  const open = async () => { await p.evaluate(() => { tab = "msg"; sub.msg = "serm"; SMODE = "lesson"; LS.s("la", "L1"); draw(); }); await T(900); };
  ok(await p.evaluate(() => typeof I === "object" && I && I.acts?.length === 1).catch(() => false), "بيانات المنسق لا تظهر بلا إنترنت"); await open(); await shot("offline");
  ok(/حُدد موقعك التقريبي/.test(await p.textContent("#geo-b")), "الموقع لم يُحدد في وضع الطيران: " + await p.textContent("#geo-b"));
  /* 2) تسجيل كامل في وضع الطيران */
  await p.evaluate(() => recToggle()); await T(6500); ok(await p.locator("#rec-ov").isVisible().catch(() => false), "شاشة التسجيل لم تُفتح"); ok(/حُدد موقعك/.test(await p.textContent("#ov-g").catch(() => "")), "الموقع لا يظهر أثناء التسجيل"); await shot("rec");
  await p.evaluate(() => recToggle()); await T(1500); ok(await p.evaluate(() => QL.length === 1 && QL[0].geo?.lat === 29.3339 && QL[0].geo.acc === 30), "التسجيل المحفوظ بلا موقع: " + await p.evaluate(() => JSON.stringify(QL.map(x => x.geo)))); ok(await p.evaluate(async () => !(await QD.all()).some(x => x.rid)), "بقيت أجزاء مؤقتة بعد الحفظ");
  /* 3) إغلاق الصفحة أثناء تسجيل ثانٍ */
  await open(); await p.evaluate(() => recToggle()); await T(11500); await p.close(); p = await ctx.newPage(); hook(p); await p.goto(`${base}/portal.html`); await T(2000);
  await p.evaluate(async () => { for (const x of await QD.all()) if (x.rid) { x.t -= 6e4; await QD.put(x); } await liveBack(); }); await open(); await shot("back");
  ok(await p.evaluate(() => QL.some(x => x.hold && x.size > 3000 && x.secs >= 5 && x.act === "L1")), "التسجيل المنقطع لم يُستعد: " + await p.evaluate(() => JSON.stringify(QL.map(x => [x.hold, x.size, x.secs, x.act]))));
  /* 4) عودة الاتصال: يُرسل المحفوظ وحده، والمستعاد بضغطة صاحبه */
  await air(false); await p.evaluate(() => syncQ()); await T(1500); ok(sent.length === 1 && sent[0].geo?.lat === 29.3339 && sent[0].offline === "1" && sent[0].act === "L1", "الإرسال بعد العودة: " + JSON.stringify(sent));
  await open(); await p.click(".card [data-qsync]"); await T(1500); ok(sent.length === 2 && await p.evaluate(() => !QL.length), "المستعاد لم يُرسل بالضغطة: " + sent.length);
  /* 5) لا إذن للموقع: التسجيل لا يتوقف، والسبب يصل */
  await ctx.clearPermissions(); await ctx.grantPermissions(["microphone"]); await p.evaluate(() => { GEO.best = null; GEO.err = "denied"; geoStop(); LS.s("geo", ""); }); ok(await p.evaluate(() => JSON.stringify(geoVal())) === '{"err":"denied"}', "سبب غياب الموقع");
  await ctx.close();
  /* الموظف */
  const seed = () => { const D = window.__DB, at = new Date().toISOString(), R = (id, geo, o) => ({ id, comm:"الاختبارية", khatib:"خطيب " + id, mosque:"مسجد التجربة", fri:at.slice(0, 10), path:"portal/x", secs:900, recorded_at:at, created_at:at, kind:"sermon", status:"done", dept:"com_m", proof:{ started:at, ended:new Date(Date.now() + 9e5).toISOString(), rule:"friday", in_rule:true, geo:geo && { at, ...geo } }, ...o }); window.__gl = [{ mosque:"مسجد التجربة", lat:29.3339, lng:48.0761 }]; window.__set = [];
    D.tables = D.tables || {}; D.sermon_recs = [R("r1", { lat:29.334, lng:48.0763, acc:30 }), R("r2", { lat:29.2775, lng:47.9586, acc:40 }), R("r3", { err:"denied" }), R("r4", { lat:29.3328, lng:48.0286, acc:50 }, { mosque:"مسجد آخر" })]; Object.assign(D.tables, { sermon_recs:D.sermon_recs });
    D.rpcFns = Object.assign(D.rpcFns || {}, { mosque_geo_list:() => window.__gl, mosque_geo_set:a => { window.__set.push(a.p_rec); window.__gl.push({ mosque:"مسجد آخر", lat:29.3328, lng:48.0286 }); return { ok:true }; }, rec_open_list:() => [], rec_del_list:() => [] }); };
  for (const w of [395, 1280]) { const c = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:900 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await c.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await c.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("start91:u1", "1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await c.addInitScript({ path:path.join(__dirname, "seed.js") }); await c.addInitScript(seed); await c.addInitScript({ path:path.join(__dirname, "fake.js") });
    const q = await c.newPage(); q.on("pageerror", e => errs.push(`${w}: ${e.message}`)); await q.goto(`${base}/index.html`); await q.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await q.waitForTimeout(900);
    await q.evaluate(() => { document.getElementById("tg")?.remove(); if (!S.srecs.length) S.srecs = window.__DB.sermon_recs; go("sermrec"); }); await q.waitForTimeout(800); const L = await q.$$eval(".gl-b", A => A.map(x => x.innerText.replace(/\s+/g, " ")));
    ok(L.length === 4 && /^في المسجد/.test(L[0]) && /^بعيد عن المسجد 1[23]\.\d كم/.test(L[1]) && /^بلا موقع لم يُسمح/.test(L[2]) && /^قرب حولي/.test(L[3]), `${w}: حالات الموقع: ${L.join(" | ")}`);
    if (SHOTS) { await q.evaluate(() => document.querySelector(".gl-b")?.closest(".sr-i").scrollIntoView()); await q.waitForTimeout(300); await q.screenshot({ path:path.join(SHOTS, `air-staff-${w}.png`) }); }
    ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`); ok(!(await q.$('[data-glset="r1"]')) && await q.$('[data-glset="r4"]'), `${w}: زر الاعتماد`);
    await q.click('[data-glset="r4"]'); await q.waitForTimeout(400); await q.locator("button", { hasText:/^اعتماد$/ }).last().click(); await q.waitForTimeout(800); ok(await q.evaluate(() => __set.join() === "r4") && /^في المسجد/.test((await q.$$eval(".gl-b", A => A.map(x => x.innerText)))[3] || ""), `${w}: اعتماد موقع المسجد`); await c.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL rec-air\n" + errs.join("\n")); process.exit(1); } console.log("PASS rec-air");
})().catch(e => { console.error(e); process.exit(1); });
