// v401: رفض طلب الحساب بسبب، ووصوله لصاحبه، وتعديله وإعادة الإرسال
// التشغيل: node tools/e2e/signup-reject.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/signup-reject.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const w of [395, 1280]) { const ctx = await b.newContext({ viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("start91:u1", "1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => { errs.push(`${w}: ${e.message}`); if (process.env.DBG) console.log(e.stack.slice(0, 400)); }); const T = s => p.waitForTimeout(s || 400), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `sg-${n}-${w}.png`) });
    p.on("console", m => process.env.DBG && console.log(m.text())); await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    await p.evaluate(() => { const C = "2".repeat(12), G = (id, st, o) => ({ id, kind:"sheikh", comm:"", name:"شيخ تجريبي", civil:C, phone:"60000000", lang:"الأردية", status:st, at:"2026-12-16T10:00:00Z", ...o });
      paLoad = async () => {}; loadPortal = async () => {}; S.canWrite = true; window.WA = []; waOpen = (ph, t) => window.WA.push(t); window.RPC = []; const _r = sb.rpc.bind(sb); sb.rpc = (n, a) => { if (n !== "staff_portal_decide") return _r(n, a); window.RPC.push(a); return Promise.resolve({ data:{ ok:true }, error:null }); };
      S.psign = [G("sg1", "pending"), G("sg2", "rejected", { at:"2026-12-15T10:00:00Z", reason:"سبب <i>سابق</i>" }), G("sg3", "pending", { kind:"staff", civil:"3".repeat(12), name:"طلب بالهاتف" })]; S.f.pvt = "sign"; go("portal"); }); await T(700);
    const t0 = await p.locator("#view").innerText(); ok(/أعاد الإرسال بعد الرفض/.test(t0) && /<i>سابق/.test(t0), `${w}: السبب السابق ظاهر حرفيًا`);
    await p.click('[data-sgno="sg1"]'); await T(200); ok(await p.evaluate(() => !window.RPC.length && !document.querySelector('[data-sgno="sg1"]').dataset.sure), `${w}: لا رفض بلا سبب`);
    await p.locator('[data-sgw="0"][data-sgid="sg1"]').click(); ok(/بيانات ناقصة، يرجى تعديلها/.test(await p.inputValue("#sg-r-sg1")), `${w}: السبب الجاهز`); await p.locator("#sg-r-sg1").scrollIntoViewIfNeeded(); await shot("staff");
    for (const id of ["sg1", "sg3"]) { if (id === "sg3") await p.locator('[data-sgw="4"][data-sgid="sg3"]').click(); await p.click(`[data-sgno="${id}"]`); await T(150); await p.click(`[data-sgno="${id}"]`); await T(500); }
    const R = await p.evaluate(() => [window.RPC, window.WA]); ok(R[0].length === 2 && R[0].every(a => a.p_ok === false && a.p_reason.length > 10), `${w}: أُرسل السبب للخادم`);
    ok(R[1].length === 2 && R[1].every(m => /لم يُعتمد/.test(m) && /السبب: /.test(m) && /إعادة الإرسال/.test(m) && !/تم اعتماد/.test(m)), `${w}: رسالة الواتساب لكل الأنواع`);
    if (w < 600) { /* جهة مقدم الطلب */
      const cx = await b.newContext({ viewport:{ width:395, height:858 }, deviceScaleFactor:2, locale:"ar", serviceWorkers:"block" }), q = await cx.newPage(); q.on("pageerror", e => errs.push("portal: " + e.message)); const calls = [], FX = { kind:"sheikh", reason:"بيانات ناقصة، يرجى تعديلها وإرسالها مرة أخرى", name:"شيخ تجريبي", phone:"60000000", comm:"", lang:"الأردية" }; let st = "rejected";
      await q.route(/supabase\.co/, rt => { const fn = (/\/rpc\/(\w+)/.exec(rt.request().url()) || [])[1]; calls.push([fn, rt.request().postData()]); rt.fulfill({ status:200, contentType:"application/json", body:JSON.stringify(fn === "portal_signin" ? { ok:false, msg:"x", fix:FX } : fn === "portal_self_signup" ? { ok:true, pending:true, ref:"11111111-1111-4111-8111-111111111111" } : fn === "portal_signup_status" ? { ok:true, status:st, fix:FX } : []) }); });
      await q.goto(`${base}/portal.html`); await q.waitForSelector("#lc"); await q.fill("#lc", "2".repeat(12)); await q.fill("#lk", "4321"); await q.click('[data-form="login"] button[type=submit]'); await q.waitForSelector(".rep"); await q.waitForTimeout(300); if (SHOTS) await q.screenshot({ path:path.join(SHOTS, "sg-portal-fix.png") });
      ok(/بيانات ناقصة/.test(await q.locator("#app").innerText()), "portal: ملاحظة القسم"); await q.click('[data-mode="sh"]'); await q.waitForSelector("#sh-n"); ok(await q.inputValue("#sh-n") === FX.name && await q.inputValue("#sh-p") === FX.phone && await q.inputValue("#sh-l") === FX.lang && (await q.inputValue("#sh-c")).length === 12, "portal: البيانات معبأة"); if (SHOTS) await q.screenshot({ path:path.join(SHOTS, "sg-portal-form.png") });
      await q.fill("#sh-k", "4321"); await q.fill("#sh-k2", "4321"); await q.click('[data-form="sh"] button[type=submit]'); await q.waitForTimeout(600); ok(/وصل طلبك/.test(await q.locator("#app").innerText()), "portal: أُعيد الإرسال");
      ok(await q.evaluate(() => !JSON.stringify(localStorage).includes("2".repeat(12))), "portal: لا رقم مدني في الجهاز");
      await q.reload(); await q.waitForSelector(".rep", { timeout:5000 }); ok(/ملاحظة القسم/.test(await q.locator("#app").innerText()), "portal: الحالة تظهر عند الفتح"); st = "pending"; await q.reload(); await q.waitForTimeout(900); ok(/قيد المراجعة/.test(await q.locator("#er").innerText()), "portal: قيد المراجعة"); await cx.close(); }
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`); await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL signup-reject\n" + errs.join("\n")); process.exit(1); } console.log("PASS signup-reject");
})().catch(e => { console.error(e); process.exit(1); });
