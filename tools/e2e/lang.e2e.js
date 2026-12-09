// v247: مسح نصي لغوي لكل شاشات النظام (TITLES: 51 شاشة) ببيانات اصطناعية على 1440 و390.
// يفشل عند خطأ JavaScript، أو عدد بصيغة خاطئة ظاهرة («36 يوم»، «5 نشاط»، «2 طلب»)، أو تاريخ ISO ظاهر (2026-12-10)،
// أو AM/PM إنجليزية، أو «وزارة الأوقاف»، أو تنوين على الألف («قريباً»). القاموس: arNouns في add241 (tools/tests/lang-lexicon.js).
// الشاشات التي تملكها مسارات أخرى الآن (صندوق عملي والالتزامات add231) تُسجَّل ولا تُفشل.
// التشغيل: node tools/e2e/lang.e2e.js [جذر الموقع المبني] [مجلد الصور، الافتراضي /tmp/lang-shots] [قائمة شاشات للتصوير مفصولة بفواصل]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const { badCounts } = require("../tests/lang-lexicon.js");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", "..")), OUT = process.argv[3] || "/tmp/lang-shots";
const SHOTS = (process.argv[4] || "docs,txc,renew,stats,control,notif").split(",");
const DEFERRED_VIEWS = new Set(["myinbox", "oblig"]);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });

/* بيانات اصطناعية إضافية بمدد متفاوتة (1، 2، 5، 11، 36 يومًا) لتظهر كل فئات العدد — أسماء وهمية */
const EXTRA = () => {
  const D = window.__DB, day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const ago = h => new Date(Date.now() - h * 36e5).toISOString();
  [-36, -11, -5, -2, -1, 0, 1, 2, 5, 11, 36].forEach((n, i) => D.tasks.push({ id: 200 + i, title: `مهمة اصطناعية ${i + 1}`, assignee: "u1", due: day(n), status: "جديدة", waiting: null, created_at: ago(24 * (i + 1)) }));
  (D.notifications ||= []).push(...[0.02, 0.05, 1, 2, 5, 30, 50, 24 * 5, 24 * 36].map((h, i) => ({ id: 900 + i, user_id: "u1", title: `إشعار اصطناعي ${i + 1}`, body: "", kind: "info", link: "", created_at: ago(h), read_at: null })));
  for (const r of D.tx || []) if (r.ref === "rq:r1") r.late = 36;
  const kinds = ["permit_expiring", "approval_no_permit", "coord_request", "task_overdue", "booking_stale"], pr = ["حرج", "عالٍ", "متوسط"];
  const radar = Array.from({ length: 13 }, (_, i) => ({ kind: kinds[i % 5], prio: pr[i % 3], title: `حالة اصطناعية ${i + 1}`, st: "open", age_days: [0, 1, 2, 5, 13, 36][i % 6], reason: "سبب اصطناعي", evidence: "دليل اصطناعي", impact: "أثر", action: "إجراء مقترح", owner: null, due: day(i - 4), ref: null, view: null }));
  const cr = { checked_at: ago(0.1), db_bytes: 48e6, incidents: { cron: [{ job: "jaliyat-daily-backup", hits: 5, last_seen: ago(30), first_seen: ago(200), open: true, cause: "انتهاء المهلة", pattern: "timeout" }], health: [] },
    trends: [{ job: "jaliyat-daily-backup", schedule: "0 0 * * *", days: Array.from({ length: 14 }, (_, i) => ({ d: day(-i), ok: i % 5 ? 1 : 0, f: i % 5 ? 0 : 1, ms: 900 + i * 10 })) }],
    integrations: [{ key: "ipc-forward", last: ago(2), n_1d: 1, n_7d: 11, fail_7d: 3 }, { key: "watheqa-sync", last: ago(60), n_1d: 0, n_7d: 3 }, { key: "counter-ingest", last: ago(1), n_1d: 2, n_7d: 2, stale: 3 }],
    backup: { last_ok: ago(3), count_7d: 7, kept: 45, dept_count_1d: 2, dept_last_ok: ago(26), bytes: 2.4e7 },
    sizes: [{ t: "acts", bytes: 9e6, rows: 1 }, { t: "audit", bytes: 3e7, rows: 13 }], cleanup: [] };
  const ob = Array.from({ length: 4 }, (_, i) => ({ kind: "permit_expiry", title: `التزام اصطناعي ${i + 1}`, due: day(i * 3 - 3), reason: "", evidence: "", action: "", ref: "" }));
  const mk = window.supabase.createClient;
  window.supabase = { createClient: (...a) => { const c = mk(...a), rpc = c.rpc; c.rpc = async (n, x) => {
    if (n === "radar_items" || n === "radar_sync") return { data: radar, error: null }; if (n === "radar_stats") return { data: [], error: null }; if (n === "control_room") return { data: cr, error: null };
    if (n === "obligations_list") return { data: ob, error: null }; if (n === "health_summary") return { data: { events: [], jobs: [], leases: [] }, error: null }; return rpc(n, x); }; return c; } };
};
const ISO = /(?<![\d/])\d{4}-\d{2}-\d{2}(?![\d/])/g, AMPM = /\b\d{1,2}:\d{2}\s?(AM|PM)\b/g, TANWEEN = /[ء-ي]+اً/g;
const KEEP = ["خرج جزئياً"]; /* قيمة مخزنة من الخادم */

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], bad = new Map(), later = new Map(), shots = [];
  const note = (M, k, v) => { if (!M.has(k)) M.set(k, new Set()); M.get(k).add(v); };
  let nViews = 0;
  for (const [w, h, sfx] of [[1440, 900, "1440"], [390, 844, "390"]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    await ctx.addInitScript(EXTRA);
    const p = await ctx.newPage(); let cur = "boot";
    p.on("pageerror", e => errs.push(`${sfx}/${cur}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError/.test(m.text())) errs.push(`${sfx}/${cur}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    await p.evaluate(() => document.getElementById("tg")?.remove());
    const views = await p.evaluate(() => Object.keys(TITLES));
    const scan = async (name, sel) => {
      const t = await p.evaluate(s => [...document.querySelectorAll(s)].map(e => e.innerText).join("\n"), sel || "#title, #view, #drawer:not([hidden])");
      const M = DEFERRED_VIEWS.has(name) ? later : bad, k = `${sfx}/${name}`;
      for (const x of badCounts(t.replace(/«[^»\n]*»/g, "«»"))) note(M, k, `عدد: «${x}»`);
      for (const m of t.matchAll(ISO)) note(M, k, `ISO: «${m[0]}»`);
      for (const m of t.matchAll(AMPM)) note(M, k, `AM/PM: «${m[0]}»`);
      if (/وزارة الأوقاف/.test(t)) note(M, k, "«وزارة الأوقاف»");
      let u = t; for (const s of KEEP) u = u.split(s).join("");
      for (const m of u.matchAll(TANWEEN)) note(M, k, `تنوين: «${m[0]}»`);
    };
    const shot = async (f) => { const file = path.join(OUT, `${f}-${sfx}.png`); await p.screenshot({ path: file }); shots.push(file); };
    for (const v of views) {
      cur = v; nViews++;
      await p.evaluate(v => { try { closeDrawer?.(); } catch (_) {} go(v); }, v); await p.waitForTimeout(450);
      const real = await p.evaluate(() => S.view); /* شاشة تتحول للرئيسية في البيئة الاصطناعية تُحسب كالرئيسية */
      await scan(real === v ? v : "home");
      if (SHOTS.includes(v)) await shot(v);
    }
    /* أدراج وتفاصيل: مركز المعاملات، غرفة التحكم، الإشعارات */
    cur = "txc-detail"; await p.evaluate(() => go("txc")); await p.waitForTimeout(500); await p.click('[data-txsel="rq:r1"]').catch(() => {}); await p.waitForTimeout(400); await scan("txc-detail");
    cur = "control"; await p.evaluate(() => healthOpen()); await p.waitForTimeout(1000); await scan("control", "#drawer"); if (SHOTS.includes("control")) await shot("control");
    cur = "notif"; await p.evaluate(() => { try { closeDrawer(); } catch (_) {} go("tasks"); }); await p.waitForTimeout(300);
    await p.evaluate(() => (document.querySelector("#bell, [data-bell], .bell") || {}).click?.()); await p.waitForTimeout(600);
    await scan("notif", ".bell-l, .nt-l, #drawer:not([hidden]), .bell-pop"); if (SHOTS.includes("notif")) await shot("notif");
    await ctx.close();
  }
  await b.close(); srv.close();
  const dump = M => [...M].map(([k, s]) => `- ${k}: ${[...s].join("، ")}`).join("\n");
  console.log(`الشاشات الممسوحة: ${nViews} (${nViews / 2} شاشة × مقاسان)\nالصور:\n` + shots.join("\n"));
  if (later.size) console.log("مؤجل (مسار آخر: add231):\n" + dump(later));
  if (bad.size) console.log("صياغة خاطئة ظاهرة:\n" + dump(bad));
  if (errs.length) { console.error("FAIL أخطاء JavaScript:\n- " + [...new Set(errs)].join("\n- ")); process.exit(1); }
  if (bad.size) process.exit(2);
  console.log("OK: لا أخطاء ولا صياغة خاطئة ظاهرة في كل الشاشات");
})().catch(e => { console.error("FAIL", e); process.exit(1); });
