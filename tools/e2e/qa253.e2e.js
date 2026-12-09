// v253: نافذة التأكيد الموحدة وفحص ما قبل تصدير كشف المكافآت في متصفح حقيقي ببيانات اصطناعية (seed.js وfake.js)،
// صور على 1440 و390؛ يفشل عند أي خطأ JavaScript، أو إن صُدّر ملف رغم المشكلات، أو إن لم يُسجَّل سبب المسودة عبر fin_export_log.
// التشغيل: node tools/e2e/qa253.e2e.js [مجلد الصور، الافتراضي /tmp/qa253]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/qa253";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });
/* بيانات المكافآت: شهر 2026-11 بخطيبين أحدهما بآيبان غير صالح، وطلب تصحيح معلّق، وفجوة شهر سابق */
const EXTRA = () => { const D = window.__DB;
  D.settings = (D.settings || []).filter(s => s.key !== "perms").concat([{ key: "perms", value: { fin_export: ["u1"], iban_view: ["u1"] } }]);
  D.reward_history = [["r1", "2900000000001", "أحمد عبد الله"], ["r2", "2900000000002", "خالد محمود"], ["r3", "2900000000003", "سالم يوسف"]].map(([id, cid, name]) => ({ id, month: "2026-11", cid, name, bank: "بيت التمويل الكويتي", count: 4, amount: 80, dept: "com_m", iban_last4: "1234", iban_ok: cid !== "2900000000002", source: "system" }));
  D.khatib_bank = D.reward_history.map(r => ({ cid: r.cid, name: r.name, bank: r.bank, dept: "com_m", iban_last4: "1234", iban_ok: r.iban_ok }));
  D.sermon_corrections = [{ id: 1, status: "pending", reason: "خطبة مكررة", requested_at: "2026-12-02T09:00:00Z", snapshot: { fri: "2026-11-14", name: "سالم يوسف", amount: 20 } }];
  D.rpcFns = Object.assign(D.rpcFns || {}, { finance_gaps: () => [{ ym: "2026-09", status: "غير محسوم: لا سجلات ولا مراجعة", note: null }], fin_export_log: () => null, my_perms: () => ["fin_export", "iban_view"] }); };

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [];
  const shot = async (p, f) => { const file = path.join(OUT, f); await p.screenshot({ path: file, fullPage: false }); shots.push(file); };
  const run = async (w, h, tag) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar", acceptDownloads: true });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    await ctx.addInitScript(EXTRA);
    const p = await ctx.newPage(); let dl = 0; p.on("download", () => dl++);
    p.on("pageerror", e => errs.push(`${tag}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant/.test(m.text())) errs.push(`${tag}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    /* 1) فحص ما قبل التصدير: كشوف البنوك المعتمدة لشهر 2026-11 */
    await p.evaluate(() => { document.getElementById("tg")?.remove(); SR.tab = "hist"; go("rewards"); }); await p.waitForTimeout(1200);
    await p.evaluate(() => { RH.m = "2026-11"; render(); }); await p.waitForTimeout(400);
    await p.evaluate(() => { window.XLSX = { utils: { book_new: () => ({ SheetNames: [], Sheets: {} }), aoa_to_sheet: () => ({ "!ref": "A1:F5" }), book_append_sheet: (wb, ws, n) => { wb.SheetNames.push(n); wb.Sheets[n] = ws; }, decode_range: () => ({ e: { c: 5 } }), sheet_add_aoa: () => {} }, writeFile: (wb, n) => { window.__xlsx = { names: wb.SheetNames, file: n }; } }; rhXls(); });
    await p.waitForSelector("dialog.ucf[open]", { timeout: 5000 }); await p.waitForTimeout(300);
    const items = await p.locator("dialog.ucf .xp-l li").count(); if (items !== 3) errs.push(`${tag}: أسباب المنع ${items} بدل 3`);
    const t0 = await p.locator("dialog.ucf .xp-l li").first().innerText(); if (!/خطيب واحد بلا آيبان صالح/.test(t0) || !/خالد محمود/.test(t0) || /أحمد/.test(t0)) errs.push(`${tag}: سبب الآيبان غير دقيق: ${t0}`);
    if (await p.evaluate(() => !!window.__xlsx)) errs.push(`${tag}: صُدّر الملف رغم المشكلات`);
    await shot(p, `xp-${w}.png`);
    /* مسودة بلا سبب: تُرفض؛ ثم بسبب: تُسجَّل وتُصدَّر موسومة */
    await p.click('dialog.ucf button[value="draft"]'); await p.waitForTimeout(200);
    if (!(await p.locator("dialog.ucf[open]").count())) errs.push(`${tag}: المسودة قُبلت بلا سبب`);
    if (!/اكتب سبب/.test(await p.locator("#xp-err").innerText())) errs.push(`${tag}: لا رسالة خطأ داخل النافذة`);
    await shot(p, `xp-${w}-noreason.png`);
    await p.fill("#xp-why", "طلب المدير للمراجعة الأولية"); await shot(p, `xp-${w}-reason.png`);
    await p.click('dialog.ucf button[value="draft"]'); await p.waitForTimeout(600);
    const x = await p.evaluate(() => window.__xlsx), log = await p.evaluate(() => window.__DB.calls.filter(c => c[0] === "rpc" && c[1] === "fin_export_log").map(c => c[2].p_scope));
    if (!x || !/^مسودة غير معتمدة - /.test(x.file) || x.names[0] !== "مسودة غير معتمدة") errs.push(`${tag}: المسودة غير موسومة ${JSON.stringify(x)}`);
    if (!log.includes("draft:rh:طلب المدير للمراجعة الأولية")) errs.push(`${tag}: سبب المسودة لم يُسجَّل ${JSON.stringify(log)}`);
    /* 2) نافذة التأكيد الموحدة: حذف (زر خطر، التركيز على إلغاء) */
    const pr = p.evaluate(() => (window.__ok = uiConfirm("لا يمكن التراجع عن الحذف.", { title: "حذف هذا السجل نهائيًا؟", ok: "حذف", danger: true })).then(v => (window.__v = v)));
    await p.waitForSelector("dialog.ucf.danger[open]"); await p.waitForTimeout(250);
    const foc = await p.evaluate(() => document.activeElement?.value); if (foc !== "cancel") errs.push(`${tag}: التركيز ليس على إلغاء (${foc})`);
    await shot(p, `ucf-${w}-danger.png`);
    await p.keyboard.press("Escape"); await pr; if (await p.evaluate(() => window.__v) !== false) errs.push(`${tag}: Esc لم يُلغِ`);
    /* تأكيد عادي (تنبيه) فوق درج مفتوح */
    await p.evaluate(() => { openDrawer("تجربة", "<div class='panel'>محتوى الدرج</div>", ""); uiConfirm("تُحفظ القيم السابقة والسبب واسمك.", { title: "تسجيل قيد تسوية على كشف معتمد؟", ok: "تسجيل القيد", tone: "warn" }).then(v => (window.__v2 = v)); });
    await p.waitForSelector("dialog.ucf.warn[open]"); await p.waitForTimeout(250); await shot(p, `ucf-${w}-warn.png`);
    await p.click('dialog.ucf button[value="ok"]'); await p.waitForTimeout(200);
    if (await p.evaluate(() => window.__v2) !== true) errs.push(`${tag}: التأكيد لم يُعِد true`);
    if (await p.evaluate(() => document.getElementById("drawer").hidden)) errs.push(`${tag}: الدرج أُغلق خلف النافذة`);
    await ctx.close();
  };
  await run(1440, 900, "desktop"); await run(390, 844, "mobile");
  await b.close(); srv.close();
  if (errs.length) { console.error("FAIL\n- " + [...new Set(errs)].join("\n- ")); process.exit(1); }
  console.log("OK: فحص التصدير ونافذة التأكيد بلا أخطاء، الصور:\n" + shots.join("\n"));
})().catch(e => { console.error("FAIL", e); process.exit(1); });
