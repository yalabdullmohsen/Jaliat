// D-01: جاهزية الواجهة بعد الدخول (من فتح الصفحة حتى ظهور #app وتحميل S.me) ببيانات اصطناعية، بلا شبكة، مع تبطيء المعالج.
// التشغيل: PW=<playwright-core> CHROME=<chrome> node tools/perf/ready.js [runs=5] [cpu=4]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), E2E = path.join(ROOT, "tools", "e2e");
const RUNS = +process.argv[2] || 5, CPU = +process.argv[3] || 4;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : {});
  const out = [];
  for (let i = 0; i < RUNS; i++) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", locale: "ar", timezoneId: "Asia/Kuwait" });
    await ctx.route(u => !u.href.startsWith(base), rt => /\.css(\?|$)|fonts\.googleapis/.test(rt.request().url()) ? rt.fulfill({ status: 200, contentType: "text/css", body: "" }) : rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path: path.join(E2E, "seed.js") }); await ctx.addInitScript({ path: path.join(E2E, "fake.js") });
    const p = await ctx.newPage(), c = await ctx.newCDPSession(p); await c.send("Emulation.setCPUThrottlingRate", { rate: CPU });
    const t0 = Date.now(); await p.goto(base + "/index.html");
    await p.waitForFunction(() => { try { const a = document.getElementById("app"); return a && !a.hidden && getComputedStyle(a).display !== "none" && !!S.me; } catch (e) { return false; } }, null, { timeout: 120000 });
    const ex = await p.evaluate(() => { const r = performance.getEntriesByType("resource").find(e => /app\.js/.test(e.name)); return r ? Math.round(r.responseEnd) : -1; }); out.push(Date.now() - t0); (global.ends = global.ends || []).push(ex); await ctx.close();
  }
  await b.close(); srv.close();
  out.sort((a, b) => a - b); console.log(JSON.stringify({ runs: out, medianMs: out[Math.floor(out.length / 2)], cpu: CPU, appJsLoadedAtMs: global.ends }));
})().catch(e => { console.error("FAIL", e.message); process.exit(1); });
