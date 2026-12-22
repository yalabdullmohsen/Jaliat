// قياس الجسر في Chromium حقيقي أمام وثيقة مقلَّدة ببطء ثابت: زمن المزامنة وطلبات وثيقة ومرفقات الردود الفرعية، لأي إصدارين.
// التشغيل: node tools/perf/bridge-bench.js <مجلد إصدار> [مجلد آخر…]  (لإصدار سابق: git archive <commit> bridge | tar -x -C <مجلد>)
const path = require("node:path"), fs = require("node:fs"), os = require("node:os"), https = require("node:https"), { execFileSync } = require("node:child_process");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const N = 24, LAT = +process.env.LAT || 150, PDF = Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(60000, 32)]), H = "text/html; charset=utf-8";
const no = i => "2612-" + String(1000 + i), row = i => `<tr><td class="inbox-select"></td><td class="inbox-status-ic" title="جديد"></td><td class="inbox-subject"><span class="subject-line">دروس الجالية ${i}</span><button data-document-id="${700 + i}"></button></td><td class="inbox-docno">${no(i)}</td><td class="inbox-col-state">وارد</td><td class="inbox-sender">جهة</td></tr>`;
// كل ثالث كتاب له رد فرعي ‎-02: يُفتح فقط بـ ?id=<كتابنا>&archive=<الرد>
const sub = i => i % 3 === 0 ? 900 + i : 0;
const sheet = (n, body, extra = "") => `<html><body><div class="letter-sheet"><div class="letter-dates">20/12/2026 ${n}</div><div class="letter-body-static">${body}</div></div>${extra}</body></html>`;
async function bench(ext) {
  const ver = JSON.parse(fs.readFileSync(path.join(ext, "manifest.json"))).version, req = {}, hit = k => { req[k] = (req[k] || 0) + 1; };
  // خادم محلي بدل توجيه Playwright: تبويب تفتحه الإضافة يطلب صفحته قبل أن يعترضها التوجيه
  const k = fs.mkdtempSync(path.join(os.tmpdir(), "bbk-")); execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", k + "/k", "-out", k + "/c", "-days", "1", "-subj", "/CN=bench"], { stdio: "ignore" });
  const srv = https.createServer({ key: fs.readFileSync(k + "/k"), cert: fs.readFileSync(k + "/c") }, async (rq, rs) => {
    const ok = (body, h = {}) => { rs.writeHead(200, { "Content-Type": H, ...h }); rs.end(body); };
    if (/injazkwt/.test(rq.headers.host)) return ok("<html><body></body></html>");
    const u = new URL(rq.url, "https://x"), q = u.searchParams; hit(u.pathname.split("/").pop()); await new Promise(r => setTimeout(r, LAT));
    if (u.pathname === "/Secretaries") return ok('<a href="/Inbox?viewAs=5">أ</a><a href="/Inbox?viewAs=6">ب</a>');
    if (u.pathname === "/Inbox") return ok(`<html><body><table><tbody>${q.get("viewAs") ? "" : Array.from({ length: N }, (_, i) => row(i)).join("")}</tbody></table></body></html>`);
    if (u.pathname === "/Attachments/Download") return ok(PDF, { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="a.pdf"' });
    const id = +q.get("id"), ar = +q.get("archive"), i = id - 700;
    if (i < 0 || i >= N) return ok("<html><body>لا يوجد</body></html>"); // الرد الفرعي برقمه وحده لا يُفتح
    if (ar) return ok(sheet(no(i) + "-02", "تمت الموافقة", `<a href="/Attachments/Download?id=${ar}" download="a.pdf">a.pdf</a>`));
    ok(sheet(no(i), "كتاب", `<a href="/Attachments/Download?id=${id}" download="a.pdf">a.pdf</a>` + (sub(i) ? `<a class="doc-switch-row" href="/Documents/View?id=${id}&archive=${sub(i)}">كتاب فرعي ${no(i)}-02</a>` : ""))); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const at = "127.0.0.1:" + srv.address().port;
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), "bb-")), { headless: true, channel: "chromium", args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, `--host-resolver-rules=MAP watheqa.awqaf.gov.kw:443 ${at}, MAP injazkwt.com:443 ${at}`, "--ignore-certificate-errors", "--no-proxy-server"] });
  try {
    const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker", { timeout: 15000 });
    await sw.evaluate(({ N, LAT }) => { const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s }), subs = Array.from({ length: N }, (_, i) => i).filter(i => i % 3 === 0);
      const Q = [...subs.map(i => String(900 + i)), ...Array.from({ length: N }, (_, i) => String(700 + i))]; self.R = { complete: 0, no_access: 0, other: 0 };
      self.fetch = async (u, o) => { u = String(u); await new Promise(r => setTimeout(r, LAT / 2)); const b = o && typeof o.body === "string" ? JSON.parse(o.body) : {};
        if (/watheqa-ingest/.test(u)) return J({ ok: true, n: b.docs.length }); if (/wq_att_claim/.test(u)) return J(Q.splice(0, b.p_limit).map(doc_id => ({ doc_id })));
        if (/wq_att_report/.test(u)) { self.R[b.p_outcome in self.R ? b.p_outcome : "other"]++; return J(b.p_outcome); }
        if (/watheqa_docs/.test(u)) { const ids = /in\.\(([^)]*)\)/.exec(u)[1].split(","); return J(ids.filter(x => +x >= 900).map(x => ({ id: x, no: "2612-" + (1000 + +x - 900) + "-02", parent: String(+x - 200) }))); }
        if (/storage/.test(u)) return J({}); return J(null, 404); }; }, { N, LAT });
    const p = await ctx.newPage(); await p.goto("https://injazkwt.com/index.html"); await p.waitForFunction(() => document.documentElement.dataset.copilotBridge === "ready");
    const t = Date.now(), res = await p.evaluate(() => new Promise(ok => { window.addEventListener("message", e => { if (e.data?.type === "jaliyat-wq-sync-status" && e.data.state !== "working") ok(e.data); });
      window.postMessage({ type: "jaliyat-wq-sync", job: { id: "1", url: "https://nybuospfwbbtejvjivhd.supabase.co/functions/v1/watheqa-ingest", token: "T", anon: "A", since: "", max: 300 } }, location.origin); }));
    const R = await sw.evaluate(() => self.R); return { ver, ms: Date.now() - t, state: res.state, docs: res.read, att: R, req, total: Object.values(req).reduce((a, b) => a + b, 0) };
  } finally { await ctx.close(); srv.closeAllConnections(); srv.close(); }
}
(async () => { for (const d of process.argv.slice(2)) console.log(JSON.stringify(await bench(path.resolve(d)))); })().catch(e => { console.error(e); process.exit(1); });
