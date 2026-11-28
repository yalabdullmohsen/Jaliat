// PERF31-3: قياس أداء صفحة الدخول على جوال بشبكة 3G بطيئة (400 كيلوبت/ث، تأخير 400 مللي ثانية) ومعالج أبطأ 4 مرات، بلا كاش ولا Service Worker.
// التشغيل: PLAYWRIGHT_CORE=<مسار playwright-core> CHROME=<مسار Chrome> node tools/perf/measure.js [url] [runs]
// يطبع FCP وDOMContentLoaded وload والمنقول (ك.ب) وعدد الطلبات لكل تشغيل، والوسيط. الأساس قبل PERF31: FCP 9956، DCL 10430، load 12844 مللي ثانية، 586 ك.ب. بعد PERF31-1/1ب: FCP 9900، DCL 9801، load 12753.
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
(async () => {
  const url = process.argv[2] || "https://injazkwt.com/", runs = +process.argv[3] || 3, out = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, headless: true });
  for (let i = 0; i < runs; i++) {
    const ctx = await b.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 2, isMobile: true, serviceWorkers: "block" });
    const p = await ctx.newPage(); const c = await ctx.newCDPSession(p);
    await c.send("Network.enable"); await c.send("Network.setCacheDisabled", { cacheDisabled: true });
    await c.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: 400 * 1024 / 8, uploadThroughput: 400 * 1024 / 8 });
    await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    let bytes = 0, reqs = 0; c.on("Network.loadingFinished", e => { bytes += e.encodedDataLength; reqs++; });
    await p.goto(url, { waitUntil: "load", timeout: 180000 });
    await p.waitForTimeout(1500);
    const m = await p.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; const f = performance.getEntriesByName("first-contentful-paint")[0];
      return { fcp: Math.round(f ? f.startTime : -1), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) }; });
    out.push({ ...m, kb: Math.round(bytes / 1024), reqs }); await ctx.close();
  }
  await b.close();
  const med = k => out.map(o => o[k]).sort((a, b) => a - b)[Math.floor(out.length / 2)];
  console.log(JSON.stringify({ runs: out, median: { fcp: med("fcp"), dcl: med("dcl"), load: med("load"), kb: med("kb"), reqs: med("reqs") } }));
})();
