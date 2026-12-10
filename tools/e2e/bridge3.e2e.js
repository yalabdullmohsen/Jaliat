// جسر إنجاز 3.0.0 في Chromium حقيقي: تحميل الإضافة غير المضغوطة من bridge/ وتشغيلها على «إنجاز» (الملفات المحلية تحت https://injazkwt.com
// عبر توجيه Playwright، وبيانات seed.js/fake.js بلا شبكة) وعلى صفحة وثيقة مقلَّدة (https://watheqa.awqaf.gov.kw). يتحقق من:
// 1) الإضافة تُحمَّل بلا أخطاء، الإصدار 3.0.0، والصلاحيات storage فقط + المضيفان، ولا declarativeNetRequest في الخلفية.
// 2) «إنجاز» يرى الجسر جاهزًا (3.0)؛ شاشة Copilot بلا iframe وتفتح https://m365.cloud.microsoft/chat/ في تبويب مستقل؛ واتساب بلا إطار.
// 3) كتاب إلى وثيقة: الإضافة تعبّئ النموذج ولا ترسله (لا طلب إرسال للخادم)؛ بعد ضغطة الموظف الحقيقية «إرسال» يتحقق ويبلّغ «sent».
// التشغيل: node tools/e2e/bridge3.e2e.js
const path = require("node:path"), fs = require("node:fs"), os = require("node:os");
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
const VIEW = `<!doctype html><html lang="ar" dir="rtl"><body><div class="letter-sheet">بشأن اختبار الجسر 3.0</div></body></html>`;
(async () => {
  const errs = [], ok = [], views = [], opened = [];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bridge3-"));
  const ctx = await chromium.launchPersistentContext(dir, { headless: true, channel: "chromium", locale: "ar", timezoneId: "Asia/Kuwait", viewport: { width: 1440, height: 900 },
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  try {
    await ctx.route(u => u.hostname === "watheqa.awqaf.gov.kw", rt => { const u = new URL(rt.request().url());
      if (u.pathname === "/Documents/Compose") return rt.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: COMPOSE });
      if (u.pathname === "/Documents/View") { views.push(u.search); return rt.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: VIEW }); }
      return rt.fulfill({ status: 404, body: "" }); });
    await ctx.route(u => u.hostname === "injazkwt.com", rt => { const u = new URL(rt.request().url()); const f = path.join(ROOT, decodeURIComponent(u.pathname).replace(/^\/+/, "") || "index.html");
      if (!f.startsWith(ROOT) || !fs.existsSync(f)) return rt.fulfill({ status: 404, body: "" });
      const b = fs.readFileSync(f); return rt.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || "application/octet-stream", body: /index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b }); });
    await ctx.route(u => !["injazkwt.com", "watheqa.awqaf.gov.kw"].includes(u.hostname) && /^https?:$/.test(u.protocol), rt => {
      const u = rt.request().url(); if (/m365\.cloud\.microsoft|whatsapp/.test(u)) opened.push(u.split("?")[0]);
      return rt.fulfill({ status: 200, contentType: /\.css(\?|$)|fonts\.googleapis/.test(u) ? "text/css" : "text/javascript", body: "" }); });
    // 1) الإضافة
    let sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker", { timeout: 15000 });
    const info = await sw.evaluate(() => ({ v: chrome.runtime.getManifest().version, perms: chrome.runtime.getManifest().permissions, hosts: chrome.runtime.getManifest().host_permissions, dnr: typeof chrome.declarativeNetRequest, up: typeof UPCHK }));
    if (info.v !== "3.0.0") errs.push("الإصدار " + info.v); else ok.push("الإضافة حُمّلت في Chromium: 3.0.0");
    if (JSON.stringify(info.perms) !== '["storage"]' || info.hosts.length !== 2) errs.push("الصلاحيات " + JSON.stringify(info)); else ok.push("الصلاحيات: storage + watheqa + مشروع Supabase واحد");
    if (info.dnr !== "undefined") errs.push("declarativeNetRequest متاح"); else ok.push("لا declarativeNetRequest في الخلفية (لا تعديل ترويسات)");
    if (info.up !== "object") errs.push("upload-check.js لم يُحمَّل في الخلفية"); else ok.push("فحص المرفقات (UPCHK) محمَّل في الخلفية");
    // 2) «إنجاز» بالجسر الحقيقي
    await ctx.addInitScript(() => { if (location.hostname !== "injazkwt.com") return; localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push("pageerror: " + e.message));
    await p.goto("https://injazkwt.com/index.html");
    await p.waitForFunction(() => document.documentElement.dataset.copilotBridge === "ready" && typeof go === "function", null, { timeout: 20000 });
    const v = await p.evaluate(() => document.documentElement.dataset.copilotBridgeV); if (v !== "3.0") errs.push("copilotBridgeV=" + v); else ok.push("«إنجاز» يرى الجسر جاهزًا (3.0)");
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
  } catch (e) { errs.push("استثناء: " + (e && e.stack || e)); }
  finally { await ctx.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  for (const o of ok) console.log("PASS " + o);
  for (const e of errs) console.log("FAIL " + e);
  console.log(errs.length ? `bridge3 e2e: FAIL (${errs.length})` : `bridge3 e2e: PASS (${ok.length})`);
  process.exit(errs.length ? 1 : 0);
})();
