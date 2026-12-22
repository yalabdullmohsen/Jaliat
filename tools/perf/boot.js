// v236 (المسار I، الأداء): قياس إقلاع الموقع الرئيسي ببيانات اصطناعية كبيرة (5000 نشاط) وخادم Supabase وهمي.
// يقيس: زمن أول رسم، زمن loadAll (من أول طلب acts حتى امتلاء S.acts)، زمن ظهور الرئيسية بالبيانات،
// عدد طلبات الشبكة الفعلية، وعدد الطلبات المنطقية لـ Supabase (from/rpc/functions) ومكرراتها خلال أول 12 ثانية.
// كل طلب Supabase وهمي يتأخر LAT مللي ثانية ليظهر أثر التكرار في الزمن.
// التشغيل: node tools/perf/boot.js [runs=3] [acts=5000]   (PW=<مسار playwright> اختياري)
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), E2E = path.join(ROOT, "tools", "e2e");
const RUNS = +process.argv[2] || 3, N = +process.argv[3] || 5000, LAT = +(process.env.LAT || 60), WAIT = +(process.env.WAIT || 12000);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/json", ".svg": "image/svg+xml" };

const big = `(() => { const D = window.__DB, G = ["العاصمة","حولي","الفروانية","الأحمدي","الجهراء","مبارك الكبير"], T = ["درس ديني","محاضرة دينية","دورة علمية"],
  C = ["الهندية","الفلبينية","الإندونيسية","البنغالية","السريلانكية","النيبالية","الإثيوبية","الأردوية"], ST = ["مجدول","مكتمل","ملغى"], TM = ["بعد صلاة المغرب","بعد صلاة العشاء","بعد صلاة العصر","بعد صلاة الفجر"];
  D.acts = []; for (let i = 0; i < ${N}; i++) { const m = 1 + (i % 12), d = 1 + (i % 27);
    D.acts.push({ id: "a" + i, dept: "com_m", updated_at: "2026-11-01T08:00:00Z", data: { title: "نشاط تجريبي " + i, type: T[i % 3], comm: C[i % C.length], lect: "محاضر " + (i % 300),
      mosque: "مسجد تجريبي " + (i % 400), gov: G[i % 6], time: TM[i % 4], days: [i % 7], daily: false, start: "2026-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0"),
      end: "2026-12-31", status: ST[i % 3], doc: "", notes: "", n: i % 40 } }); }
  D.khatibs = Array.from({ length: 300 }, (_, i) => ({ id: "k" + i, dept: "com_m", data: { name: "خطيب " + i, comm: C[i % C.length], mosque: "مسجد تجريبي " + i } }));
  D.refs = [{ id: "mosques", data: { list: Array.from({ length: 400 }, (_, i) => ({ name: "مسجد تجريبي " + i, gov: G[i % 6] })) } }, { id: "docs", data: { list: [] } }, { id: "comms", data: { list: C } }, { id: "coords", data: { list: [] } }];
})();`;

// يغلّف العميل الوهمي: يسجّل كل طلب منطقي بتوقيعه ويؤخره LAT مللي ثانية.
const inst = `(() => { const W = window.__NET = [], cc = window.supabase.createClient, LAT = ${LAT}, delay = v => new Promise(r => setTimeout(() => r(v), LAT));
  window.supabase.createClient = (...a) => { const c = cc(...a), from = c.from, rpc = c.rpc, inv = c.functions.invoke;
    c.from = t => { const api = from(t), sig = [t]; const p = new Proxy(api, { get(o, k) { const v = o[k]; if (typeof v !== "function") return v;
        if (k === "then") return (ok, no) => { const rec = { t0: performance.now(), k: "from", sig: sig.join(" ") }; W.push(rec);
          return v.call(o, r => delay(r)).then(r => { rec.t1 = performance.now(); rec.n = Array.isArray(r?.data) ? r.data.length : 1; return r; }).then(ok, no); };
        return (...a) => { sig.push(k + "(" + a.map(x => typeof x === "function" ? "fn" : JSON.stringify(x)).join(",") + ")"); const r = v.apply(o, a); return r === o ? p : r; }; } }); return p; };
    c.rpc = async (n, a) => { const rec = { t0: performance.now(), k: "rpc", sig: "rpc " + n + " " + JSON.stringify(a || {}) }; W.push(rec); const r = await rpc(n, a); await delay(); rec.t1 = performance.now(); return r; };
    c.functions.invoke = async (n, o) => { W.push({ t0: performance.now(), k: "fn", sig: "fn " + n }); const r = await inv(n, o); await delay(); return r; };
    return c; }; })();`;

const fakeLib = [fs.readFileSync(path.join(E2E, "seed.js"), "utf8"), big, fs.readFileSync(path.join(E2E, "fake.js"), "utf8"), inst].join("\n;\n");

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const out = [];
  for (let i = 0; i < RUNS; i++) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); });
    const p = await ctx.newPage(), net = [], errs = [];
    p.on("pageerror", e => errs.push(e.message));
    p.on("request", q => net.push(q.url().replace(base, "").split("?")[0]));
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, async rt => { const u = rt.request().url();
      if (/supabase-js|@supabase/.test(u)) return rt.fulfill({ status: 200, contentType: "text/javascript", body: fakeLib });
      if (/xlsx/.test(u)) return rt.fulfill({ status: 200, contentType: "text/javascript", body: "window.XLSX={utils:{}};" });
      if (/\.js(\?|$)/.test(u)) return rt.fulfill({ status: 200, contentType: "text/javascript", body: "" });
      if (/\.css(\?|$)|fonts\.googleapis/.test(u)) return rt.fulfill({ status: 200, contentType: "text/css", body: "" });
      return rt.fulfill({ status: 200, contentType: "application/json", body: "{}" }); });
    /* المكتبة صارت محلية مع الموقع: تُستبدل بالعميل الوهمي، ويُرفع فحص التكامل */
    await ctx.route(/\/supabase[^/]*\.js/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: fakeLib }));
    const t0 = Date.now();
    await p.goto(base + "/index.html", { waitUntil: "load" });
    await p.waitForFunction(n => typeof S !== "undefined" && S.acts && S.acts.size >= n && document.querySelector("#view") && !document.querySelector("#view .loading"), N, { timeout: 60000 });
    const ready = Date.now() - t0;
    await p.waitForTimeout(WAIT);
    const m = await p.evaluate(process_env_dump => { const n = performance.getEntriesByType("navigation")[0], f = performance.getEntriesByName("first-contentful-paint")[0], W = window.__NET;
      const acts = W.filter(r => r.k === "from" && /^acts select/.test(r.sig)), la = acts.length ? Math.round(Math.max(...acts.map(r => r.t1 || 0)) - acts[0].t0) : -1;
      const cnt = {}; W.forEach(r => cnt[r.sig] = (cnt[r.sig] || 0) + 1);
      const dup = Object.entries(cnt).filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]);
      return { fcp: Math.round(f ? f.startTime : -1), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), loadAll: la, sb: W.length, sbBoot: W.filter(r => r.t0 < 5000).length, sbDup: dup.reduce((s, [, c]) => s + c - 1, 0), dupTop: dup.slice(0, 12), sigs: process_env_dump ? W.map(r => Math.round(r.t0) + " " + r.sig.slice(0, 140)) : undefined, heapMB: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576) }; }, !!process.env.DUMP);
    // زمن إعادة رسم شاشة الأنشطة (أطول قائمة) بعد الإقلاع
    const rr = await p.evaluate(async () => { if (typeof go !== "function") return [-1, -1, -1]; const t0 = performance.now(); derive(); const dv = Math.round(performance.now() - t0); const t = performance.now(); go("acts"); await new Promise(r => requestAnimationFrame(() => setTimeout(r))); const a = performance.now() - t;
      const t2 = performance.now(); go("home"); await new Promise(r => requestAnimationFrame(() => setTimeout(r))); return [Math.round(a), Math.round(performance.now() - t2), dv]; });
    out.push({ ready, ...m, net: net.length, netList: net, renderActs: rr[0], renderHome: rr[1], derive: rr[2], errs: errs.slice(0, 5) });
    await ctx.close();
  }
  await b.close(); srv.close();
  const med = k => out.map(o => o[k]).sort((a, b) => a - b)[Math.floor(out.length / 2)];
  const keys = ["fcp", "dcl", "load", "ready", "loadAll", "net", "sb", "sbBoot", "sbDup", "derive", "renderActs", "renderHome", "heapMB"];
  console.log(JSON.stringify({ median: Object.fromEntries(keys.map(k => [k, med(k)])), dupTop: out[0].dupTop, netList: out[0].netList, sigs: out[0].sigs, errs: out[0].errs }, null, 1));
})().catch(e => { console.error("FAIL", e); process.exit(1); });
