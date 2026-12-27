// v390: وضع الطيران الحقيقي (عامل الخدمة مفعّل): فتح البوابة من الصفر بلا إنترنت، التسجيل، الاستعادة بعد إغلاق الصفحة. ولا يُطلب موقع الجوال ولا يُرسل (v743)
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
  /* الموقع مسموح على هذا الجوال عمدًا: يجب ألا يُطلب */
  await ctx.addInitScript(() => { window.__geo = 0; const G = navigator.geolocation; for (const k of ["watchPosition", "getCurrentPosition"]) G[k] = () => { window.__geo++; return 1; }; localStorage.setItem("pc-tg1", "1"); localStorage.setItem("pc-tg2", "1"); });
  await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic/, rt => { if (down) return rt.abort("internetdisconnected"); const q = rt.request(), fn = (/\/rpc\/(\w+)/.exec(q.url()) || [])[1]; if (fn === "portal_me_sermon") sent.push(JSON.parse(q.postData()).p);
    return rt.fulfill({ status:200, contentType:"application/json", headers:{ "access-control-allow-origin":"*", "access-control-allow-headers":"*", "access-control-allow-methods":"*" }, body:JSON.stringify(/portal-upload/.test(q.url()) ? { ok:true, path:"portal/a1/x.webm", url:"https://nybuospfwbbtejvjivhd.supabase.co/put" } : fn === "portal_me" ? ME : fn === "portal_me_lesson_rec" ? { L1:{ ok:true } } : fn === "portal_me_sermon" ? { ok:true } : fn ? [] : {}) }); });
  let p = await ctx.newPage(); const hook = x => { x.on("pageerror", e => errs.push("JS: " + e.message)); x.on("dialog", d => d.accept()); }; hook(p); const T = s => p.waitForTimeout(s || 500), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `air-${n}.png`) });
  await p.goto(`${base}/portal.html#s=11111111-1111-1111-1111-111111111111`); await T(5000);
  ok(await p.evaluate(async () => { for (const k of await caches.keys()) if (await (await caches.open(k)).match(location.origin + "/portal.html", { ignoreSearch:true }) && (await (await caches.open(k)).keys()).some(r => /portal-air\.js/.test(r.url))) return true; return false; }), "ملفات البوابة لم تُحفظ على الجوال");
  const air = async on => { down = on; await ctx.setOffline(on); };
  /* 1) وضع الطيران ثم فتح البوابة من الصفر */
  await p.close(); await air(true); p = await ctx.newPage(); hook(p); await p.goto(`${base}/portal.html`).catch(e => errs.push("لم تُفتح بلا إنترنت: " + e.message)); await T(2500);
  const open = async () => { await p.evaluate(() => { tab = "msg"; sub.msg = "serm"; SMODE = "lesson"; LS.s("la", "L1"); draw(); }); await T(900); };
  ok(await p.evaluate(() => typeof I === "object" && I && I.acts?.length === 1).catch(() => false), "بيانات المنسق لا تظهر بلا إنترنت"); await open(); await shot("offline");
  const noGeo = async w => ok(await p.evaluate(() => !window.__geo && !document.querySelector("#geo-b,#ov-g,[data-geo]") && !/موقعك|تحديد الموقع/.test(document.body.innerText)), "الموقع ما زال في البوابة: " + w); await noGeo("شاشة التسجيل");
  /* 2) تسجيل كامل في وضع الطيران */
  await p.evaluate(() => recToggle()); await T(6500); ok(await p.locator("#rec-ov").isVisible().catch(() => false), "شاشة التسجيل لم تُفتح"); await noGeo("أثناء التسجيل"); await shot("rec");
  await p.evaluate(() => recToggle()); await T(1500); ok(await p.evaluate(() => QL.length === 1 && !("geo" in QL[0])), "التسجيل المحفوظ: " + await p.evaluate(() => QL.length)); ok(await p.evaluate(async () => !(await QD.all()).some(x => x.rid)), "بقيت أجزاء مؤقتة بعد الحفظ");
  /* 3) إغلاق الصفحة أثناء تسجيل ثانٍ */
  await open(); await p.evaluate(() => recToggle()); await T(11500); await p.close(); p = await ctx.newPage(); hook(p); await p.goto(`${base}/portal.html`); await T(2000);
  await p.evaluate(async () => { for (const x of await QD.all()) if (x.rid) { x.t -= 6e4; await QD.put(x); } await liveBack(); }); await open(); await shot("back");
  ok(await p.evaluate(() => QL.some(x => x.hold && x.size > 3000 && x.secs >= 5 && x.act === "L1")), "التسجيل المنقطع لم يُستعد: " + await p.evaluate(() => JSON.stringify(QL.map(x => [x.hold, x.size, x.secs, x.act]))));
  /* 4) عودة الاتصال: يُرسل المحفوظ وحده، والمستعاد بضغطة صاحبه */
  await air(false); await p.evaluate(() => syncQ()); await T(1500); ok(sent.length === 1 && !("geo" in sent[0]) && sent[0].offline === "1" && sent[0].act === "L1", "الإرسال بعد العودة: " + JSON.stringify(sent));
  await open(); await p.click(".card [data-qsync]"); await T(1500); ok(sent.length === 2 && await p.evaluate(() => !QL.length), "المستعاد لم يُرسل بالضغطة: " + sent.length);
  await noGeo("بعد الإرسال"); await ctx.close();
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL rec-air\n" + errs.join("\n")); process.exit(1); } console.log("PASS rec-air");
})().catch(e => { console.error(e); process.exit(1); });
