// v680 (أمر يوسف 23/12/2026: «يعلق في الفتح»): لا يعلق الفتح مع قفل جلسة محبوس، ولا ملف متوقف، ولا صفحة استعادها المتصفح مجمّدة. بيانات اصطناعية.
const path = require("node:path"), http = require("node:http"), fs = require("node:fs"), assert = require("node:assert/strict");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright"), ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".woff2":"font/woff2" };
(async () => {
  let stall = () => false, hits = 0;
  const srv = http.createServer((q, r) => { if (stall(q.url)) return; const f = path.join(ROOT, q.url.split("?")[0].replace(/^\/+/, "") || "index.html"); if (/index\.html$/.test(f)) hits++; fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch();
  const open = async (fake, init) => { hits = 0; const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:390, height:844 }, locale:"ar-KW", timezoneId:"Asia/Kuwait", serviceWorkers:"block" }); await ctx.route(u => !u.href.startsWith(base) || (fake && /vendor\/supabase-js/.test(u.href)), rt => rt.fulfill({ status:200, contentType:"text/javascript", body:"" }));
    if (fake) { await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("start91:u1", "1"); }); for (const x of ["seed.js", "fake.js"]) await ctx.addInitScript({ path:path.join(__dirname, x) }); } if (init) await ctx.addInitScript(init); const p = await ctx.newPage(); const t = Date.now(); await p.goto(base + "/index.html", { waitUntil:"commit" }); return { ctx, p, sec:() => ((Date.now() - t) / 1000).toFixed(1) }; };
  const ready = p => p.waitForFunction(() => !document.getElementById("splash"), null, { timeout:45000 });
  // 1) نافذة أخرى تحبس قفل الجلسة للأبد، بمكتبة الدخول الحقيقية: تظهر شاشة الدخول
  { const o = await open(false); await ready(o.p); const p2 = await o.ctx.newPage(); await o.p.evaluate(() => { void navigator.locks.request("lock:jaliyat-auth", () => new Promise(() => {})); }); const t = Date.now(); await p2.goto(base + "/index.html", { waitUntil:"commit" }); await ready(p2); const s = (Date.now() - t) / 1000; assert.ok(await p2.locator("#login").isVisible()); assert.ok(s < 12, "قفل محبوس: " + s); console.log("قفل محبوس", s.toFixed(1)); await o.ctx.close(); }
  // 2) app-more.js متوقف في الطلب الأول: يُطلب ثانية ويفتح
  { let n = 0; stall = u => /app-more\.js/.test(u) && n++ === 0; const o = await open(true); await o.p.waitForFunction(() => typeof S === "object" && S.me, null, { timeout:13000 }); console.log("ملف متوقف", o.sec()); await o.ctx.close(); stall = () => false; }
  // 3) app.js متوقف دائمًا: إعادة واحدة تلقائية ثم رسالة بزر، والزر يفتح بعد زوال السبب
  { stall = u => /\/app\.js/.test(u); const o = await open(true); await o.p.waitForSelector("#startup-asset-error", { timeout:40000 }); assert.equal(hits, 2, "إعادة واحدة فقط"); console.log("توقف دائم", o.sec()); if (SHOTS) await o.p.screenshot({ path:SHOTS + "/boot-hang.png" }); stall = () => false; await o.p.click("#startup-asset-error button"); await o.p.waitForFunction(() => typeof S === "object" && S.me, null, { timeout:15000 }); await o.ctx.close(); }
  // 4) صفحة تُركت أثناء الفتح ثم استُعيدت من الذاكرة: تُفتح من جديد فورًا
  { let n = 0; stall = u => /\/app\.js/.test(u) && n++ === 0; const o = await open(true); await o.p.waitForSelector("#splash"); await o.p.waitForTimeout(800); await o.p.evaluate(() => { dispatchEvent(new PageTransitionEvent("pageshow", { persisted:true })); }); await o.p.waitForFunction(() => typeof S === "object" && S.me, null, { timeout:9000 }); console.log("رجوع لصفحة مجمّدة", o.sec()); await o.ctx.close(); stall = () => false; }
  // 5) الفتح العادي: بلا إعادة تحميل
  { const o = await open(true); await o.p.waitForFunction(() => typeof S === "object" && S.me); console.log("عادي", o.sec()); await o.p.waitForTimeout(15000); assert.equal(hits, 1); assert.equal(await o.p.locator("#startup-asset-error").count(), 0); await o.ctx.close(); }
  await b.close(); srv.closeAllConnections(); srv.close(); console.log("boot-hang PASS"); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
