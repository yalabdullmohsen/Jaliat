// v241: صياغة الأعداد مع المعدود في متصفح حقيقي ببيانات اصطناعية: صندوق عملي، مركز المعاملات، غرفة التحكم، الرادار (1440 و390).
// يفشل عند أي خطأ JavaScript أو إن ظهر في النص المرئي عدد بصيغة خاطئة («9 يوم»، «10 بند»، «13 يوم»، «5 نشاط»).
// التشغيل: node tools/e2e/ar-count.e2e.js [جذر الموقع المبني، الافتراضي جذر المستودع] [مجلد الصور، الافتراضي /tmp/ar-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", "..")), OUT = process.argv[3] || "/tmp/ar-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });
/* بيانات اصطناعية إضافية: مهام عليّ بمهل متفاوتة، ورادار، وغرفة تحكم، والتزامات — أسماء وهمية بلا بيانات شخصية */
const EXTRA = () => {
  const D = window.__DB, day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const ago = h => new Date(Date.now() - h * 36e5).toISOString();
  [-9, -13, -2, -1, 0, 1, 2, 5, 11, -25].forEach((n, i) => D.tasks.push({ id: 100 + i, title: `مهمة اصطناعية ${i + 1}`, assignee: "u1", due: day(n), status: "جديدة", waiting: null, created_at: "2026-11-20T08:00:00Z" }));
  for (const r of D.tx || []) if (r.ref === "rq:r1") r.late = 9; else if (r.ref === "wq:w7102") { r.late = 2; r.natt = 5; } else if (r.ref === "ap:2611-7001") r.natt = 1;
  const kinds = ["permit_expiring", "approval_no_permit", "coord_request", "task_overdue", "booking_stale"], pr = ["حرج", "عالٍ", "متوسط"];
  const radar = Array.from({ length: 13 }, (_, i) => ({ kind: kinds[i % 5], prio: pr[i % 3], title: `حالة اصطناعية ${i + 1}`, st: "open", age_days: [0, 1, 2, 5, 13, 26][i % 6], reason: "سبب اصطناعي", evidence: "دليل اصطناعي", impact: "أثر", action: "إجراء مقترح", owner: null, due: day(i - 4), ref: null, view: null }));
  const cr = { checked_at: ago(0.1), db_bytes: 48e6, incidents: { cron: [{ job: "jaliyat-daily-backup", hits: 5, last_seen: ago(30), first_seen: ago(200), open: true, cause: "انتهاء المهلة", pattern: "timeout" }], health: [] },
    trends: [{ job: "jaliyat-daily-backup", schedule: "0 0 * * *", days: Array.from({ length: 14 }, (_, i) => ({ d: day(-i), ok: i % 5 ? 1 : 0, f: i % 5 ? 0 : 1, ms: 900 + i * 10 })) }],
    integrations: [{ key: "ipc-forward", last: ago(2), n_1d: 1, n_7d: 11, fail_7d: 0 }, { key: "watheqa-sync", last: ago(60), n_1d: 0, n_7d: 3 }, { key: "counter-ingest", last: ago(1), n_1d: 2, n_7d: 2, stale: 3 }],
    backup: { last_ok: ago(3), count_7d: 7, kept: 45, dept_count_1d: 2, dept_last_ok: ago(26), bytes: 2.4e7 },
    sizes: [{ t: "acts", bytes: 9e6, rows: 1 }, { t: "audit", bytes: 3e7, rows: 13 }, { t: "permits", bytes: 2e6, rows: 2 }, { t: "tasks", bytes: 1e6, rows: 7 }], cleanup: [] };
  const ob = Array.from({ length: 4 }, (_, i) => ({ kind: "permit_expiry", title: `التزام اصطناعي ${i + 1}`, due: day(i * 3 - 3), reason: "", evidence: "", action: "", ref: "" }));
  const mk = window.supabase.createClient;
  window.supabase = { createClient: (...a) => { const c = mk(...a), rpc = c.rpc; c.rpc = async (n, x) => {
    if (n === "radar_items" || n === "radar_sync") return { data: radar, error: null }; if (n === "radar_stats") return { data: [], error: null }; if (n === "control_room") return { data: cr, error: null };
    if (n === "obligations_list") return { data: ob, error: null }; if (n === "health_summary") return { data: { events: [], jobs: [], leases: [] }, error: null }; return rpc(n, x); }; return c; } };
};
const BAD = /(?<![\d.,])(?:(?:[3-9]|10) (?:يوم|بند|نشاط|طلب|مهمة|تصريح|مسجد|خطيب|حالة|صف|مرفق|معاملة)|(?:1[1-9]|[2-9]\d) (?:يوم|بند|نشاط|طلب|تصريح|مسجد|خطيب|صف|مرفق))(?![\u0600-\u06FF])/g;

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [], bad = new Set();
  const page = async (w, h, name) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    await ctx.addInitScript(EXTRA);
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`${name}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError/.test(m.text())) errs.push(`${name}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    await p.evaluate(() => document.getElementById("tg")?.remove());
    return { p, ctx };
  };
  /* sel: نطاق فحص النص (الدرج وحده في غرفة التحكم)؛ deferred: شاشة وحدتها مؤجلة لمسار آخر (add230) فتُسجَّل ولا تُفشل */
  const later = new Set();
  const shot = async (p, f, sel, deferred) => { const file = path.join(OUT, f); await p.screenshot({ path: file, fullPage: false }); shots.push(file);
    const t = await p.evaluate(s => (s ? document.querySelector(s) : document.body)?.innerText || "", sel || null);
    for (const m of t.matchAll(BAD)) (deferred ? later : bad).add(`${f}: «${m[0]}»`); };
  for (const [w, h, sfx] of [[1440, 900, "1440"], [390, 844, "390"]]) {
    const { p, ctx } = await page(w, h, sfx);
    await p.evaluate(() => go("myinbox")); await p.waitForTimeout(900); await shot(p, `inbox-${sfx}.png`);
    await p.evaluate(() => go("txc")); await p.waitForTimeout(900); await shot(p, `txc-${sfx}.png`);
    if (sfx === "1440") { await p.click('[data-txsel="rq:r1"]').catch(() => {}); await p.waitForTimeout(500); await shot(p, `txc-detail-${sfx}.png`); }
    await p.evaluate(() => go("radar")); await p.waitForTimeout(900); await shot(p, `radar-${sfx}.png`);
    await p.evaluate(() => go("home")); await p.waitForTimeout(900); await shot(p, `home-radar-${sfx}.png`, "#rd-home, .rd-home, #view", true);
    await p.evaluate(() => healthOpen()); await p.waitForTimeout(1200); await shot(p, `control-${sfx}.png`, "#drawer");
    await p.evaluate(() => document.querySelector(".cr-two")?.scrollIntoView()); await p.waitForTimeout(200); await shot(p, `control-b-${sfx}.png`, "#drawer");
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log("الصور:\n" + shots.join("\n"));
  if (later.size) console.log("مؤجل (add230 الرئيسية الذكية، مسار آخر):\n- " + [...later].join("\n- "));
  if (bad.size) console.log("صيغ عدد خاطئة ظاهرة:\n- " + [...bad].join("\n- "));
  if (errs.length) { console.error("FAIL\n- " + [...new Set(errs)].join("\n- ")); process.exit(1); }
  if (bad.size) process.exit(2);
  console.log("OK: لا أخطاء ولا صيغ عدد خاطئة ظاهرة");
})().catch(e => { console.error("FAIL", e); process.exit(1); });
