// فحص وميض الإقلاع (STAB): يلتقط أول رسم قبل تنفيذ app.js المؤجَّل، ويقارن لون الخلفية باللون النهائي للثيم.
// يكشف «الشاشة البيضاء تظهر ثم تذهب»: FOUC الثيم (المستخدم اختار ثيمًا يخالف إعداد الجهاز) والفراغ أثناء انتظار الجلسة.
// التشغيل: node tools/e2e/boot-flash.e2e.js [out]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/boot-flash";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".webmanifest":"application/json", ".gz":"application/gzip" };
fs.mkdirSync(OUT, { recursive: true });
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split("?")[0]); let f = path.join(ROOT, u === "/" ? "/index.html" : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "text/plain" }); res.end(fs.readFileSync(f));
});
const DARK_BG = "rgb(12, 20, 17)", LIGHT_BG = "rgb(247, 246, 242)";   // #0C1411 / #F7F6F2
const expectedBg = (scheme, stored) => (stored === "dark" || (stored !== "light" && scheme === "dark")) ? DARK_BG : LIGHT_BG;

(async () => {
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(); const rows = []; let flashes = 0;
  for (const width of [390, 1440]) for (const scheme of ["light", "dark"]) for (const stored of ["", "light", "dark"]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport: { width, height: width === 390 ? 844 : 900 }, colorScheme: scheme });
    // الجلسة قائمة (مستخدم مسجّل) لنرى شاشة التطبيق لا الدخول
    await ctx.addInitScript(([st]) => { try { if (st) localStorage.setItem("jal9:theme", JSON.stringify(st)); } catch(e){} localStorage.setItem("uid", "u1"); window.__PERMS = [];
      // التقاط أول رسم فعلي: أول إطار بعد وجود body وقبل تنفيذ app.js المؤجَّل
      requestAnimationFrame(() => requestAnimationFrame(() => { if (window.__firstBg) return; try { window.__firstBg = getComputedStyle(document.body).backgroundColor; window.__firstTheme = document.documentElement.getAttribute("data-theme") || ""; } catch(e){} })); }, [stored]);
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    // تأخير app.js لالتقاط أول رسم قبل تنفيذ الثيم بالجافاسكربت
    await ctx.route(/\/app\.js/, async rt => { await new Promise(r => setTimeout(r, 900)); const body = fs.readFileSync(path.join(ROOT, "app.js")); rt.fulfill({ status: 200, contentType: "text/javascript", body }); });
    await ctx.route(/supabase|jsdelivr|cdnjs|googleapis|gstatic|brand\.js/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    const p = await ctx.newPage();
    await p.goto(`${base}/index.html`, { waitUntil: "commit" });
    // ننتظر أول رسم (التُقط في init script) قبل أن ينتهي app.js المؤجَّل
    await p.waitForFunction(() => window.__firstBg, null, { timeout: 5000 }).catch(() => {});
    const preBg = await p.evaluate(() => window.__firstBg || getComputedStyle(document.body).backgroundColor);
    const tag = `${width}-${scheme}-s${stored || "auto"}`;
    await p.screenshot({ path: path.join(OUT, `pre-${tag}.png`) });
    const exp = expectedBg(scheme, stored);
    const flash = preBg !== exp;
    if (flash) flashes++;
    rows.push({ tag, preBg, expected: exp, flash });
    await p.waitForTimeout(1400);
    const postBg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await p.screenshot({ path: path.join(OUT, `post-${tag}.png`) });
    rows[rows.length - 1].postBg = postBg;
    await ctx.close();
  }
  await b.close(); srv.close();
  for (const r of rows) console.log(`${r.flash ? "FLASH" : "ok   "} ${r.tag.padEnd(22)} pre=${r.preBg.padEnd(18)} post=${r.postBg.padEnd(18)} exp=${r.expected}`);
  console.log(`\nوميض الإقلاع: ${flashes} من ${rows.length} حالة. الصور في ${OUT}`);
  process.exit(0);
})();
