// v249: تحقق متصفح حقيقي ببيانات اصطناعية: غرفة التحكم (بطاقة النسخة الخارجية)، لوحة القيادة والرادار بعدد فجوات المكافآت نفسه،
// ومركز المعاملات بأكثر من 1000 معاملة (ترقيم rpcList عبر حد max_rows في fake.js) مع إخفاء رقم مدني وآيبان اصطناعيين في الموضوع.
// التشغيل: node tools/e2e/audit249.e2e.js [مجلد الصور، الافتراضي /tmp/audit249-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/audit249-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });
const EXTRA = () => {
  const D = window.__DB, ago = h => new Date(Date.now() - h * 36e5).toISOString(), day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const gaps = [["2026-02", "قيد المراجعة", "غائب من دفعتي الاستيراد"], ["2026-08", "لم يُستورد بعد: يحتاج مراجعة", null], ["2026-09", "لم يُستورد بعد: يحتاج مراجعة", null],
    ["2026-10", "لم يُستورد بعد: يحتاج مراجعة", null], ["2026-11", "لم يُستورد بعد: يحتاج مراجعة", null]].map(([ym, status, note]) => ({ ym, status, note }));
  D.exec = D.exec || {}; D.exec.rw_gaps = { n: gaps.length, src: "finance_gaps(): أشهر غائبة من سجل المكافآت" };
  const radar = gaps.map(g => ({ kind: "finance_gap", title: "شهر غائب من سجل المكافآت", reason: g.status, evidence: "الشهر " + g.ym, prio: "متوسط", impact: "احتمال مكافآت غير مصروفة أو غير موثقة",
    owner: null, action: "راجع الشهر وحدد حالته", view: "rewards", ref: g.ym, at: null, due: null, needs_mgr: true, st: "open", score: 50, age_days: 0 }));
  const base = D.tx || [], T = [...base];
  for (let i = 0; T.length < 1250; i++) { const r = base[i % base.length]; T.push({ ...r, ref: "syn:" + i, no: "S-" + i, late: 0, open: false, links: [], subj: i === 0 ? "تحديث بيانات خطيب مدني 2990 1234 5678 آيبان KW81-CBKU-0000-0000-0000-1234-5601-01" : `معاملة اصطناعية ${i}` }); }
  T[0] = { ...T[0], subj: "طلب تحديث بيانات المدني ٢٩٩٠-١٢٣٤-٥٦٧٨ والآيبان KW81 CBKU 0000 0000 0000 1234 5601 01" };
  D.tx = T; D.maxRows = 1000;
  D.rpcFns = Object.assign(D.rpcFns || {}, {
    finance_gaps: () => gaps, radar_items: () => radar, radar_sync: () => radar, radar_stats: () => [{ resolved_7: 2, resolved_30: 6 }], obligations_list: () => [], booking_board: () => [],
    health_summary: () => ({ events: [], jobs: [], leases: [] }),
    control_room: () => ({ checked_at: ago(0.1), db_bytes: 48e6, incidents: { cron: [], health: [] },
      trends: [{ job: "jaliyat-daily-backup", schedule: "0 0 * * *", days: Array.from({ length: 14 }, (_, i) => ({ d: day(-i), ok: 1, f: 0, ms: 900 })) }],
      integrations: [{ key: "ipc-forward", last: ago(2), n_1d: 1, n_7d: 11, fail_7d: 0 }, { key: "watheqa-sync", last: ago(3), n_1d: 2, n_7d: 9, fail_7d: 0 }, { key: "counter-ingest", last: ago(1), n_1d: 2, n_7d: 4 }],
      backup: { last_ok: ago(3), count_7d: 7, kept: 45, dept_count_1d: 2, dept_last_ok: ago(5), bytes: 2.4e7 },
      heartbeat: { last_ok: ago(24), count: 9, count_7d: 9, last_fail: null, restore_at: ago(28), restore_ok: true },
      sizes: [{ t: "acts", bytes: 9e6, rows: 300 }, { t: "audit", bytes: 3e7, rows: 1300 }], cleanup: [] }) });
};

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [];
  const shot = async (p, f, full) => { const file = path.join(OUT, f); await p.screenshot({ path: file, fullPage: !!full }); shots.push(file); };
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript(EXTRA);
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`${w}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant/.test(m.text())) errs.push(`${w}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    await p.evaluate(() => { document.querySelectorAll("#tg,.tour,.wn-pop,.whatsnew").forEach(x => x.remove()); go("exec"); }); await p.waitForTimeout(900);
    await shot(p, `dash-${w}.png`); await shot(p, `dash-${w}-full.png`, true);
    const dash = await p.evaluate(() => (window.__DB.exec.rw_gaps || {}).n);
    const dashTxt = await p.locator('#view').innerText(); if (!/فجو|غائب/.test(dashTxt)) errs.push(`${w}: لوحة القيادة لا تعرض الفجوات`);
    await p.evaluate(() => { RD.loaded = false; RD.at = 0; return rdLoad(); }); await p.evaluate(() => go("radar")); await p.waitForTimeout(700);
    const rdN = await p.evaluate(() => (RD.list || []).filter(r => r.kind === "finance_gap").length);
    if (rdN !== dash) errs.push(`${w}: الرادار ${rdN} واللوحة ${dash}`);
    await shot(p, `radar-${w}.png`);
    await p.evaluate(() => go("txc")); await p.waitForTimeout(1200);
    const n = await p.evaluate(() => [TX.all.length, TX.err]); if (n[0] !== 1250 || n[1]) errs.push(`${w}: المعاملات ${n[0]} بدل 1250 ${n[1]}`);
    const pg = await p.evaluate(() => window.__DB.calls.filter(c => c[0] === "rpc" && /^tx_list/.test(c[1])).length); if (pg < 2) errs.push(`${w}: لم يُرقَّم الجلب (${pg})`);
    const vt = await p.locator("#view").innerText(); if (/2990 1234|٢٩٩٠-١٢٣٤|CBKU/.test(vt)) errs.push(`${w}: بيانات شخصية ظاهرة في مركز المعاملات`);
    if (!/••••••••••••/.test(vt)) errs.push(`${w}: الإخفاء لم يظهر في الموضوع`);
    await shot(p, `tx-${w}.png`);
    await p.evaluate(() => { go("home"); healthOpen(); }); await p.waitForTimeout(1200);
    const cr = await p.locator(".cr-hb").count(); if (cr !== 1) errs.push(`${w}: بطاقة النسخة الخارجية ${cr}`);
    await p.locator(".cr-hb").scrollIntoViewIfNeeded().catch(() => {}); await p.waitForTimeout(200);
    await shot(p, `control-${w}.png`);
    const crTxt = await p.locator(".cr-hb").innerText().catch(() => ""); if (!/آخر اختبار استرجاع/.test(crTxt) || !/نجح/.test(crTxt)) errs.push(`${w}: البطاقة ناقصة`);
    const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ow > 1) errs.push(`${w}: تمرير أفقي ${ow}px`);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(shots.join("\n"));
  if (errs.length) { console.error("فشل:\n- " + errs.join("\n- ")); process.exit(1); }
  console.log("OK");
})();
