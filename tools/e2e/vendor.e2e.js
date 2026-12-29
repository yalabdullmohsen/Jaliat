// v256: المكتبات المستضافة محليًا (vendor/) تعمل فعلًا في متصفح حقيقي: تصدير Excel (كشف المكافآت rhXls)، وتصدير PDF (rqPdf بـjspdf)،
// وقراءة Word (mammoth عبر attText)، وقراءة PDF (pdf.js وعامله عبر pdfText)، ورمز QR في التصريح (permitView)، وخريطة Leaflet (brand/cal-core.js). أي طلب إلى cdnjs يُفشل الاختبار.
// التشغيل: node tools/e2e/vendor.e2e.js [مجلد الصور]، وموقع المكتبات الخارجي محجوب
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/vendor-e2e";
const DOCX = path.join(OUT, "t.docx");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });
/* ملف وورد التجريبي يُصنع وقت التشغيل: لا ملفات وورد في المستودع العام */
require("node:child_process").execFileSync("python3", ["-c", `import sys, zipfile
p = lambda t: '<w:p><w:r><w:t>' + t + '</w:t></w:r></w:p>'
z = zipfile.ZipFile(sys.argv[1], 'w')
z.writestr('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
z.writestr('_rels/.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
z.writestr('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + p(sys.argv[2]) + p(sys.argv[3]) + '</w:body></w:document>')
z.close()`, DOCX, "طلب نشاط تجريبي إنجاز 256", "ENJAZ WORD 256"]);
const EXTRA = () => { const D = window.__DB;
  D.settings = (D.settings || []).filter(s => s.key !== "perms").concat([{ key: "perms", value: { fin_export: ["u1"], iban_view: ["u1"] } }]);
  D.reward_history = [["r1", "2900000000001", "أحمد عبد الله"], ["r2", "2900000000002", "خالد محمود"]].map(([id, cid, name]) => ({ id, month: "2026-11", cid, name, bank: "بيت التمويل الكويتي", count: 4, amount: 80, dept: "com_m", iban_last4: "1234", iban_ok: true, source: "system" }));
  D.khatib_bank = D.reward_history.map(r => ({ cid: r.cid, name: r.name, bank: r.bank, dept: "com_m", iban_last4: "1234", iban_ok: true }));
  D.sermon_corrections = [];
  D.rpcFns = Object.assign(D.rpcFns || {}, { finance_gaps: () => [], fin_export_log: () => null, my_perms: () => ["fin_export", "iban_view"] }); };

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/(supabase\.js") integrity="[^"]*"/, "$1") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], cdnjs = [], vend = new Set();
  const run = async (w, h, tag, full) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar", acceptDownloads: true });
    await ctx.route(/cdnjs\.cloudflare\.com/, rt => { cdnjs.push(rt.request().url()); rt.abort(); });
    await ctx.route(/jsdelivr/, rt => rt.abort());
    await ctx.route(/supabase\.co|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    await ctx.addInitScript(EXTRA);
    const p = await ctx.newPage(); const dls = [];
    p.on("download", d => dls.push(d));
    p.on("request", q => { if (q.url().includes("/vendor/")) vend.add(q.url().replace(base, "")); });
    p.on("pageerror", e => errs.push(`${tag}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|integrity|Failed to find a valid digest/.test(m.text())) errs.push(`${tag}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    await p.evaluate(() => document.getElementById("tg")?.remove());
    if (full) {
      /* 1) Excel: كشف المكافآت المعتمد (rhXls) بالمكتبة المحلية، ثم قراءة الملف المنزّل بالمكتبة نفسها */
      await p.evaluate(() => { SR.tab = "hist"; go("rewards"); }); await p.waitForTimeout(900);
      await p.evaluate(() => { RH.m = "2026-11"; render(); }); await p.waitForTimeout(300);
      const xe = await p.evaluate(() => rhXls().then(() => "ok", e => String(e))); if (xe !== "ok") errs.push(`${tag}: rhXls رمى ${xe}`); await p.waitForTimeout(1500);
      if (await p.locator("dialog.ucf[open]").count()) errs.push(`${tag}: نافذة منع غير متوقعة: ` + (await p.locator("dialog.ucf[open]").innerText()).slice(0, 200));
      /* المتصفح الآلي قد لا ينقل اسم الملف العربي (suggestedFilename = download)؛ التحقق بالمحتوى: ملف ZIP لمصنف Excel */
      let x = null; for (const d of dls) if (fs.readFileSync(await d.path()).slice(0, 2).toString() === "PK") x = d;
      if (!x) errs.push(`${tag}: لم يُنزَّل ملف Excel`); else {
        const b64 = fs.readFileSync(await x.path()).toString("base64");
        const got = await p.evaluate(s => { const wb = XLSX.read(s, { type: "base64" }); return { names: wb.SheetNames, csv: XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]) }; }, b64);
        if (!/خالد محمود/.test(got.csv) || !/أحمد عبد الله/.test(got.csv)) errs.push(`${tag}: محتوى Excel ناقص ${JSON.stringify(got).slice(0, 200)}`);
        console.log(`${tag} Excel: أوراق=${got.names.join("،")}`); }
      /* 1ب) إكسل المنسّق: كشف المكافآت والنسخة الاحتياطية، والألوان محفوظة في الملف نفسه */
      for (const [n, run] of [["كشف المكافآت", () => srXlsBase()], ["النسخة الاحتياطية", () => { __DB.rpcFns = { ...__DB.rpcFns, backup_get:() => ({ id:"b1", at:"2026-12-01T00:00:00Z", data:{ acts:[{ id:"a1", dept:"com_m", data:{ title:"درس تجريبي" } }], permits:[] } }) }; return bk342Xlsx("b1"); }]]) { const k = dls.length;
        const r = await p.evaluate(run).then(() => "ok", e => String(e)); await p.waitForTimeout(1200); const f = dls[k]; if (!f) { errs.push(`${tag}: ${n}: لم يُنزَّل (${r})`); continue; }
        const o = await p.evaluate(s => { const wb = XLSX.read(s, { type:"base64", cellStyles:true }), c = Object.values(wb.Sheets).flatMap(w => Object.values(w)).filter(x => x?.s?.fgColor?.rgb); return { n:wb.SheetNames.length, styled:c.length, on:!!XLSX.__styled }; }, fs.readFileSync(await f.path()).toString("base64"));
        if (!o.on || !o.styled) errs.push(`${tag}: ${n}: بلا تنسيق ${JSON.stringify(o)}`); console.log(`${tag} ${n}: ${JSON.stringify(o)}`); }
      /* 2) PDF بـjspdf المحلي من صورة، كما تفعل التصاريح والشهادات */
      await p.evaluate(async () => { await loadScript("vendor/jspdf@2.5.1/jspdf.umd.min.js"); const c = document.createElement("canvas"); c.width = 800; c.height = 600; const g = c.getContext("2d"); for (let i = 0; i < 400; i++) { g.fillStyle = `hsl(${i * 7},60%,50%)`; g.fillRect(i * 37 % 800, i * 53 % 600, 40, 30); }
        const d = new jspdf.jsPDF({ unit:"mm", format:"a4" }); d.addImage(c.toDataURL("image/jpeg", .92), "JPEG", 8, 8, 190, 140); d.save("Request-256.pdf"); });
      await p.waitForTimeout(800);
      const pd = dls.find(d => /\.pdf$/.test(d.suggestedFilename()));
      if (!pd) errs.push(`${tag}: لم يُنزَّل PDF`); else { const buf = fs.readFileSync(await pd.path()); if (buf.slice(0, 5).toString() !== "%PDF-" || buf.length < 5000) errs.push(`${tag}: PDF غير صالح ${buf.length}`);
        /* 3) قراءة PDF: الملف المصدَّر (صورة، فيُرسم بالعامل) وملف نصي من jspdf */
        const r = await p.evaluate(async s => { const bin = Uint8Array.from(atob(s), c => c.charCodeAt(0)); const a = await pdfText(new File([bin], "r.pdf", { type: "application/pdf" }));
          const d = new jspdf.jsPDF(); d.text("ENJAZ PDF 256", 10, 10); const t = await pdfText(new File([d.output("blob")], "t.pdf", { type: "application/pdf" }));
          return { pages: a.pages.length, txt: t.txt, worker: pdfjsLib.GlobalWorkerOptions.workerSrc }; }, buf.toString("base64"));
        if (r.pages < 1) errs.push(`${tag}: pdf.js لم يرسم صفحات الملف المصدَّر`);
        if (!/ENJAZ PDF 256/.test(r.txt)) errs.push(`${tag}: pdf.js لم يقرأ النص: ${r.txt}`);
        if (!r.worker.startsWith(base + "/vendor/")) errs.push(`${tag}: العامل ليس محليًا ${r.worker}`);
        console.log(`${tag} PDF: ${pd.suggestedFilename()} ${buf.length} بايت، صفحات مرسومة=${r.pages}، نص=${JSON.stringify(r.txt.trim())}`); }
      /* 4) Word: mammoth المحلي عبر attText */
      const wt = await p.evaluate(async s => { const bin = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return attText(new File([bin], "t.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })); }, fs.readFileSync(DOCX).toString("base64"));
      if (!/طلب نشاط تجريبي إنجاز 256/.test(wt) || !/ENJAZ WORD 256/.test(wt)) errs.push(`${tag}: Word لم يُقرأ: ${wt}`);
      console.log(`${tag} Word: ${JSON.stringify(wt.trim())}`);
    }
    /* 5) QR: تصريح برمز تحقق */
    await p.evaluate(() => { S.permits = [{ id: "p256", code: "a1b2c3d4", no: "JL-20261210-256", issued_at: "2026-12-10T08:00:00Z", until: "2027-06-30", revoked: false,
      data: { sheikh: "الشيخ التجريبي", mosque: "مسجد تجريبي", topic: "درس تجريبي", comm: "الجالية التجريبية", days: ["الجمعة"], time: "20:00", lang: "عربي" } }]; return permitView("p256"); });
    await p.waitForTimeout(900);
    const qr = await p.evaluate(() => { const s = document.querySelector(".pm-qrsvg path"); return { d: s?.getAttribute("d")?.length || 0, lib: typeof qrcode }; });
    if (qr.d < 500 || qr.lib !== "function") errs.push(`${tag}: رمز QR لم يُرسم ${JSON.stringify(qr)}`);
    await p.screenshot({ path: path.join(OUT, `qr-${w}.png`) });
    /* 6) Leaflet المحلي (brand/cal-core.js): المكتبة والأنماط وصورة العلامة من vendor/ */
    const lf = await p.evaluate(() => new Promise(res => { const t = setTimeout(() => res({ err: "timeout" }), 8000); KWMAP.loadLeaflet(() => { clearTimeout(t);
      const d = document.createElement("div"); d.style.cssText = "width:300px;height:200px;position:fixed;left:0;top:0;z-index:99999"; document.body.appendChild(d);
      const m = L.map(d, { zoomControl: true }).setView([29.37, 47.97], 10), mk = L.marker([29.37, 47.97]).addTo(m);
      setTimeout(() => { const img = mk.getElement(); const cs = getComputedStyle(document.querySelector(".leaflet-container"));
        res({ v: L.version, img: img?.naturalWidth || 0, src: img?.src || "", pos: getComputedStyle(d.querySelector(".leaflet-pane")).position, ovf: cs.overflow }); d.remove(); }, 800); }); }));
    if (lf.v !== "1.9.4" || lf.img < 10 || !/\/vendor\/leaflet@1\.9\.4\/images\/marker-icon/.test(lf.src) || lf.pos !== "absolute") errs.push(`${tag}: Leaflet ${JSON.stringify(lf)}`);
    console.log(`${tag} Leaflet: ${JSON.stringify(lf)}`);
    await p.evaluate(() => document.querySelector(".pm-qrsvg")?.scrollIntoView({ block: "center" })); await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(OUT, `qr-${w}-code.png`) });
    await ctx.close();
  };
  await run(1440, 900, "1440", true); await run(390, 844, "390", false);
  await b.close(); srv.close();
  if (cdnjs.length) errs.push("طلبات إلى cdnjs: " + cdnjs.join(", "));
  console.log("ملفات vendor المحمّلة:", [...vend].sort().join(" "));
  if (errs.length) { console.error("FAIL\n" + errs.join("\n")); process.exit(1); }
  console.log("PASS vendor.e2e: Excel وPDF تصديرًا وقراءة، وWord، وQR، وLeaflet من vendor/ دون cdnjs");
})().catch(e => { console.error(e); process.exit(1); });
