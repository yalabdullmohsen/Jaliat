// v398: المنسق ثم خطباؤه، واعتماد المنسق المقترح. v703: دروس مسجد تغيّر منسقه تُقترح ولا تُنقل إلا بقرار
// التشغيل: node tools/e2e/coord-first.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/coord-first.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const w of [395, 1280]) { const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => { errs.push(`${w}: ${e.message}`); if (process.env.DBG) console.log(e.stack.slice(0, 400)); }); const T = s => p.waitForTimeout(s || 400), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `cf-${n}-${w}.png`) });
    p.on("console", m => process.env.DBG && console.log(m.text())); await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    const C = await p.evaluate(() => { S.canWrite = true; const G = "مجموعة تجريبية"; const A = { name:"التجريبية - منسق أول", coord:"منسق أول", group:G }, B = { name:"التجريبية - منسق ثان", coord:"منسق ثان", group:G };
      S.comms.push(A, B); if (!commNames.includes(A.name)) commNames.push(A.name, B.name); S.coords.push({ name:"منسق أول", comm:A.name, role:"منسق", status:"نشط", phone:"" }, { name:"منسق ثان", comm:B.name, role:"منسق", status:"نشط", phone:"" });
      const K = (id, m, pri, bak, comm) => S.khatibs.set(id, { n:900, mosque:m, area:"السالمية", gov:"حولي", comm, label:comm, pri, bak, pph:"", pid:"", bph:"", bid:"", note:"" });
      K("kz1", "مسجد أول", "خطيب أول", "احتياطي أول", A.name); K("kz2", "مسجد ثان", "خطيب ثان", "لا يوجد", G); K("kz3", "مسجد ثالث", "خطيب ثالث", "احتياطي أول", G);
      S.pacc = [...(S.pacc || []), { id:"pz", comm:A.name, role:"شيخ", name:"خطيب بلا مسجد" }];
      CF368.sug = { "k:kz2":[{ comm:B.name, why:"الاحتياطي مسجل تحته" }], "k:kz3":[{ comm:A.name, why:"الاحتياطي مسجل تحته" }, { comm:B.name, why:"الخطيب الأساسي مسجل تحته" }] }; cfLoad = async () => {};
      S.f.caop = 1; go("coords"); return { A:A.name, B:B.name }; }); await T(600);
    const chip = p.locator(".corow", { hasText:"منسق أول" }).locator(".cf-b"); ok(await chip.count() === 1, `${w}: زر خطباء المنسق`); await chip.scrollIntoViewIfNeeded(); await shot("coords"); await chip.click(); await T();
    const t = await p.locator("#drawer").innerText(); ok(/خطيب أول/.test(t) && /مسجد أول/.test(t) && /احتياطي أول/.test(t) && /خطيب بلا مسجد/.test(t) && !/خطيب ثان/.test(t), `${w}: قائمة خطباء المنسق ${t.slice(0, 200)}`); await shot("sheet");
    await p.evaluate(() => { closeDrawer(); go("khatibs"); }); await T(700); ok(await p.locator("[data-cfk]").count() === 3, `${w}: أزرار الاقتراح ${await p.locator("[data-cfk]").count()}`); await shot("suggest");
    await p.click("[data-cfall]"); await T(500); await shot("confirm"); await p.locator("dialog[open] button, .ucf button").filter({ hasText:"اعتماد" }).last().click(); await T(900);
    const r = await p.evaluate(() => [S.khatibs.get("kz2").comm, S.khatibs.get("kz3").comm]); ok(r[0] === C.B && r[1] === "مجموعة تجريبية", `${w}: اعتماد الكل لا يمس الملتبس ${r.join(" | ")}`);
    await p.locator(`[data-cfk="k:kz3"][data-cfc="${C.A}"]`).click(); await T(700); ok(await p.evaluate(() => S.khatibs.get("kz3").comm) === C.A, `${w}: اعتماد واحد`);
    /* v703: ثلاثة دروس باسم منسق سابق: نقل، وإبقاء، ومنسقان محتملان */
    await p.evaluate(({ A, B }) => { const m = S.mosques[0]?.id || "m1", act = (id, n) => { const d = { n, type:"درس ديني", lect:"محاضر " + n, comm:A, mosque:m, days:[5], time:"بعد صلاة المغرب", status:"مجدول", start:"2026-01-01", end:"2099-01-01" }; S.acts.set(id, d); };
      ["zm1", "zm2", "zm3", "zm4"].forEach((id, i) => act(id, 901 + i)); derive(); const mk = (id, to) => ({ id, from:A, to, mosque:"مسجد أول", at:"2026-12-24T09:00:00Z" });
      let L = [mk("zm1", B), mk("zm2", B), mk("zm3", B), mk("zm4", B), mk("zm4", "جالية ثالثة")]; window.__mv = [];
      const D = window.__DB; D.rpcFns = { ...D.rpcFns, coord_move_list:() => JSON.parse(JSON.stringify(L)), coord_move_decide(a){ window.__mv.push(a); L = L.filter(x => x.id !== a.p_act); return { ...S.acts.get(a.p_act), comm:a.p_ok ? a.p_to : a.p_from }; } }; }, C);
    await p.evaluate(async () => { await cmLoad(); go("myinbox"); }); await T(700); ok(/4 دروس باسم منسق سابق/.test(await p.locator("#view").innerText()), `${w}: صندوق عملي`); await shot("move-inbox");
    await p.evaluate(() => go("khatibs")); await T(700); ok(await p.locator(".cm-p .ca-r").count() === 5 && (await p.evaluate(() => window.__mv.length)) === 0, `${w}: الاقتراح لا ينقل وحده`); await shot("move");
    await p.locator(".cm-p .ca-r", { hasText:"محاضر 901" }).locator("[data-cmn]").click(); await T(700); ok(await p.evaluate(A => S.acts.get("zm1").comm === A && window.__mv[0].p_ok === false, C.A), `${w}: إبقاء`);
    await p.click("[data-cmall]"); await T(500); await p.locator("dialog[open] button, .ucf button").filter({ hasText:"نقل" }).last().click(); await T(900);
    const mv = await p.evaluate(() => ({ c:["zm2", "zm3", "zm4"].map(i => S.acts.get(i).comm), n:window.__mv.length })); ok(mv.n === 3 && mv.c[0] === C.B && mv.c[1] === C.B && mv.c[2] === C.A, `${w}: نقل الكل لا يمس الملتبس ${JSON.stringify(mv)}`);
    await p.locator('.cm-p [data-cmy]').first().click(); await T(700); ok(await p.locator(".cm-p").count() === 0 && await p.evaluate(() => S.acts.get("zm4").comm) === C.B, `${w}: تختفي اللوحة بعد القرار`);
    await p.evaluate(() => { S.canWrite = false; render(); }); ok(await p.locator(".cm-p").count() === 0, `${w}: حساب الاطلاع`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`); await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL coord-first\n" + errs.join("\n")); process.exit(1); } console.log("PASS coord-first");
})().catch(e => { console.error(e); process.exit(1); });
