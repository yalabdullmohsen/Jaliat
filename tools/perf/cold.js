// D-01: يكتب src/cold.txt: مفاتيح الدوال التي لا تُنفَّذ في الإقلاع لأي دور (وشاشة الدخول)، فينقلها src/split.js إلى app-more.js.
// يُشغَّل عند تجاوز النواة حدّها في tools/tests/perf-split.test.js. ما لم يُسجَّل يبقى في النواة، فنسيان التشغيل يكبّرها ولا يعطّل شيئًا.
// التشغيل: ESBUILD_PATH=<…/esbuild> PW=<playwright-core> CHROME=<chrome> node tools/perf/cold.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs"), { execFileSync } = require("node:child_process");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright"), { candidates, MIN } = require("../../src/split.js");
const ROOT = path.join(__dirname, "..", ".."), E2E = path.join(ROOT, "tools", "e2e"), SRC = path.join(ROOT, "src");
/* v689: بعض أسطر الإقلاع لا تعمل إلا على نوع جهاز بعينه. القياس بهوية سطح المكتب وحدها نقل standalone إلى app-more.js، فتوقف الفتح على كل آيفون وآيباد (23/12/2026) */
const UA = require("../e2e/devices.js");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
(async () => {
  execFileSync("python3", [path.join(SRC, "build.py")], { env: { ...process.env, NO_SPLIT: "1" }, stdio: "inherit" });
  const code = fs.readFileSync(path.join(SRC, "app.js"), "utf8"), page = fs.readFileSync(path.join(SRC, "index.html"), "utf8").replace(/ integrity="[^"]*"/g, "");
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html", f = path.join(ROOT, u);
    if (u === "index.html" || u === "app.js") { r.writeHead(200, { "Content-Type": TYPES[path.extname(u)] }); return r.end(u === "app.js" ? code : page); }
    if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(e ? "" : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r));
  const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : {}), ran = new Map();
  const P = (id, username, name, dept) => ({ id, username, name, role: "viewer", dept, active: true, title: "", can_permit: false, created_at: "2026-01-01T00:00:00Z" });
  for (const uid of ["", "u1", "u2", "u3", "u4", "u5", "u6", "u7"]) for (const [width, theme, userAgent] of [[390, "light", UA.iphone], [390, "light", UA.android], [1024, "light", UA.ipad], [1440, "dark"]]) {
    const ctx = await b.newContext({ userAgent, hasTouch: !!userAgent, viewport: { width, height: 900 }, serviceWorkers: width > 600 ? "allow" : "block", locale: "ar", timezoneId: "Asia/Kuwait" });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status: 200, contentType: /css/.test(rt.request().url()) ? "text/css" : "text/javascript", body: "" }));
    await ctx.addInitScript(([id, t]) => { if (id) localStorage.setItem("uid", id); localStorage.setItem("jl-last-seen:" + id, "2026-12-01T00:00:00Z"); localStorage.setItem("start91:" + id, "1"); localStorage.setItem("jal9:theme", JSON.stringify(t)); sessionStorage.setItem("sri-retry", "1"); }, [uid, theme]);
    await ctx.addInitScript({ path: path.join(E2E, "seed.js") });
    await ctx.addInitScript(l => window.__DB.profiles.push(...l), [P("u6", "mon_all", "مراقب عام", "all"), P("u7", "mon_dept", "مراقب قسم", "com_m")]);
    await ctx.addInitScript({ path: path.join(E2E, "fake.js") });
    const p = await ctx.newPage(), c = await ctx.newCDPSession(p); await c.send("Profiler.enable"); await c.send("Profiler.startPreciseCoverage", { callCount: true, detailed: false });
    await p.goto(base + "/index.html");
    await p.waitForFunction(id => { try { return id ? !document.getElementById("app").hidden && !!S.me : !document.getElementById("login").hidden; } catch (e) { return false; } }, uid, { timeout: 60000 });
    await p.waitForTimeout(3000);   /* مؤقتات ما بعد الإقلاع */
    /* ما يعمل عند الخلل أو انقطاع الاتصال يبقى في النواة: هو أول ما يُطلب حين لا يصل الملف الثاني */
    await p.evaluate(() => { logErr("cold", new Error("cold")); toast("cold"); for (const e of [new ErrorEvent("error", { message: "cold", error: new Error("cold") }), new PromiseRejectionEvent("unhandledrejection", { promise: Promise.resolve(), reason: new Error("cold") }), new Event("offline"), new Event("online"), new Event("focus"), new Event("blur"), new Event("resize"), new Event("scroll"), new Event("pageshow"), new Event("pagehide")]) window.dispatchEvent(e); document.dispatchEvent(new Event("visibilitychange"));
      /* أحداث قد تقع قبل وصول app-more.js (لوحة المفاتيح ومؤشر اللمس وتغيّر المقاس): معالجاتها في النواة */
      for (const t of ["resize", "scroll"]) window.visualViewport?.dispatchEvent(new Event(t)); for (const t of ["pointerdown", "pointerup", "pointermove", "mousedown", "mouseup", "mouseover", "touchstart", "touchmove", "touchend", "focusin", "focusout", "keyup", "wheel", "toggle", "scroll", "selectionchange"]) document.body.dispatchEvent(new Event(t, { bubbles: true })); document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true })); });
    await p.waitForTimeout(500);
    const { result } = await c.send("Profiler.takePreciseCoverage");
    for (const f of result.find(s => /\/app\.js/.test(s.url)).functions) { const g = f.ranges[0]; if (g.count) ran.set(g.endOffset, (ran.get(g.endOffset) || new Set()).add(g.startOffset)); }
    await ctx.close();
  }
  await b.close(); srv.close();
  /* بداية الدالة عند المتصفح قد تسبق بداية العقدة (اسم طريقة أو async)، والنهاية واحدة */
  const hot = new Set(), cold = new Set();
  for (const f of candidates(code)) if (f.node.end - f.node.start >= MIN) { if ([...(ran.get(f.node.end) || [])].some(s => s <= f.node.start && s >= f.node.start - 60)) hot.add(f.key); else if (f.ok) cold.add(f.key); }
  /* v687: دوال الفتح تعمل قبل وصول app-more.js، ومكتبة الدخول الحقيقية (لا الاصطناعية هنا) تطلبها فورًا: تبقى في النواة بما في داخلها */
  const all = candidates(code), early = all.filter(f => /(^|[^\w$])(authLock|authFetch|within|boot[A-Z]\w*)=$/.test(code.slice(Math.max(0, f.node.start - 24), f.node.start)) || /^(bootWait|showLogin|lcRead)$/.test(f.node.id?.name || ""));
  for (const f of all) if (early.some(e => f.node.start >= e.node.start && f.node.end <= e.node.end)) cold.delete(f.key);
  hot.forEach(k => cold.delete(k));
  fs.writeFileSync(path.join(SRC, "cold.txt"), [...cold].sort().join("\n") + "\n"); console.log("cold:", cold.size, "hot:", hot.size);
})().catch(e => { console.error("FAIL", e); process.exit(1); });
