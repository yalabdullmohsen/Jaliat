// v264 e2e: فحص المرفقات قبل الرفع في النظام (خانة الاختيار، صندوق المرفقات، مصب المخزن) والبوابة، في متصفح حقيقي بملفات مولّدة. التشغيل: node tools/e2e/upload-check.e2e.js
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const fs = require("fs"), path = require("path"), http = require("http");
const ROOT = process.env.ROOT || path.join(__dirname, "../.."), OUT = process.env.OUT || "/tmp/upload-check-shots"; fs.mkdirSync(OUT, { recursive: true });
const X = require(path.join(ROOT, "vendor/xlsx@0.18.5/xlsx.full.min.js"));
const T = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
const seed = fs.readFileSync(ROOT + "/tools/e2e/seed.js", "utf8"), fake = fs.readFileSync(ROOT + "/tools/e2e/fake.js", "utf8");
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document", XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([["الاسم"], ["اختبار"]]), "ورقة");
const xlsx = Buffer.from(X.write(wb, { type: "buffer", bookType: "xlsx", compression: true })), xlsm = Buffer.from(X.write(wb, { type: "buffer", bookType: "xlsm", compression: true }));
const PDF = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n"), PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const FILES = [
  { name: "كشف.xlsx", mimeType: XLSX, buffer: xlsx }, { name: "ok.pdf", mimeType: "application/pdf", buffer: PDF },
  { name: "ماكرو.xlsm", mimeType: "application/vnd.ms-excel.sheet.macroEnabled.12", buffer: xlsm }, { name: "مقنّع.xlsx", mimeType: XLSX, buffer: xlsm },
  { name: "صفحة.docx", mimeType: DOCX, buffer: Buffer.from("<html><body>x</body></html>") }, { name: "مزيف.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") },
];
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": T[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`; const b = await chromium.launch(); const res = {}, fail = [];
  /* ---------- النظام ---------- */
  { const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: "block", locale: "ar" }); const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
    await ctx.route(/supabase-js/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: seed + `\nlocalStorage.setItem("uid","u5");window.__UP=[];\n` + fake + `\n;(function(){const c=window.supabase.createClient();const f=c.storage.from;window.__rawFrom=f;})();` }));
    await ctx.route(/fonts\.g|gstatic|cdnjs/, rt => rt.fulfill({ status: 200, body: "" }));
    await p.goto(base + "/index.html"); await p.waitForTimeout(3000);
    await p.evaluate(() => { const b = [...document.querySelectorAll("button")].find(x => x.textContent.trim() === "إنهاء"); if (b) b.click(); try { tourEnd(); } catch (e) {} }); await p.waitForTimeout(300);
    const r = { lib: await p.evaluate(() => typeof UPCHK) };
    /* (1)+(2) خانة الاختيار في صندوق المرفقات: ستة ملفات، يمر اثنان فقط */
    await p.evaluate(() => { window.__toasts = []; const _t = toast; toast = function(m){ window.__toasts.push(String(m)); return _t.apply(this, arguments); }; intakeOpen(); }); await p.waitForTimeout(600);
    await p.setInputFiles("#iz-in", FILES); await p.waitForTimeout(1500);
    r.intake = await p.evaluate(() => ({ kept: INTAKE.files.map(f => f.name), toasts: window.__toasts.slice(), goEnabled: !document.getElementById("iz-go")?.disabled }));
    await p.screenshot({ path: `${OUT}/app-intake.png` });
    /* (2) السحب واللصق (intakeAdd مباشرة): ملف ماكرو لا يدخل */
    r.drop = await p.evaluate(async () => { const n = INTAKE.files.length; window.__toasts.length = 0; intakeAdd([new File(["PK\u0003\u0004junk"], "x.docm")]); await new Promise(r => setTimeout(r, 600)); return { added: INTAKE.files.length - n, toast: window.__toasts[0] || "" }; });
    /* (3) المصب: رفع مباشر إلى المخزن */
    r.sink = await p.evaluate(async png => { const bin = Uint8Array.from(atob(png), c => c.charCodeAt(0)); const up = (path, body, ct) => sb.storage.from("requests").upload(path, body, ct ? { contentType: ct } : undefined);
      const a = await up("r/1.pdf", new Blob(["nope"], { type: "application/pdf" }), "application/pdf"), c = await up("r/2.jpg", new Blob([bin], { type: "image/jpeg" }), "image/jpeg"), d = await up("r/3.png", new Blob([bin], { type: "image/png" }), "image/png"), e = await up("r/4.txt", new Blob(["x"], { type: "text/plain" }), "text/plain");
      return { fakePdf: a.error && a.error.code, pngAsJpg: c.error && c.error.code, png: d.error ? d.error.code : "ok", txt: e.error && e.error.code }; }, PNG.toString("base64"));
    r.errs = errs; res.app = r;
    if (r.lib !== "object") fail.push("النظام: الفاحص لم يُحمَّل");
    if (JSON.stringify(r.intake.kept) !== JSON.stringify(["كشف.xlsx", "ok.pdf"])) fail.push("النظام: المقبول في صندوق المرفقات " + JSON.stringify(r.intake.kept));
    if (!r.intake.toasts.some(t => /الماكرو|ماكرو/.test(t) && /مرفوض/.test(t))) fail.push("النظام: لا رسالة رفض عربية: " + JSON.stringify(r.intake.toasts));
    if (r.drop.added !== 0 || !/ماكرو/.test(r.drop.toast)) fail.push("النظام: ملف ماكرو دخل بالسحب " + JSON.stringify(r.drop));
    if (r.sink.fakePdf !== "UPCHK" || r.sink.pngAsJpg !== "UPCHK" || r.sink.png !== "ok" || r.sink.txt !== "UPCHK") fail.push("النظام: مصب المخزن " + JSON.stringify(r.sink));
    if (errs.length) fail.push("النظام: أخطاء JS " + errs[0]);
    await ctx.close(); }
  /* ---------- البوابة ---------- */
  { const ME = { ok: true, comm: "الهندية", dept: "com_m", me: { name: "منسق تجريبي", civil: "", phone: "", role: "منسق" }, mosques: [{ id: "m1", name: "النور", gov: "حولي" }], acts: [], team: [], permits: [], sermons: [], requests: [], news: [] };
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", locale: "ar-KW" }); const ups = [];
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, async rt => { const u = rt.request().url(), fn = (/\/rpc\/([\w]+)/.exec(u) || [])[1];
      if (/functions\/v1\/portal-upload/.test(u)) { ups.push(JSON.parse(rt.request().postData() || "{}").type); return rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, path: "portal/x/1", url: base + "/__put" }) }); }
      const body = fn === "portal_me" ? ME : fn && /comms|sermons|requests|permits|reclinks|awards|recreqs|sreports|journey|_inbox|signups|accounts|news|acts|team/.test(fn) ? [] : fn ? { ok: true } : {};
      await rt.fulfill({ status: 200, contentType: fn ? "application/json" : "text/javascript", body: fn ? JSON.stringify(body) : "" }); });
    await ctx.route(/__put/, rt => rt.fulfill({ status: 200, body: "" }));
    const p = await ctx.newPage(), errs = [], says = []; p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => { says.push(d.message()); d.dismiss().catch(() => {}); });
    await p.goto(`${base}/portal.html#s=11111111-1111-1111-1111-111111111111`); await p.waitForTimeout(2200);
    const r = { lib: await p.evaluate(() => typeof UPCHK) };
    r.run = await p.evaluate(async ([png, DOCX]) => { const bin = Uint8Array.from(atob(png), c => c.charCodeAt(0));
      await addFiles([new File(["not a pdf"], "a.pdf", { type: "application/pdf" }), new File([bin], "a.jpg", { type: "image/jpeg" }), new File(["PK\u0003\u0004"], "a.docm", { type: "application/pdf" }), new File(["%PDF-1.4\n"], "ok.pdf", { type: "application/pdf" })]);
      return { files: FILES.length }; }, [PNG.toString("base64"), DOCX]).catch(e => ({ err: String(e.message) }));
    r.says = says; r.ups = ups; r.errs = errs; res.portal = r; await p.screenshot({ path: `${OUT}/portal.png` });
    if (r.lib !== "object") fail.push("البوابة: الفاحص لم يُحمَّل");
    if (r.run.err) fail.push("البوابة: " + r.run.err);
    if (ups.length !== 1 || ups[0] !== "application/pdf") fail.push("البوابة: طلبات الرفع " + JSON.stringify(ups) + " والمتوقع ملف PDF السليم فقط");
    if (says.filter(s => /لا يطابق امتداده|ماكرو/.test(s)).length !== 3) fail.push("البوابة: رسائل الرفض " + JSON.stringify(says));
    if (errs.length) fail.push("البوابة: أخطاء JS " + errs[0]);
    await ctx.close(); }
  console.log(JSON.stringify(res, null, 1)); await b.close(); srv.close();
  if (fail.length) { console.error("فشل:\n- " + fail.join("\n- ")); process.exit(1); }
  console.log("OK");
})();
