// تسجيلات الخطب: الملخص ظاهر في البطاقة وبجانب الترجمة الكاملة، وتنبيه مدة الخطبة (أقل من 10 أو أكثر من 25 دقيقة، والدرس مستثنى)
// التشغيل: node tools/e2e/sermrec-sum.e2e.js   |   SHOTS=/tmp/shots   |   WS=395,1440
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const seed = () => { const D = window.__DB, now = new Date().toISOString(), T = "نص الترجمة الكاملة للخطبة. ".repeat(40);
  const R = (id, kind, secs, sum) => ({ id, comm:"الاختبارية - منسق أول", dept:"com_m", khatib:"خطيب " + id, mosque:"مسجد التجربة", fri:now.slice(0, 10), lang:"الأردية", path:"x/" + id + ".m4a", secs, status:"done", kind, transcript:"original", translation:T, summary:sum, created_at:now, recorded_at:now });
  D.sermon_recs = [R("s1", "sermon", 420, "ملخص الخطبة القصيرة: تحدث الخطيب عن التقوى."), R("s2", "sermon", 1080, "ملخص الخطبة المعتدلة عن الموت والاستعداد للآخرة."), R("s3", "sermon", 1680, "ملخص الخطبة الطويلة."), R("s4", "lesson", 300, "ملخص درس قصير لا ينبَّه عليه."), {...R("s5", "sermon", 1080, "ملخص"),translation:"தமிழ் உரை"}, {...R("s6", "sermon", 1080, "ملخص"),flags:"النص غير مكتمل: أقصر بكثير من مدة التسجيل"}]; };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch();
  for (const w of (process.env.WS || "395,1440").split(",").map(Number)) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript(seed); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`)); const T = s => p.waitForTimeout(s || 400);
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me, null, { timeout:20000 }); await T(900);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); go("sermrec"); }); await T(1200);
    await p.evaluate(() => { if (typeof srTab === "function") { const b = document.querySelector('[data-srtab="all"]'); if (b) b.click(); } }); await T(600);
    const card = id => p.$eval(`.sr-i:has([data-srplay="${id}"])`, e => e.innerText).catch(() => "");
    const c1 = await card("s1"), c2 = await card("s2"), c3 = await card("s3"), c4 = await card("s4");
    ok(/ملخص الخطبة القصيرة/.test(c1) && /خطبة قصيرة: 7 دقائق/.test(c1), `${w}: الخطبة القصيرة بلا ملخص أو تنبيه: ${c1.slice(0, 200)}`);
    ok(/ملخص الخطبة المعتدلة/.test(c2) && !/خطبة (قصيرة|طويلة)/.test(c2), `${w}: الخطبة المعتدلة نُبّه عليها أو بلا ملخص`);
    ok(/خطبة طويلة: 28 دقيقة/.test(c3), `${w}: الخطبة الطويلة بلا تنبيه`);
    ok(/ملخص درس قصير/.test(c4) && !/خطبة قصيرة/.test(c4), `${w}: الدرس نُبّه عليه`);
    ok(!/الوقت والملخص/.test(c2), `${w}: الملخص ما زال داخل التفاصيل`);
    ok(await p.$eval(`.sr-i:has([data-srplay="s2"]) details.sr-tr`,e => e.open && e.innerText.includes("نص الترجمة الكاملة")), `${w}: النص العربي لم يظهر مباشرة`);
    ok(await p.$eval(`.sr-i:has([data-srplay="s5"]) details.sr-tr`,e => !e.innerText.includes("தமிழ் உரை") && e.innerText.includes("تحتاج استكمالًا") && !e.querySelector("[data-srcopy]")), `${w}: ظهر النص الأجنبي على أنه ترجمة`);
    ok((await card("s6")).includes("النص العربي المتاح (غير مكتمل)"), `${w}: النص غير المكتمل غير مميز`);
    await T();
    const g = await p.$eval(`.sr-i:has([data-srplay="s2"]) .sr-tw`, e => { const a = e.querySelector(".sr-ts").getBoundingClientRect(), t = e.querySelector("p:not(.sr-ts p)").getBoundingClientRect(); return { side:Math.abs(a.top - t.top) < 4 && a.right <= t.left + 2, hid:a.height === 0 }; });
    ok(w > 820 ? g.side : g.hid, `${w}: الملخص بجانب النص في الحاسوب، وغير مكرر في الجوال ${JSON.stringify(g)}`);
    /* v760: من لم يسجّل، ورسالة لكل منسق. التسجيل القصير والمسحوب لا يُحسبان، والذي بلا مسجد في الكشف يظهر */
    await p.evaluate(() => { const F = recFris()[0], R = (id, kh, secs, proof) => ({ id, kind:"sermon", fri:F, kh_id:kh, secs, proof:proof || {}, khatib:"خطيب " + id, mosque:"مسجد " + id }); S.khatibs = new Map([["h1", "الأول", "أ"], ["h2", "الثاني", "أ"], ["h3", "الثالث", "ب"], ["h4", "الرابع", "ب"]].map(([id, m, c]) => [id, { mosque:"تجربة " + m, area:"السالمية", pri:"خطيب " + m, comm:"جالية " + c + " - منسق " + c }]));
      S.coords = [{ name:"منسق أ", comm:"جالية أ - منسق أ", role:"منسق", phone:"50000001", status:"أساسي" }]; Object.assign(RCV, { k:jlSec(), at:Date.now() + 1e6, rows:[R("a", "h1", 900), R("b", "h2", 20), R("c", "h3", 900, { withdrawn:"2026-12-27" }), R("d", null, 900)], un:[{ fri:recFris()[0], mosque:"مسجد التجربة", name:"خطيب نسي", phone:"50000002", secs:1080 }, { fri:recFris()[1], mosque:"مسجد قديم", name:"خطيب جمعة أخرى", phone:"", secs:900 }] }); S.f.rcop = 1; render(); }); await T();
    const rc = await p.$eval(".rcv", e => e.innerText), wa = decodeURIComponent(await p.$eval(".rcv a[href*='50000001']", e => e.href));
    ok(/سجّل 1 من 4/.test(rc) && /تسجيل واحد بلا مسجد|تسجيل بلا مسجد/.test(rc) && /لا هاتف مسجل للمنسق/.test(rc) && !/تجربة الأول/.test(rc), `${w}: تغطية التسجيل: ${rc}`);
    ok(/96550000001/.test(wa) && /تجربة الثاني/.test(wa) && !/تجربة الأول|الثالث/.test(wa) && /#rec/.test(wa) && /وفقكم الله/.test(wa), `${w}: رسالة المنسق: ${wa}`);
    const wu = decodeURIComponent(await p.$eval(".rcv a[href*='50000002']", e => e.href)); ok(/خطيب نسي/.test(rc) && /18 دقيقة/.test(rc) && /خطبة واحدة لم تُرسل/.test(rc) && !/خطيب جمعة أخرى/.test(rc) && /إرسال الآن/.test(wu) && /portal\.html/.test(wu), `${w}: من رفع خطبته ولم يرسلها: ${rc.slice(0, 300)} | ${wu.slice(0, 300)}`);
    if (SHOTS) await (await p.$(".rcv")).screenshot({ path:path.join(SHOTS, `rcv-${w}.png`) });
    if (SHOTS) { await (await p.$(`.sr-i:has([data-srplay="s1"])`)).screenshot({ path:path.join(SHOTS, `sr-short-${w}.png`) }); await (await p.$(`.sr-i:has([data-srplay="s2"])`)).screenshot({ path:path.join(SHOTS, `sr-open-${w}.png`) }); }
    await ctx.close(); }
  await b.close(); srv.close();
  if (errs.length) { console.error("FAIL sermrec-sum\n" + errs.join("\n")); process.exit(1); } console.log("PASS sermrec-sum"); })();
