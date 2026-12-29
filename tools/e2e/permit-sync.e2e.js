// v750 (طلب يوسف 27/12/2026): زر «مزامنة» أول صفحة التصاريح: يطلب كتب وثيقة، ويراجع الخادم الموافقات، ثم تُحدَّث التصاريح. واللوحة في كل تبويب، وحال كل درس بسبب واحد
// التشغيل: node tools/e2e/permit-sync.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/permit-sync.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs"), assert = require("node:assert/strict");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright"), ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".woff2":"font/woff2" };
const seed = () => { const D = window.__DB, X = (id, letter, state, reason, detail) => ({ id, dept:"com_m", letter_id:"L" + letter, letter_no:"2600-000" + letter, reply_id:"R" + letter, reply_no:`2600-000${letter}-02`, act_key:"row:" + id, state, reason, detail:{ row:id, ...detail } });
  D.permit_auto = [X(1, 1, "review", "تعارض: النشاط 12 (محاضر آخر) في المسجد واليوم والوقت نفسها", { lbl:"محاضر أول · مسجد تجريبي · الجمعة بعد صلاة العصر" }), X(2, 2, "skipped", "انتهى موعده في 04/12/2026", { lect:"محاضر ثان" }), X(3, 2, "skipped", "له تصريح ساري: JL-T-9", { lect:"محاضر ثالث" }), X(4, 2, "skipped", "ألغى موظف تصريحه JL-T-8", { lect:"محاضر رابع" })];
  const held = "الرد مكتوب ولم يرجع كتابه رسميًا بعد، يصدر وحده متى رجع"; D.permit_auto.push(X(5, 5, "review", held, { lect:"محاضر خامس", can:true }), X(6, 5, "review", held, { lect:"محاضر سادس", can:true }), X(7, 5, "review", "يوم الدرس أو وقته غير واضح في الجدول", { lect:"محاضر سابع" }), X(8, 6, "review", "جدول كتابنا غير مقروء آليًا", {}));
  const M = "مدير تجريبي أول الاسم", A = "مدير جهة ثاني الاسم", B = "مراقب جهة ثالث الاسم"; D.watheqa_docs = [...(D.watheqa_docs || []), { id:"L5", no:"2600-0005", dept:"com_m", dir:"out", kind:"طلب", subj:"طلب تجديد دروس دينية للجالية", body:"", doc_date:"13/12/2026", actions:`جديد ${M} ${A} لعمل اللازم 2026/12/13 08:32 | قيد المعالجة ${A} ${B} 2026/12/14 08:57 | جديد ${B} ${A} 2026/12/17 11:44 | قيد المعالجة ${A} ${B} 2026/12/20 08:10` }, { id:"R5", no:"2600-0005-02", parent:"L5", dept:"com_m", dir:"in", kind:"موافقة", subj:"رد طلب تجديد دروس دينية للجالية", body:"لا مانع", signer:"مراقب جهة ثالث الاسم\n (مراقب الشئون)", doc_date:"17/12/2026" }];
  D.permits = [...(D.permits || []), { id:"pp6", no:"JL-T-6", dept:"com_m", until:"2099-01-01", revoked:false, issued_at:"2026-11-28T00:00:00Z", data:{ sheikh:"محاضر ثامن", mosque:"مسجد تجريبي", time:"كل سبت", days:[6], date:"2026-11-28", book:{ no:"2600-0006" } } }];
  D.settings = [...(D.settings || []).filter(s => s.key !== "watheqa_sync"), { key:"watheqa_sync", value:{ last:new Date(Date.now() - 36e5).toISOString() } }]; };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(process.env.CHROMIUM_EXEC ? { executablePath:process.env.CHROMIUM_EXEC } : {}), errs = []; if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
  try { for (const w of [390, 1280]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:900 }, deviceScaleFactor:w < 600 ? 2 : 1, locale:"ar", timezoneId:"Asia/Kuwait", serviceWorkers:"block" });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:"text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    for (const x of ["seed.js", null, "fake.js"]) await ctx.addInitScript(x ? { path:path.join(__dirname, x) } : seed);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`)); const shot = n => SHOTS && p.screenshot({ path:`${SHOTS}/psync-${n}-${w}.png` });
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && typeof wqNowGo === "function", null, { timeout:20000 }); await p.waitForTimeout(900);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); S.me.can_permit = true; WQNOW.POLL_MS = 200; go("permits"); });
    const box = p.locator("#pau-box"); await box.locator(".pau-g").first().waitFor(); await shot("top");
    for (const t of await p.evaluate(() => [...document.querySelectorAll("[data-ptab]")].map(x => x.dataset.ptab))) { await p.locator(`[data-ptab="${t}"]`).first().click(); assert.equal(await box.count(), 1, "اللوحة في تبويب " + t); }
    assert.match(await box.innerText(), /در[و]?س[^\n]*بانتظارك/); assert.match(await box.innerText(), /آخر وصول من وثيقة/); await shot("before");
    /* كتاب كُتب رده ولم يُحوَّل: سطر واحد يقول أين هو، ولا يُعد بانتظار الموظف، ودروسه الأخرى تبقى بأسبابها */
    const W = box.locator(".pau-w"); assert.equal(await W.count(), 1); await p.waitForFunction(() => /20 ديسمبر|20\/12/.test(document.querySelector(".pau-w")?.textContent || ""), null, { timeout:5000 }); const wt = await W.innerText();
    for (const s of ["بانتظار تحويله إلينا", "مراقب جهة ثالث الاسم", "من مدير جهة ثاني الاسم إلى مراقب جهة ثالث الاسم", "غير واضح"]) assert.ok(wt.includes(s), s + " ← " + wt); assert.match(await box.locator(".panel-h").first().innerText(), /3 دروس بانتظارك[\s\S]*(درسان|2 درس)[^\n]* عند الجهة/);
    assert.ok(!/لم يرجع كتابه/.test(wt)); assert.match(await box.innerText(), /صدر منه: JL-T-6 \(محاضر ثامن\)/); await W.locator("summary").first().click(); assert.equal(await W.locator('[data-pau="yes"]').count(), 2, "الإصدار بقرار المخوّل باقٍ"); await shot("wait");
    await box.locator(".fx2-au summary").click(); const log = await box.locator(".fx2-au").innerText(); for (const s of ["انتهى موعده", "له تصريح ساري", "أُلغي"]) assert.ok(log.includes(s), s);
    /* الضغط: طلب وثيقة ثم المراجعة، وما حُسم يختفي من الانتظار */
    await p.evaluate(() => { __DB.watheqa_sync_requests = [{ id:7, status:"pending", requested_at:new Date().toISOString() }]; __DB.rpcFns = { ...(__DB.rpcFns || {}), wq_sync_now:() => __DB.watheqa_sync_requests[0], permit_sync_now:() => { __DB.permit_auto[0].state = "issued"; __DB.permit_auto[0].reason = ""; __DB.permit_auto = __DB.permit_auto.filter(x => x.id < 5); return { issued:1, left:0 }; } }; });
    const n = k => p.evaluate(k => __DB.calls.filter(c => c[1] === k).length, k); await box.locator("[data-pausync]").click(); await p.waitForFunction(() => /جارٍ جلب الجديد/.test(document.querySelector(".pau-line")?.textContent || ""));
    assert.equal(await n("wq_sync_now"), 1); assert.equal(await n("permit_sync_now"), 1); assert.ok(await box.locator("[data-pausync]").isDisabled(), "الزر معطّل حتى تنتهي"); await shot("run");
    /* وصلت الكتب: تُعاد المراجعة وحدها */
    await p.evaluate(() => { __DB.watheqa_sync_requests[0].status = "done"; }); await p.waitForFunction(() => /صدر تصريح/.test(document.querySelector(".pau-line")?.textContent || ""), null, { timeout:8000 }); assert.equal(await n("permit_sync_now"), 2);
    assert.match(await box.innerText(), /لا شيء معلّق/); assert.ok(!await box.locator("[data-pausync]").isDisabled()); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "تجاوز " + w); await shot("after");
    await ctx.close(); }
    assert.deepEqual(errs, []); console.log("permit-sync PASS"); } finally { await b.close(); srv.close(); }
})().catch(e => { console.error(e); process.exit(1); });
