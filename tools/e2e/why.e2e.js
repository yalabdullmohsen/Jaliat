// v756: الأسباب الجاهزة في طلبات الأنشطة والتعديل والاستفسار، ونافذة السبب الواحدة
// التشغيل: SHOTS=/tmp/shots node tools/e2e/why.e2e.js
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
    const p = await ctx.newPage(); p.on("pageerror", e => { errs.push(`${w}: ${e.message}`); if (process.env.DBG) console.log(e.stack.slice(0, 400)); }); const T = s => p.waitForTimeout(s || 400), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `why-${n}-${w}.png`) });
    p.on("console", m => process.env.DBG && console.log(m.text())); await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll(".why-q .chip")].filter(x => x.offsetParent).every(x => { const r = x.getBoundingClientRect(); return r.height >= 40 && r.left >= 0 && r.right <= innerWidth + 1; })), val = q => p.inputValue(q);
    await p.evaluate(() => { S.canWrite = true; window.PATCH = []; rqPatch = async (r, d, st) => { window.PATCH.push([d.reply, d.reject_reason, st]); r.status = st; return true; };
      const _r = sb.rpc.bind(sb); sb.rpc = (n, a) => n === "act_edit_preview" ? Promise.resolve({ data:{ ed:"edit", act:"a1", n:1, type:"درس ديني", mosque:"مسجد", changes:[{ k:"الوقت", from:"بعد صلاة المغرب", to:"بعد صلاة العصر" }], issues:[], permits:0 }, error:null }) : _r(n, a);
      const R = (id, no, d) => ({ id, no, created_at:"2026-12-16T08:00:00Z", status:"جديد", dept:"com_m", data:{ src:"portal", comm:"جالية تجريبية", kind:"جديد", ...d } });
      S.reqs = [R("w1", 911, { acts:[{ type:"درس ديني", mosRaw:"التجربة", days:[1], time:"بعد صلاة العشاء", title:"عنوان" }] }), R("w2", 912, { kind:"تعديل", edit:"edit", act_ref:"a1", notes:"الوقت" }), R("w3", 913, { kind:"استفسار", notes:"استفسار تجريبي" })]; });
    /* طلب نشاط: التعارض أول اقتراح، والسبب يحل محل السبب، وما كُتب باليد يبقى */
    await p.evaluate(() => reqForm("w1")); await p.waitForSelector('[data-why="act:0"]'); await p.click('[data-why="act:0"]'); ok(/يوجد تعارض مع نشاط آخر/.test(await val("#rq-reply")), `${w}: التعارض`); await p.click('[data-why="act:1"]'); ok(/بعد صلاة العشاء/.test(await val("#rq-reply")) && !/تعارض/.test(await val("#rq-reply")), `${w}: الاستبدال`);
    ok(await p.getAttribute('[data-why="act:1"]', "aria-pressed") === "true" && await fits(), `${w}: التحديد أو المقاس`); await p.locator('[data-why="act:1"]').scrollIntoViewIfNeeded(); await shot("act"); await p.fill("#rq-reply", "كلام الموظف"); await p.click('[data-why="act:2"]'); ok(/^كلام الموظف\n/.test(await val("#rq-reply")), `${w}: كلام الموظف يبقى`);
    /* تعديل نشاط: لا رفض بلا سبب، والسبب يصل المنسق */
    await p.evaluate(() => reqForm("w2")); await p.waitForSelector('[data-ae354="no"]'); await p.click('[data-ae354="no"]'); await p.waitForSelector("#sb353-why"); await p.click('[data-ae354="no"]'); await T(150); ok(await p.evaluate(() => window.PATCH.length === 0), `${w}: رفض تعديل بلا سبب`);
    await p.click('[data-why="edit:0"]'); await p.locator("#sb353-why").scrollIntoViewIfNeeded(); await shot("edit"); await p.click('[data-ae354="no"]'); await T(400); const P = await p.evaluate(() => window.PATCH[0] || []); ok(/والسبب: الموعد الجديد يتعارض/.test(P[0]) && P[2] === "مرفوض", `${w}: سبب التعديل ${P}`);
    /* استفسار */
    await p.evaluate(() => reqForm("w3")); await p.waitForSelector('[data-why="ask:0"]'); await p.click('[data-why="ask:1"]'); ok(/قيد المتابعة/.test(await val("#rq-reply")) && await fits(), `${w}: الاستفسار`); await shot("ask"); await p.evaluate(() => $("#drawer [data-close]")?.click()); await T(300);
    /* النافذة الواحدة بدل نافذة المتصفح */
    await p.evaluate(() => { window.ANS = 0; whyAsk({ title:"مسح قيد الخطبة؟", msg:"يُحفظ أصله والسبب في السجل.", ok:"مسح القيد", set:"sermdel" }).then(v => { window.ANS = v; }); }); await p.waitForSelector("dialog.ucf"); await p.click('dialog.ucf button[value="ok"]'); ok(await p.locator("dialog.ucf .dh-err").isVisible(), `${w}: النافذة قبلت بلا سبب`);
    await p.click('dialog.ucf [data-why="sermdel:2"]'); ok(await fits(), `${w}: مقاس النافذة`); await shot("ask-dlg"); await p.click('dialog.ucf button[value="ok"]'); await T(150); ok(await p.evaluate(() => window.ANS) === "قيد مكرر", `${w}: جواب النافذة`);
    await p.evaluate(() => { whyAsk({ title:"x", ok:"x" }).then(v => { window.ANS = v; }); }); await p.click('dialog.ucf button[value="cancel"]'); await T(100); ok(await p.evaluate(() => window.ANS) === null, `${w}: الإلغاء`);
    await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL why\n" + errs.join("\n")); process.exit(1); } console.log("PASS why");
})().catch(e => { console.error(e); process.exit(1); });
