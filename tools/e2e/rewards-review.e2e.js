// v712: مراجعة خطب الشهر دفعة واحدة، ونافذة تعارض الحفظ بين موظفين. متصفح حقيقي وبيانات وهمية، وصور للفحص بالعين.
const assert = require("node:assert/strict"), path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/rv-shots"; fs.mkdirSync(OUT, { recursive:true });
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".woff2":"font/woff2", ".webmanifest":"application/json" };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) return r.writeHead(403).end();
    fs.readFile(f, (e, b) => { if (e) return r.writeHead(404).end(); r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(), errs = [];
  for (const [w, h] of [[1440, 900], [820, 1180], [390, 844]]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:h }, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait" });
    await ctx.route(u => !u.href.startsWith(base), rt => /\.css(\?|$)|fonts\.googleapis/.test(rt.request().url()) ? rt.fulfill({ status:200, contentType:"text/css", body:"" }) : rt.fulfill({ status:200, contentType:"text/javascript", body:"" }));
    await ctx.route("**/vendor/supabase-js@2.45.4/supabase.js", rt => rt.fulfill({ status:200, contentType:"text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    await ctx.addInitScript(() => { const D = window.__DB;
      const F = ["2027-01-01", "2027-01-08"], R = [];
      for (let i = 0; i < 14; i++) for (const f of F) { const st = i === 2 ? "norec" : i === 5 ? "look" : "ready";
        R.push({ fri:f, kh_id:"kx" + i, mosque:"مسجد التجربة " + (i + 1), comm:"الجالية " + (i % 4 + 1), plan:i === 7 ? "other" : "pri", plan_name:"خطيب " + (i + 1), plan_pid:"", plan_src:"الأساسي", who:st === "norec" ? "pri" : i === 5 ? "bak" : i === 7 ? "other" : "pri",
          name:"خطيب تجريبي " + (i + 1), rec_n:st === "norec" ? 0 : 1, rec_id:st === "norec" ? null : "r" + i, secs:900, state:st, why:st === "look" ? ["مدة التسجيل أقل من 10 دقائق"] : st === "norec" ? ["لا تسجيل صوتي لهذه الجمعة"] : [], saved:null }); }
      D.rpcFns = Object.assign(D.rpcFns || {}, { reward_review:a => ({ month:a.p_month, live:true, locked:false, rows:JSON.parse(JSON.stringify(R)) }),
        reward_mark_batch:a => { const left = []; let n = 0, hd = 0; for (const x of a.p_items) { const r = R.find(z => z.fri === x.fri && z.kh_id === x.kh_id); if (x.kh_id === "kx0" && x.fri === F[0]) { left.push({ fri:x.fri, kh_id:x.kh_id, why:"عدّلها زميلك بعد عرضها" }); continue; }
          if (!r.rec_id && x.who !== "none" && !x.why) { left.push({ fri:x.fri, kh_id:x.kh_id, why:"لا تسجيل يثبتها: اكتب السبب" }); continue; } r.saved = { who:x.who, name:r.name, note:x.why ? "بلا تسجيل: " + x.why : "", at:"t", id:7, held:!!x.why, done:!x.why }; n++; if (x.why) hd++; } return { saved:n, held:hd, left }; },
        reward_hold_decide:a => { window.__hold = a; const r = R.find(z => z.saved?.held); r.saved = { ...r.saved, held:false, done:true, note:"استثناء معتمد: " + a.p_reason }; return r.saved; } }); });
    const p = await ctx.newPage(); let cur = "boot"; p.on("pageerror", e => errs.push(`${w}/${cur}: ${e.message}`));
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof TITLES === "object" && typeof go === "function" && !document.querySelector("#app").hidden, null, { timeout:15000 }); await p.waitForTimeout(1200);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); SR.y = 2027; SR.m = 0; SR.tab = "review"; go("rewards"); });
    cur = "review"; await p.waitForSelector(".rv-t", { timeout:8000 }); await p.waitForTimeout(300);
    assert.equal(await p.locator("[data-rvsel]:checked").count(), 0, "لا شيء محدّد من عندنا"); assert.ok(await p.locator("[data-rvgo]").isDisabled());
    await p.locator("[data-rvall]").first().check(); await p.waitForTimeout(150); assert.ok(!(await p.locator("[data-rvgo]").isDisabled())); await p.screenshot({ path:`${OUT}/ready-${w}.png` });
    await p.locator("[data-rvgo]").click(); await p.waitForFunction(() => RV.left.size === 1 && !RV.busy); await p.waitForTimeout(300);
    assert.match(await p.locator(".rv-t").innerText(), /عدّلها زميلك/); assert.equal(await p.locator(".rv-t tbody tr").count(), 1);
    await p.locator('[data-rvf="norec"]').click(); await p.locator("[data-rvwho]").first().selectOption("pri"); await p.waitForTimeout(120); await p.locator("[data-rvgo]").click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('[data-rvf="done"] b').innerText(), "21".replace("21", String(24 - 1)), "بلا سبب لا يُرسل شيء");
    await p.locator("[data-rvwhy]").first().fill("شهد المنسق"); await p.screenshot({ path:`${OUT}/norec-${w}.png` }); await p.locator("[data-rvgo]").click(); await p.waitForTimeout(500);
    // السبب لا يمنح استحقاقًا: معلّقة حتى قرار رئيس القسم بسبب مكتوب
    assert.equal(await p.locator('[data-rvf="done"] b').innerText(), "23", "المعلّقة ليست مؤكدة"); await p.locator('[data-rvf="held"]').click(); await p.waitForTimeout(150); assert.match(await p.locator(".rv-t").innerText(), /شهد المنسق/);
    const head = await p.evaluate(() => aprHeadCurrent()); await p.screenshot({ path:`${OUT}/held-${w}.png` });
    if (head) { await p.locator('[data-rvhold][data-ok="1"]').first().click(); await p.waitForSelector("dialog textarea,.dlg textarea,[role=dialog] textarea"); await p.locator("dialog textarea,.dlg textarea,[role=dialog] textarea").last().fill("تعطل جهاز التسجيل"); await p.screenshot({ path:`${OUT}/hold-dlg-${w}.png` });
      await p.getByRole("button", { name:"قبول استثناءً" }).last().click(); await p.waitForFunction(() => window.__hold); assert.equal(await p.evaluate(() => __hold.p_ok), true); await p.waitForTimeout(400); }
    else assert.match(await p.locator(".rv-t").innerText(), /بانتظار قرار رئيس القسم/);
    console.log("رئيس القسم: " + head);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "لا تمرير أفقي " + w);
    // تعارض الحفظ: زميل غيّر الحقل نفسه والحقل الآخر بعد فتح النافذة
    cur = "conflict"; const id = "n_com"; await p.evaluate(i => { go("notes"); noteForm(i); }, id); await p.waitForSelector("#drawer [data-save]");
    await p.evaluate(id => { const r = window.__DB.notes.find(x => x.id === id); r.data = { ...r.data, body:"كتبه الزميل", x_other:"تعديل آخر" }; }, id); await p.locator("#n-body").fill("كتبته أنا"); await p.locator("#drawer [data-save]").first().click(); await p.waitForSelector(".cf-b", { timeout:6000 }); await p.screenshot({ path:`${OUT}/conflict-${w}.png` });
    assert.match(await p.locator(".cf-b").innerText(), /كتبه الزميل/); await p.locator('[data-cf="mine"]').click(); await p.waitForTimeout(900);
    const d = await p.evaluate(id => window.__DB.notes.find(x => x.id === id).data, id); assert.equal(d.body, "كتبته أنا"); assert.equal(d.x_other, "تعديل آخر", "تعديل الزميل الآخر باقٍ");
    // مسار المعاملة داخل السجل
    cur = "flow"; await p.evaluate(() => { window.__DB.rpcFns.tx_flow = x => ({ ref:"ap:900-2", no:"900-2", kind:"موافقة", status:"بانتظار التصريح", open:true, next:"إصدار التصريح", tok:"pact:a1", why:"", owner:"u1", due:"2026-12-20", late:5, steps:[
      { t:"request", l:"طلب المنسق", st:"done", tok:"req:1", at:"2026-12-01" }, { t:"wq", l:"كتاب الطلب", st:"done", tok:"wq:1", n:"900-1" }, { t:"approval", l:"الموافقة", st:"done", tok:"doc:900-2", n:"900-2", at:"2026-12-10" }, { t:"act", l:"النشاط", st:"done", n:2 }, { t:"permit", l:"التصريح", st:"now", n:"1 من 2" }] });
      closeDrawer(); S.canWrite = true; window.jlSec = () => "com_m"; S.form = { kind:"act", id:"a1" }; openDrawer("نشاط رقم 12", "<p>بيانات النشاط</p>"); S.form = { kind:"act", id:"a1" }; return flowShow("act", "a1", "act:a1"); });
    await p.waitForSelector(".flow", { timeout:4000 }); await p.waitForTimeout(500); assert.equal(await p.locator('.flow [aria-current="step"]').count(), 1); assert.match(await p.locator(".flow").innerText(), /إصدار التصريح[\s\S]*متأخرة/); await p.screenshot({ path:`${OUT}/flow-${w}.png` });
    assert.ok(await p.evaluate(() => { const f = document.querySelector(".flow"); return f.scrollWidth <= f.clientWidth + 1; }), "المسار لا يتجاوز عرض النافذة");
    await ctx.close(); console.log("✓ " + w);
  }
  await b.close(); srv.close(); assert.deepEqual(errs, []); console.log("OK");
})().catch(e => { console.error(e); process.exit(1); });
