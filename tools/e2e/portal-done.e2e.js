// v663: العدد في «طلبات البوابة» يطابق القائمة دائمًا، وما أُنجز يختفي فورًا ولو تأخر الخادم، والرابط في «الجاليات». التشغيل: node tools/e2e/portal-done.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const w of [320, 395, 1280]) { const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => { errs.push(`${w}: ${e.message}`); if (process.env.DBG) console.log(e.stack.slice(0, 400)); }); const T = s => p.waitForTimeout(s || 400), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `sg-${n}-${w}.png`) });
    p.on("console", m => process.env.DBG && console.log(m.text())); await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    await p.evaluate(() => { const at = "2026-12-16T09:00:00Z", RN = n => ({ k:"renew", id:n, no:+n - 900, comm:"جالية تجريبية", pk:"c:" + n, at, due:"2027-01-10", sum:{ doc:n, end:"2027-01-10" } });
      window.INBOX = [RN("1001"), RN("1002"), RN("1003"), RN("1004")]; window.FU = [{ k:"tell", of:"signup", id:"g1", who:"شيخ تجريبي", role:"شيخ", comm:"جالية تجريبية", phone:"60000000", at, dec:"approved", stage:"tell", dat:at }];
      S.canWrite = true; S.reqs = []; S.docs = window.INBOX.map(x => ({ no:x.id, comm:x.comm, date:"2026-01-01", end:x.due })); const _r = sb.rpc.bind(sb), slow = d => new Promise(r => setTimeout(() => r({ data:d, error:null }), window.SLOW || 0));
      sb.rpc = (n, a) => n === "staff_portal_inbox" ? slow(JSON.parse(JSON.stringify(window.INBOX))) : n === "staff_portal_followup" ? slow(JSON.parse(JSON.stringify(window.FU))) : n === "staff_portal_accounts" || n === "staff_portal_signups" ? slow([]) : n === "staff_portal_told" ? Promise.resolve({ data:{ ok:true }, error:null }) : _r(n, a);
      putRow("notes", { id:"sys:renew-requested", data:{ marks:{ "doc:1001":{}, "doc:1002":{}, "doc:1003":{} } } }); S.f.pvt = "inbox"; S.f.pft = ""; go("portal"); return paLoad().then(() => render()); }); await T(300);
    /* v807: الطلبات والتجديد في «طلبات المنسقين» وحدها، وصفحة البوابة للحسابات */
    const st = () => p.evaluate(() => ({ n:+document.querySelector('[data-pft="open"] .num').textContent, nav:document.querySelector('#nav [data-nav="portal"] .nb')?.textContent || "", rows:document.querySelectorAll("#view .pin-r, #view .pf-c").length, rq:document.querySelector('#view .check [data-go="inbox"]')?.closest(".check").innerText || "", t:document.querySelector("#view").innerText }));
    let s = await st(); ok(s.n === 1 && s.rows === 1 && /طلب/.test(s.rq), `${w}: الحسابات وحدها هنا ${JSON.stringify({ ...s, t:"" })}`);
    const inbox = await p.evaluate(() => { go("inbox", { rqt:"act" }); return { n:+document.querySelector('.rk-t[data-rqt="act"] .num').textContent, nos:[...document.querySelectorAll(".rk-r .rk-n .num")].map(x => x.textContent), b:document.querySelector(".rk-r")?.innerText || "" }; });
    ok(inbox.n === 1 && inbox.nos.join() === "ط-104" && /تم استلام الطلب/.test(inbox.b) && /لا يرغب بالتجديد/.test(inbox.b), `${w}: التجديد غير المؤكد وحده في «لم يُرد عليها» ${JSON.stringify(inbox)}`);
    /* المزامنة الدورية لا تعيد ما أُكّد */
    await p.evaluate(() => paLoad().then(() => render())); ok(await p.evaluate(() => rq5Cnt("act")) === 1, `${w}: بعد المزامنة`); await p.evaluate(() => { S.f.pvt = "inbox"; go("portal"); }); await T(200);
    /* «تم الإبلاغ» يختفي فورًا والخادم بطيء */
    await p.evaluate(() => { window.SLOW = 4000; }); await p.click('#pf-g1 [data-pftold]'); await p.click('#pf-g1 [data-pftold]'); await T(250); s = await st(); ok(s.n === 0 && s.rows === 0, `${w}: اختفاء فوري ${s.n}/${s.rows}`);
    /* لا شيء: عبارة طيبة بلا رابط ولا زر الاستبدالات */
    await p.evaluate(() => { window.SLOW = 0; window.FU[0].stage = "sent"; window.INBOX = window.INBOX.slice(0, 3); return paLoad().then(() => render()); }); await T(200); s = await st(); ok(s.n === 0 && !s.rows && !s.nav && !s.rq && /بارك الله في جهودكم/.test(s.t) && !/portal\.html|نسخ|استبدالات الخطبة/.test(s.t), `${w}: الصندوق الفارغ`); if (SHOTS) await p.screenshot({ path:path.join(SHOTS, `done-${w}.png`) });
    await p.evaluate(() => { S.f.pvt = "comms"; render(); }); await T(200); ok(await p.locator("#view [data-ptone]").count() === 1, `${w}: نسخ الرابط في الجاليات`); if (SHOTS) await p.screenshot({ path:path.join(SHOTS, `comms-${w}.png`) });
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`); await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL portal-done\n" + errs.join("\n")); process.exit(1); } console.log("PASS portal-done");
})().catch(e => { console.error(e); process.exit(1); });
