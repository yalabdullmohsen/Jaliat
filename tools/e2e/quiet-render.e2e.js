// v664: التحديث في الخلفية لا يبدّل إلا ما تغيّر، ونتيجته مطابقة للرسم الكامل في كل شاشة. التشغيل: node tools/e2e/quiet-render.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const w of (process.env.WS || "395,1280").split(",").map(Number)) { const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => { errs.push(`${w}: ${e.message}`); if (process.env.DBG) console.log(e.stack.slice(0, 400)); }); const T = s => p.waitForTimeout(s || 400), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `sg-${n}-${w}.png`) });
    p.on("console", m => process.env.DBG && console.log(m.text())); await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    const views = await p.evaluate(() => [...document.querySelectorAll("#nav [data-nav]")].map(x => x.dataset.nav)); let kept = 0, all = 0;
    for (const v of views) { const r = await p.evaluate(async v => { const w = ms => new Promise(r => setTimeout(r, ms)), V = () => document.querySelector("#view"), html = () => (c => { c.querySelectorAll(".g-pin").forEach(x => x.remove()); return c.innerHTML; })(V().cloneNode(true)).replace(/ style="[^"]*"/g, "").replace(/(data-g|id|for|aria-[a-z]+)="[^"]*\d{2,}[^"]*"/g, "");
        go(v); await w(500); if (S.view !== v) return { skip:1 }; R446.at = -1e4; document.activeElement?.blur?.(); const q = quiet446(V()); if (!q) return { skip:1 };
        [...V().querySelectorAll("*")].forEach(x => { x.__k = 1; }); const y = scrollY; render(); const E = [...V().querySelectorAll("*")], k = E.filter(x => x.__k).length; await w(450); const a = html(), dup = document.querySelectorAll("#view").length; R446.at = performance.now(); render(); await w(450); let b = html(); if (a !== b) { render(); await w(450); if (html() !== b) return { skip:1 }; } return { n:E.length, k, eq:a === b, dup, y:scrollY - y, a:a.length, b:b.length }; }, v);
      if (r.skip) continue; all += r.n; kept += r.k; ok(r.dup === 1, `${w}: ${v} نسختان من الصفحة`); ok(r.eq, `${w}: ${v} يختلف عن الرسم الكامل ${r.a}/${r.b}`); ok(!r.y, `${w}: ${v} قفز ${r.y}`); if (process.env.DBG) console.log(w, v, `${r.k}/${r.n}`); }
    ok(kept / all > .95, `${w}: بقي ${kept} من ${all}`); console.log(`${w}: بقي ${(kept / all * 100).toFixed(1)}% من العناصر بلا تبديل`);
    /* «عرض المزيد» يعمل بعد تحديث في الخلفية، في كل صفحة يظهر فيها (31/12/2026: كان يعمل على نسخة محذوفة) */
    const more = await p.evaluate(async views => { const w = ms => new Promise(r => setTimeout(r, ms)), out = [], n = () => document.querySelectorAll("#view .c170-h").length;
      S.srecs = []; for (let i = 0; i < 120; i++) S.khatibs.set("kx" + i, { n:200 + i, mosque:"مسجد اختبار " + i, area:"حولي", gov:"حولي", comm:"جالية تجريبية", pri:"خطيب اختبار " + i, bak:"" });
      for (const v of new Set([...views, "khdb"])) { go(v); await w(400); if (S.view !== v || !document.querySelector("#view .c170-more")) continue; R446.at = -1e4; document.activeElement?.blur?.(); S.focus = null; render(); await w(300); S.khatibs.get("kx0").note = v; render(); await w(300);
        const b = document.querySelector("#view .c170-more"), h0 = n(); if (!b) continue; b.click(); await w(400); out.push([v, h0, n()]); } return out; }, views);
    ok(more.some(x => x[0] === "khdb"), `${w}: قاعدة الخطباء بلا «عرض المزيد» ${JSON.stringify(more)}`); for (const [v, a, z] of more) ok(z < a, `${w}: «عرض المزيد» لا يعمل في ${v} ${a}/${z}`);
    /* إضافة صف في أول القائمة: الصفوف الأخرى لا تُستبدل */
    const s = await p.evaluate(() => { const mk = L => { const d = document.createElement("div"); d.innerHTML = `<ul>${L.map(i => `<li data-i="${i}"><b>${i}</b></li>`).join("")}</ul><details><summary>س</summary>ص</details><input value="">`; base446(d); return d; }, o = mk([1, 2, 3]), d = o.querySelector("details"), L = [...o.querySelectorAll("li")], tx = x => [...x.querySelectorAll("li")].map(y => y.textContent).join("");
      d.open = true; o.querySelector("input").value = "قديم"; L[1].classList.add("late"); diff446(o, mk([0, 1, 2, 3])); const a = [L.every(x => o.contains(x)), tx(o), d.isConnected || o.contains(d) && d.open, o.querySelector("input").value]; diff446(o, mk([0, 1, 9, 3])); diff446(o, mk([1, 9])); return [...a, tx(o)]; });
    ok(JSON.stringify(s) === JSON.stringify([true, "0123", true, "", "19"]), `${w}: ${JSON.stringify(s)}`); await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL quiet-render\n" + errs.join("\n")); process.exit(1); } console.log("PASS quiet-render");
})().catch(e => { console.error(e); process.exit(1); });
