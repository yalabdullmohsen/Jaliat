// جسر إنجاز 3.0.1 في Chromium حقيقي: تحميل الإضافة غير المضغوطة من bridge/ وتشغيلها على «إنجاز» (الملفات المحلية تحت https://injazkwt.com
// عبر توجيه Playwright، وبيانات seed.js/fake.js بلا شبكة) وعلى صفحة وثيقة مقلَّدة (https://watheqa.awqaf.gov.kw). يتحقق من:
// 1) الإضافة تُحمَّل بلا أخطاء، الإصدار 3.0.0، والصلاحيات storage فقط + المضيفان، ولا declarativeNetRequest في الخلفية.
// 2) «إنجاز» يرى الجسر جاهزًا (3.0)؛ شاشة Copilot بلا iframe وتفتح https://m365.cloud.microsoft/chat/ في تبويب مستقل؛ واتساب بلا إطار.
// 3) كتاب إلى وثيقة: الإضافة تعبّئ النموذج ولا ترسله (لا طلب إرسال للخادم)؛ بعد ضغطة الموظف الحقيقية «إرسال» يتحقق ويبلّغ «sent».
// 4) 3.0.1: منبّه الجدولة، فتح وثيقة من الخلفية، وجولة مجدولة كاملة: سؤال صفحة «إنجاز» عن الجلسة ← wq_sync_now ← الالتقاط بعقد B15 ←
//    قراءة الوارد بلا مرفقات ← watheqa-ingest برقم الطلب ← طابور المرفقات (wq_att_claim) ← رفع المجتاز للفحص ← wq_att_report، ولا رمز في التخزين.
// التشغيل: node tools/e2e/bridge3.e2e.js
// الشبكة: كل مضيف يُحوَّل في المتصفح نفسه إلى خادم HTTPS محلي (host-resolver-rules). اعتراض Playwright وحده لا يكفي: اللسان الذي تنشئه
// الإضافة (chrome.tabs.create) وطلبات خلفيتها تبدأ قبل أن يرتبط بها، فكانت تخرج إلى الموقع الحقيقي وتفشل صفحة الكتاب بلا نموذج.
const path = require("node:path"), fs = require("node:fs"), os = require("node:os"), https = require("node:https"), { execFileSync } = require("node:child_process");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), EXT = path.join(ROOT, "bridge");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json", ".woff2": "font/woff2" };
const COMPOSE = `<!doctype html><html lang="ar" dir="rtl"><body><form id="composeForm" method="get" action="/Documents/View">
<input type="hidden" name="id" value="55"><input id="Subject" name="Subject"><textarea id="DocumentNote" name="DocumentNote"></textarea>
<div class="wq-recipient-picker"><input placeholder="ابحث عن الوظيفة الإشرافية" id="rp"><ul id="rl"></ul></div><div id="chips"></div>
<div class="jodit-wysiwyg" contenteditable="true"></div><textarea id="Message" name="Message" style="display:none"></textarea>
<button type="submit" name="act" value="draft">حفظ المسودّة</button><button type="submit" name="act" value="send">إرسال</button></form>
<script>
document.getElementById("rp").addEventListener("input", e => { const ul = document.getElementById("rl"); ul.innerHTML = "";
  if (/حولي/.test(e.target.value)) { const li = document.createElement("li"); li.className = "wq-recipient-item"; li.textContent = "مدير إدارة مساجد حولي"; li.onclick = () => {
    document.getElementById("chips").innerHTML = '<span class="wq-chip"><span class="wq-chip-name">مدير إدارة مساجد حولي</span><input type="hidden" name="ManagerReceivers" value="28105"></span>'; ul.innerHTML = ""; }; ul.appendChild(li); } });
document.querySelector(".jodit-wysiwyg").addEventListener("input", e => { document.getElementById("Message").value = e.target.innerHTML; });
document.getElementById("composeForm").addEventListener("submit", e => { window.top.document.title = "submitted:" + (e.submitter ? e.submitter.value : "?"); });
</script></body></html>`;
const INBOX = `<!doctype html><html><body><table><tbody><tr><td class="inbox-select"></td><td class="inbox-status-ic" title="جديد"></td><td class="inbox-subject"><span class="subject-line">بشأن دروس الجالية</span><button data-document-id="777"></button></td><td class="inbox-docno">2612-0777</td><td class="inbox-col-state">وارد</td><td class="inbox-sender">مدير إدارة مساجد حولي</td><td class="inbox-col-created">2026/12/10</td><td class="inbox-col-lastaction">2026/12/10 09:00</td><td class="inbox-col-actions"></td></tr></tbody></table></body></html>`;
const VIEW777 = `<!doctype html><html><body><div class="letter-sheet"><div class="letter-dates">10/12/2026</div><div class="letter-intro">مدير إدارة العلاقات الخارجية</div><div class="letter-body-static">لا مانع، والكشف المرفق</div><a href="/Attachments/Download?id=1" download="كشف.pdf">كشف.pdf</a></div></body></html>`;
const PDFB = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n");
const VIEW = `<!doctype html><html lang="ar" dir="rtl"><body><div class="letter-sheet">بشأن اختبار الجسر 3.0</div></body></html>`;
(async () => {
  const errs = [], ok = [], views = [];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bridge3-"));
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=localhost", "-keyout", path.join(dir, "k.pem"), "-out", path.join(dir, "c.pem")], { stdio: "ignore" });
  const HTML = "text/html; charset=utf-8", sbCalls = [], ups = []; let claims = 0;
  const watheqa = u => {
    if (u.pathname === "/Documents/Compose") return [200, HTML, COMPOSE];
    if (u.pathname === "/Inbox") return [200, HTML, INBOX];
    if (u.pathname === "/Secretaries") return [200, HTML, "<html><body></body></html>"];
    if (u.pathname === "/Attachments/Download") return [200, "application/octet-stream", PDFB, { "content-disposition": "attachment; filename=\"kashf.pdf\"" }];
    if (u.pathname === "/Documents/View" && u.searchParams.get("id") === "777") return [200, HTML, VIEW777];
    if (u.pathname === "/Documents/View") { views.push(u.search); return [200, HTML, VIEW]; }
    return [404, HTML, ""]; };
  const injaz = u => { const f = path.join(ROOT, decodeURIComponent(u.pathname).replace(/^\/+/, "") || "index.html");
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return [404, HTML, ""];
    const b = fs.readFileSync(f); return [200, TYPES[path.extname(f)] || "application/octet-stream", /index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b]; };
  const supabase = (u, rq, raw) => { const fn = (/\/rpc\/(\w+)$/.exec(u.pathname) || [])[1], J = o => [200, "application/json", JSON.stringify(o)];
    const body = (() => { try { return JSON.parse(String(raw) || "null"); } catch (_) { return null; } })();
    if (rq.method === "OPTIONS") return J({});
    if (fn) { sbCalls.push([fn, body, rq.headers.authorization]);
      if (fn === "wq_sync_now") return J({ id: 61, status: "pending" });
      if (fn === "wq_sync_claim_me") return J({ id: 61, status: "running", claim_device: body.p_device, claim_token: "11111111-2222-3333-4444-555555555555" });
      if (fn === "wq_att_claim") return J(++claims === 1 ? [{ doc_id: "777" }] : []);
      if (fn === "wq_att_report") return J(body.p_outcome);
      return J({}); }
    if (u.pathname === "/functions/v1/watheqa-ingest") { sbCalls.push(["ingest", body, rq.headers["x-nonce"]]); return J({ ok: true, n: 1 }); }
    if (u.pathname.startsWith("/storage/v1/object/wq-att/")) { ups.push([u.pathname.split("/wq-att/")[1], rq.headers["content-type"], raw.length]); return J({ Key: "wq-att/x" }); }
    return J({}); };
  const srv = https.createServer({ key: fs.readFileSync(path.join(dir, "k.pem")), cert: fs.readFileSync(path.join(dir, "c.pem")) }, (rq, rs) => { const parts = []; rq.on("data", c => parts.push(c)); rq.on("end", () => {
    const u = new URL(rq.url, "https://" + rq.headers.host), other = /\.css$/.test(u.pathname) || u.hostname === "fonts.googleapis.com" ? "text/css" : "text/javascript";
    const [st, type, body, extra] = u.hostname === "watheqa.awqaf.gov.kw" ? watheqa(u) : u.hostname === "injazkwt.com" ? injaz(u) : u.hostname === "nybuospfwbbtejvjivhd.supabase.co" ? supabase(u, rq, Buffer.concat(parts)) : [200, other, ""];
    rs.writeHead(st, { "content-type": type, "access-control-allow-origin": "*", "access-control-allow-headers": "*", ...extra }); rs.end(body); }); });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const ctx = await chromium.launchPersistentContext(path.join(dir, "profile"), { headless: true, channel: "chromium", locale: "ar", timezoneId: "Asia/Kuwait", viewport: { width: 1440, height: 900 }, ignoreHTTPSErrors: true,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, `--host-resolver-rules=MAP * 127.0.0.1:${srv.address().port}`, "--no-proxy-server", "--ignore-certificate-errors"] });
  try {
    // 1) الإضافة
    let sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker", { timeout: 15000 });
    // المنبّه يُنشأ بعد تشغيل الخلفية مباشرة وبلا انتظار: يُنتظر وجوده لا لحظة السؤال
    for (let i = 0; i < 40 && !(await sw.evaluate(() => chrome.alarms.get("wq-sched"))); i++) await new Promise(r => setTimeout(r, 100));
    const info = await sw.evaluate(async () => ({ alarm: (await chrome.alarms.get("wq-sched"))?.periodInMinutes, v: chrome.runtime.getManifest().version, perms: chrome.runtime.getManifest().permissions, hosts: chrome.runtime.getManifest().host_permissions, dnr: typeof chrome.declarativeNetRequest, up: typeof UPCHK }));
    if (info.v !== "3.2.0") errs.push("الإصدار " + info.v); else ok.push("الإضافة حُمّلت في Chromium: 3.2.0");
    if (JSON.stringify(info.perms) !== '["storage","alarms"]' || info.hosts.length !== 2) errs.push("الصلاحيات " + JSON.stringify(info)); else ok.push("الصلاحيات: storage + alarms + watheqa + مشروع Supabase واحد");
    if (info.alarm !== 1) errs.push("منبّه الجدولة " + info.alarm); else ok.push("منبّه الجدولة wq-sched كل دقيقة");
    if (info.dnr !== "undefined") errs.push("declarativeNetRequest متاح"); else ok.push("لا declarativeNetRequest في الخلفية (لا تعديل ترويسات)");
    if (info.up !== "object") errs.push("upload-check.js لم يُحمَّل في الخلفية"); else ok.push("فحص المرفقات (UPCHK) محمَّل في الخلفية");
    // 2) «إنجاز» بالجسر الحقيقي
    await ctx.addInitScript(() => { if (location.hostname !== "injazkwt.com") return; localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push("pageerror: " + e.message));
    await p.goto("https://injazkwt.com/index.html");
    await p.waitForFunction(() => document.documentElement.dataset.copilotBridge === "ready" && typeof go === "function", null, { timeout: 20000 });
    const v = await p.evaluate(() => document.documentElement.dataset.copilotBridgeV); if (v !== "3.2.0") errs.push("copilotBridgeV=" + v); else ok.push("«إنجاز» يرى الجسر جاهزًا (3.2.0)");
    await p.waitForTimeout(800); await p.evaluate(() => { document.getElementById("tg")?.remove(); go("copilot"); }); await p.waitForTimeout(600);
    const any = await p.evaluate(() => [...document.querySelectorAll("iframe")].some(f => /microsoft|whatsapp/.test(f.src || f.dataset.src || "")));
    if (any) errs.push("إطار Microsoft/واتساب بعد فتح Copilot"); else ok.push("فتح Copilot (المساعد الموحّد v290) بلا أي إطار Microsoft");
    // الشاشة الحالية (Copilot عبر Graph، add254) بلا إطار؛ ومسارات الإطار القديمة (brSend/brPost، add7/add11/add80) تفتح تبويبًا مستقلًا (add311)
    const cp = await p.evaluate(() => { const h = vCopilot(), t = vCopilotTab311(); return { ifr: /<iframe/.test(h) || /<iframe/.test(t), tab: /data-cptab311/.test(t) }; });
    if (cp.ifr || !cp.tab) errs.push("شاشة Copilot: " + JSON.stringify(cp)); else ok.push("شاشة Copilot وبديل add311 بلا iframe");
    const [tab] = await Promise.all([ctx.waitForEvent("page", { timeout: 8000 }).catch(() => null), p.evaluate(() => brSend("كم نشاط هذا الشهر؟"))]);
    if (!tab) errs.push("لم يُفتح تبويب Copilot"); else { await tab.waitForLoadState().catch(() => {}); const u = tab.url(); if (!u.startsWith("https://m365.cloud.microsoft/chat")) errs.push("تبويب Copilot: " + u); else ok.push("Copilot يُفتح في تبويب مستقل: " + u.split("?")[0]); await tab.close(); }
    await p.evaluate(() => go("whatsapp")); await p.waitForTimeout(600);
    const wa = await p.evaluate(() => ({ embed: !!document.querySelector("#wa-embed"), ifr: [...document.querySelectorAll("iframe")].some(f => /whatsapp/.test(f.src || "")) }));
    if (wa.embed || wa.ifr) errs.push("إطار واتساب"); else ok.push("شاشة واتساب بلا إطار");
    // 3) كتاب إلى وثيقة: تعبئة فقط
    const st = []; await p.exposeFunction("__st", m => st.push(m));
    await p.evaluate(() => window.addEventListener("message", e => { if (e.data?.type === "jaliyat-wq-status") window.__st(e.data); }));
    const [wq] = await Promise.all([ctx.waitForEvent("page", { timeout: 15000 }), p.evaluate(() => window.postMessage({ type: "jaliyat-wq-run", job: { id: "e2e-1", mode: "send", to: "مدير إدارة مساجد حولي", subj: "بشأن اختبار الجسر 3.0", note: "", html: "<p>نص الكتاب للاختبار الآلي</p><img src=x onerror=alert(1)>", visa: "لعمل اللازم", attach: [] } }, location.origin))]);
    await wq.waitForLoadState("domcontentloaded");
    await p.waitForFunction(() => true); for (let i = 0; i < 60 && !st.some(m => m.ready); i++) await p.waitForTimeout(250);
    const ready = st.find(m => m.ready);
    const form = await wq.evaluate(() => ({ subj: document.getElementById("Subject").value, msg: document.getElementById("Message").value, chip: document.querySelectorAll(".wq-chip").length, title: document.title, onerr: /onerror/.test(document.querySelector(".jodit-wysiwyg").innerHTML) }));
    if (!ready) errs.push("لم يبلّغ الجسر بالجاهزية: " + JSON.stringify(st)); else ok.push("الجسر عبّأ النموذج وأبلغ: " + ready.step);
    if (form.subj !== "بشأن اختبار الجسر 3.0" || !/نص الكتاب/.test(form.msg) || form.chip !== 1) errs.push("التعبئة ناقصة " + JSON.stringify(form)); else ok.push("الموضوع والمستلم والنص معبّأة");
    if (form.onerr) errs.push("سمة onerror لم تُنظَّف"); else ok.push("نص الكتاب نُظّف (لا onerror)");
    await p.waitForTimeout(3000);
    if (views.length || /^submitted/.test(form.title) || st.some(m => ["sent", "drafted"].includes(m.state))) errs.push("أُرسل الكتاب دون ضغطة الموظف! " + JSON.stringify({ views, title: form.title }));
    else ok.push("لا إرسال ولا حفظ آلي بعد 3 ثوانٍ (طلبات الإرسال للخادم: 0)");
    await wq.click("button[value=send]"); // ضغطة حقيقية (isTrusted) كما يضغط الموظف
    for (let i = 0; i < 60 && !st.some(m => ["sent", "failed"].includes(m.state)); i++) await p.waitForTimeout(250);
    const end = st.filter(m => ["sent", "failed", "drafted"].includes(m.state)).pop();
    if (end?.state !== "sent" || views.length !== 1) errs.push("بعد ضغطة الموظف: " + JSON.stringify({ end, views })); else ok.push(`بعد ضغطة الموظف «إرسال»: طلب إرسال واحد، والحالة sent (${end.ref})`);
    await wq.close().catch(() => {});

    // 4) 3.0.1: فتح وثيقة من الخلفية بنقرة رابط في «إنجاز» (لا window.open من الصفحة)
    await p.evaluate(() => { const a = document.createElement("a"); a.id = "e2e-wq"; a.href = "https://watheqa.awqaf.gov.kw/Documents/View?id=880001"; a.target = "_blank"; a.textContent = "وثيقة"; document.body.appendChild(a); });
    const [wqTab] = await Promise.all([ctx.waitForEvent("page", { timeout: 8000 }).catch(() => null), p.click("#e2e-wq")]);
    await wqTab?.waitForURL("https://watheqa.awqaf.gov.kw/Documents/View?id=880001", { timeout: 8000 }).catch(() => {});
    const hits = views.filter(v => v === "?id=880001").length, letter = await wqTab?.locator(".letter-sheet").innerText({ timeout: 5000 }).catch(() => ""), opener = await wqTab?.opener();
    if (!wqTab || hits !== 1 || !letter || opener || !p.url().startsWith("https://injazkwt.com/")) errs.push("فتح وثيقة من الخلفية: " + JSON.stringify({ n: hits, letter, opener: !!opener, url: wqTab?.url(), page: p.url() }));
    else ok.push("رابط وثيقة في «إنجاز» يفتحه الجسر في لسان جديد (chrome.tabs.create)، والصفحة باقية بلا window.open");
    if (wqTab) await wqTab.close();

    // جولة مجدولة كاملة: طلبات الخلفية تصل إلى خادم الاختبار المحلي نفسه، فلا تمرّ الجولة إلا مكتملة
    await p.evaluate(() => { sb.auth.getSession = async () => ({ data: { session: { access_token: "e2e.header.payload.signature-0001" } } });
      window.__DB.settings = (window.__DB.settings || []).filter(x => !["wq_sync_schedule", "watheqa_sync"].includes(x.key)).concat([
        { key: "wq_sync_schedule", value: { enabled: true, work_every_min: 15, off_every_min: 60, work_days: [0, 1, 2, 3, 4], work_from: "07:00", work_to: "14:30", tz: "Asia/Kuwait", att_batch: 5, att_max_per_hour: 60 } },
        { key: "watheqa_sync", value: { last: new Date(Date.now() - 5 * 36e5).toISOString() } }]); });
    const [syncPage] = await Promise.all([ctx.waitForEvent("page", { timeout: 15000 }).catch(() => null), sw.evaluate(() => schedTick("e2e"))]);
    if (!syncPage) errs.push("لم يفتح الجسر لسان الوارد");
    for (let i = 0; i < 120 && !sbCalls.some(c => c[0] === "wq_att_report"); i++) await p.waitForTimeout(250);
    const names = sbCalls.map(c => c[0]);
    if (!names.length) errs.push("الجولة المجدولة لم تصل إلى الخادم");
    else {
      const want = ["wq_sync_now", "wq_sync_claim_me", "ingest", "wq_att_claim", "wq_att_report"];
      if (want.some(n => !names.includes(n))) errs.push("الجولة المجدولة ناقصة: " + names.join(" ← ")); else ok.push("جولة مجدولة حقيقية: " + names.filter((n, i) => names.indexOf(n) === i).join(" ← "));
      const ing = sbCalls.find(c => c[0] === "ingest"), rep = sbCalls.find(c => c[0] === "wq_att_report");
      if (!ing || ing[1].request_id !== 61 || ing[1].docs.some(d => d.att || d.att_files) || !/^[0-9a-f]{48}$/.test(ing[2] || "")) errs.push("ingest: " + JSON.stringify(ing && { r: ing[1].request_id, n: ing[2] }));
      else ok.push("watheqa-ingest: رقم الطلب 61، الكتب بلا ملفات، وموقّع x-nonce");
      if (JSON.stringify(ups) !== JSON.stringify([["777/1.pdf", "application/pdf", PDFB.length]])) errs.push("الرفع: " + JSON.stringify(ups)); else ok.push("رُفع مرفق الطابور بعد الدمج فقط، ونوعه من محتواه (application/pdf)");
      if (!rep || rep[1].p_outcome !== "complete" || rep[1].p_files[0]?.path !== "777/1.pdf" || rep[1].p_files[0]?.size !== PDFB.length) errs.push("التقرير: " + JSON.stringify(rep && rep[1])); else ok.push("wq_att_report: complete بالمسار والحجم");
      const claim = sbCalls.find(c => c[0] === "wq_sync_claim_me"); if (!/^[a-z0-9]{16,40}$/.test(claim?.[1]?.p_device || "")) errs.push("معرّف الجهاز " + JSON.stringify(claim)); else ok.push("الالتقاط بعقد B15 بمعرّف الجهاز");
      const store = await sw.evaluate(async () => JSON.stringify(await chrome.storage.session.get(null)));
      if (/e2e\.header|Bearer/.test(store)) errs.push("رمز في storage.session"); else ok.push("لا رمز في تخزين الإضافة: " + store.slice(0, 80));
    }
  } catch (e) { errs.push("استثناء: " + (e && e.stack || e)); }
  finally { await ctx.close(); srv.close(); srv.closeAllConnections(); fs.rmSync(dir, { recursive: true, force: true }); }
  for (const o of ok) console.log("PASS " + o);
  for (const e of errs) console.log("FAIL " + e);
  console.log(errs.length ? `bridge3 e2e: FAIL (${errs.length})` : `bridge3 e2e: PASS (${ok.length})`);
  process.exit(errs.length ? 1 : 0);
})();
