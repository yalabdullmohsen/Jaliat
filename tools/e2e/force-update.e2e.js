// v761 (أمر يوسف 27/12/2026): التحديث إجباري. عامل خدمة حقيقي ينتقل إلى نسخة جديدة والصفحة مفتوحة: المتاحة تتحدث وحدها، ومن يكتب يرى العدّاد ثم تتحدث ويعود ما كتبه.
const assert = require("node:assert/strict"), path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.env.SHOTS || ""; if (OUT) fs.mkdirSync(OUT, { recursive:true });
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".webmanifest":"application/json" };
(async () => {
  let ver = 90001, mod = Date.now() - 864e5; const errs = [];
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, ""), f = path.join(ROOT, u || "index.html"); fs.readFile(f, (e, b) => { if (e) return r.writeHead(404).end();
    if (u === "sw.js") b = String(b).replace(/const C='jaliyat-v\d+'/, `const C='jaliyat-v${ver}'`); if (/index\.html$/.test(f)) b = String(b).replace(/ integrity="[^"]*"/g, "");
    if (/vendor\/supabase/.test(u)) b = ""; r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream", "Last-Modified":new Date(mod).toUTCString(), "Cache-Control":"no-cache" }); r.end(q.method === "HEAD" ? "" : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch(process.env.CHROMIUM_EXEC ? { executablePath:process.env.CHROMIUM_EXEC } : {});
  for (const [w, h] of [[1440, 900], [395, 844]]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:h }, locale:"ar", timezoneId:"Asia/Kuwait" });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:"text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2027-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); window.__load = Math.random(); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => { errs.push("سؤال من المتصفح: " + d.type()); void d.accept(); });
    const up = async () => { await p.waitForFunction(() => typeof go === "function" && typeof UPD === "object" && !document.querySelector("#app").hidden && S.auth?.owner_id !== undefined, null, { timeout:20000 }); await p.evaluate(() => document.getElementById("tg")?.remove()); };
    const check = () => p.evaluate(() => { UPD.last = 0; dispatchEvent(new Event("online")); }), id = () => p.evaluate(() => window.__load);
    await p.goto(base + "/index.html"); await up(); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout:20000 });
    // أول زيارة بلا إعادة فتح: الصفحة متاحة فتتحدث وحدها بلا ضغطة
    let l0 = await id(); ver++; await check(); await p.waitForFunction(x => window.__load !== x, l0, { timeout:20000 }); await up(); assert.equal(await p.locator("#upd-bar").count(), 0, "لا شريط بعد التحديث"); await p.evaluate(() => sessionStorage.removeItem("upd-at"));
    // نموذج مفتوح: عدّاد بلا زر، ثم تحديث بلا سؤال، وما كُتب يعود
    const form = () => p.evaluate(() => { S.form = { kind:"tv", id:"k1" }; openDrawer("بيانات خطيب", `<label>الاسم<input class="f" id="tv-name"></label><label>ملاحظة<input class="f" id="tv-note"></label>`, `<button class="btn btn-primary" data-save>حفظ</button><button class="btn" data-close>إلغاء</button>`); });
    await form(); await p.waitForTimeout(300); await p.locator("#tv-name").fill("خطيب تجريبي"); await p.waitForTimeout(800);
    l0 = await id(); ver++; await check(); await p.waitForSelector("#upd-bar", { timeout:20000 }); await p.waitForTimeout(1500); assert.equal(await id(), l0, "لا يُقطع من يكتب"); assert.match(await p.locator("#upd-bar").innerText(), /2:5\d/); assert.equal(await p.locator("#upd-bar button").count(), 0);
    for (const s of ["[data-save]", "#drawer [data-close]"]) assert.ok(await p.evaluate(s => { const e = [...document.querySelectorAll(s)].find(x => x.offsetParent), r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }, s), "الزر متاح تحت الشريط: " + s);
    if (OUT) await p.screenshot({ path:path.join(OUT, `form-${w}.png`) });
    await p.evaluate(() => { UPD.at = Date.now() - 2e5; UPD.wAt = 0; }); await p.waitForFunction(x => window.__load !== x, l0, { timeout:20000 }); await up(); await form(); await p.waitForSelector(".tx-draft", { timeout:5000 }); await p.locator('[data-txdraft="1"]').click(); assert.equal(await p.locator("#tv-name").inputValue(), "خطيب تجريبي");
    await ctx.close(); console.log("✓ " + w);
  }
  // البوابة
  { const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:395, height:844 }, locale:"ar", serviceWorkers:"block" }); await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:"application/json", headers:{ "access-control-allow-origin":"*" }, body:"{}" }));
    await ctx.addInitScript(() => { window.__load = Math.random(); }); const p = await ctx.newPage(); p.on("pageerror", e => errs.push("portal " + e.message)); await p.goto(base + "/portal.html"); await p.waitForFunction(() => typeof upCheck === "function"); await p.waitForTimeout(1200);
    const chk = () => p.evaluate(() => { UPAT = 0; return upCheck(); }), l0 = await p.evaluate(() => window.__load); await chk(); await p.waitForTimeout(600); assert.equal(await p.evaluate(() => window.__load), l0, "لا تُعاد بلا نسخة جديدة");
    await p.evaluate(() => { const f = document.createElement("form"); f.id = "tf"; f.innerHTML = '<input id="tx">'; document.body.appendChild(f); }); await p.locator("#tx").fill("نص لم يُرسل"); mod = Date.now() + 5000; await chk(); await p.waitForTimeout(1300); assert.match(await p.locator("#up-bar").innerText(), /2:5\d/); if (OUT) await p.screenshot({ path:path.join(OUT, "portal.png") });
    await p.evaluate(() => { document.getElementById("tf").remove(); }); await p.waitForFunction(x => window.__load !== x, l0, { timeout:8000 }); await p.waitForFunction(() => typeof upCheck === "function"); await ctx.close(); console.log("✓ البوابة"); }
  await b.close(); srv.close(); assert.deepEqual(errs, []); console.log("OK");
})().catch(e => { console.error(e); process.exit(1); });
