// v246: «إعدادات المهل» في متصفح حقيقي ببيانات اصطناعية (seed.js + fake.js مع تقليد sla_list وsla_log_list وsla_set وtrk_list وepoch_set)
// صور بعرض 1440 و390 للمدير والمحرر، ويتحقق: لا أخطاء JS، التعديل للمدير فقط بسبب، السجل يُلحق، الصياغة استرشادية، شريط المعاملة يقرأ المدة من القاعدة.
// التشغيل: node tools/e2e/sla.e2e.js [مجلد الصور، الافتراضي /tmp/sla-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/sla-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });
const FAKE = fs.readFileSync(path.join(__dirname, "fake.js"), "utf8");

function extra(){
  const D = window.__DB, ts = () => new Date().toISOString();
  const me = () => D.profiles.find(p => p.id === localStorage.getItem("uid"));
  const rowOf = d => ({ dept: "com_m", key: d.key, sort: d.sort, proc: d.proc, label: d.label, start_point: d.start, start_opts: d.opts, days: d.days, day_kind: d.cal, warn_days: d.warn, esc_days: d.esc,
    esc_to: d.escTo, owner_role: d.owner, prio: d.prio, kind: d.kind, approval: d.approval, effective_from: d.eff, exceptions: "", holidays: [], source: "القيمة الفعلية في الكود قبل الترحيل", note: "" });
  D.sla = null; D.slaLog = [{ id: 1, dept: "com_m", key: "act.exec", before: { start_point: "end" }, after: { start_point: "start", label: "تأكيد تنفيذ النشاط" }, changed: ["start_point"], reason: "اعتماد بدء النشاط نقطة احتساب بقرار المالك", by_uid: "u1", by_name: "يوسف", at: ts() }];
  const rows = () => (D.sla = D.sla || Object.values(SLA_DEF).map(rowOf));
  D.rpcFns = {
    sla_list: () => rows(), sla_log_list: () => D.slaLog.slice().reverse(), trk_list: () => [],
    sla_set: a => { if (me().role !== "admin") return { message: "تعديل المهل للمدير فقط" }; if (String(a.p_reason || "").trim().length < 5) return { message: "اكتب سبب التعديل" };
      const r = rows().find(x => x.key === a.p_key), before = {}, after = { label: r.label }; for (const [k, v] of Object.entries(a.p_patch)) { before[k] = r[k]; after[k] = v; r[k] = v; }
      D.slaLog.push({ id: D.slaLog.length + 1, dept: "com_m", key: a.p_key, before, after, changed: Object.keys(a.p_patch), reason: a.p_reason, by_uid: me().id, by_name: me().name, at: ts() }); return after; },
    epoch_set: () => ({ message: "لا" }) };
}

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), fail = [];
  const open = async (w, h, mobile, uid) => {
    const ctx = await b.newContext({ bypassCSP:true, viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, locale: "ar-KW", serviceWorkers: "block" });
    await ctx.addInitScript(u => { localStorage.setItem("uid", u); }, uid);
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript(extra);
    await ctx.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href) || /vendor\/supabase-js/.test(u.href), rt => /supabase-js|supabase\.js/.test(rt.request().url())
      ? rt.fulfill({ status: 200, contentType: "text/javascript", body: FAKE }) : rt.fulfill({ status: 200, contentType: "text/plain", body: "" }));
    const p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.goto(`${base}/index.html`, { waitUntil: "commit" });
    await p.waitForFunction(() => typeof S !== "undefined" && S.got && S.got.size >= 7, null, { timeout: 30000 }).catch(() => errs.push("لم تكتمل البيانات")); await p.waitForTimeout(1500);
    await p.evaluate(() => { try { tourEnd(); } catch (e) {} document.querySelectorAll("#tg,.tour,.wn-pop,.whatsnew,#tr-card,#tr-ov").forEach(x => x.remove()); go("sla"); }); await p.waitForTimeout(1200);
    return { ctx, p, errs };
  };
  for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) {
    /* المدير */
    let { ctx, p, errs } = await open(w, h, mob, "u1");
    const txt = await p.locator("#view").innerText();
    if (!/تشغيلية استرشادية/.test(txt) || !/تجاوز المدة الاسترشادية/.test(txt)) fail.push(`${w}: الشاشة بلا الصياغة الاسترشادية`);
    if (/مخالفة/.test(txt)) fail.push(`${w}: كلمة «مخالفة» ظاهرة`);
    if ((await p.locator(".sla-r").count()) !== 23) fail.push(`${w}: عدد القواعد ${await p.locator(".sla-r").count()}`);
    if (!(await p.locator("[data-slaed]").count())) fail.push(`${w}: لا زر تعديل للمدير`);
    if ((await p.locator(".sla-epi").count()) !== 7) fail.push(`${w}: حدود التتبع ليست 7`);
    await p.screenshot({ path: path.join(OUT, `sla-admin-${w}.png`), fullPage: true });
    await p.click('[data-slaed="act.exec"]'); await p.waitForTimeout(400);
    if (!/التوصية: بدء النشاط/.test(await p.locator("#drawer").innerText())) fail.push(`${w}: لا توصية نقطة البدء بالدليل`);
    await p.screenshot({ path: path.join(OUT, `sla-edit-${w}.png`) });
    await p.click("[data-slasave]"); await p.waitForTimeout(300);
    if (await p.locator("#drawer").isHidden()) fail.push(`${w}: حُفظ بلا سبب`);
    await p.fill("#sf-days", "10"); await p.fill("#sf-why", "تجربة تعديل المدة من المدير"); await p.click("[data-slasave]"); await p.waitForTimeout(900);
    const after = await p.evaluate(() => ({ d: slaGet("act.exec").days, log: (SLA.log || []).length }));
    if (after.d !== 10 || after.log !== 2) fail.push(`${w}: التعديل أو السجل لم يُطبق: ${JSON.stringify(after)}`);
    await p.screenshot({ path: path.join(OUT, `sla-after-${w}.png`), fullPage: true });
    /* شريط المعاملة يقرأ المدة من القاعدة الجديدة */
    const due = await p.evaluate(() => { const a = (S.E || []).find(e => e.start); if (!a) return "skip"; const st = procState("activity", { act: a }); const x = st && st.steps.find(s => s.id === "exec"); return x ? [x.due, slaAdd("act.exec", a.start)] : "none"; });
    if (Array.isArray(due) && due[0] !== due[1]) fail.push(`${w}: مهلة التنفيذ في المحرك لا تطابق القاعدة ${due}`);
    if (errs.length) fail.push(`${w} مدير: ${errs.join(" | ")}`); await ctx.close();
    /* المحرر: عرض بلا تعديل، والخادم يرفض */
    ({ ctx, p, errs } = await open(w, h, mob, "u5"));
    if (await p.locator("[data-slaed]").count()) fail.push(`${w}: زر تعديل ظاهر للمحرر`);
    if (!/التعديل للمدير فقط/.test(await p.locator("#view").innerText())) fail.push(`${w}: لا تنبيه «التعديل للمدير فقط»`);
    const rej = await p.evaluate(async () => (await sb.rpc("sla_set", { p_key: "act.exec", p_patch: { days: 1 }, p_reason: "محرر يحاول" })).error?.message || "");
    if (!/للمدير فقط/.test(rej)) fail.push(`${w}: لم يُرفض تعديل المحرر`);
    await p.screenshot({ path: path.join(OUT, `sla-editor-${w}.png`), fullPage: true });
    if (errs.length) fail.push(`${w} محرر: ${errs.join(" | ")}`); await ctx.close();
  }
  await b.close(); srv.close();
  if (fail.length) { console.error("FAIL\n" + fail.join("\n")); process.exit(1); }
  console.log("OK: " + OUT);
})();
