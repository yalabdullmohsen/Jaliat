// Allow Microsoft 365 Copilot to be shown inside the Jaliyat system tab only (frame headers removed for that tab's sub-frames).
// v2.0: extra Microsoft hosts can be supplied by the system (only Microsoft domains are accepted).
const HOSTS = ["cloud.microsoft", "microsoft.com", "microsoftonline.com", "office.com", "office.net", "sharepoint.com", "live.com", "microsoft365.com", "office365.com", "msauth.net", "msftauth.net", "bing.com", "whatsapp.com"];
// v2.2: WhatsApp Web is shown inside «إنجاز» too (only when framed by the system).
const OK = /^([a-z0-9-]+\.)*(cloud\.microsoft|microsoft\.com|microsoftonline\.com|office\.com|office\.net|sharepoint\.com|live\.com|microsoft365\.com|office365\.com|msauth\.net|msftauth\.net|bing\.com|msecnd\.net|azureedge\.net)$/;
async function allowTab(tabId, extra) {
  const id = 1000 + (tabId % 2000000);
  const domains = [...new Set([...HOSTS, ...(extra || []).map(h => String(h).toLowerCase().trim()).filter(h => OK.test(h))])];
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [id],
    addRules: [{
      id, priority: 1,
      action: { type: "modifyHeaders", responseHeaders: [
        { header: "x-frame-options", operation: "remove" },
        { header: "content-security-policy", operation: "remove" },
        { header: "content-security-policy-report-only", operation: "remove" }
      ] },
      condition: { tabIds: [tabId], resourceTypes: ["sub_frame"], requestDomains: domains }
    }]
  });
}
// v2.1: also allow framing for any window (tab or installed app) whose page is the Jaliyat system itself.
async function allowSystem() {
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [1, 2], addRules: [{ id: 1, priority: 1,
    action: { type: "modifyHeaders", responseHeaders: [{ header: "x-frame-options", operation: "remove" }, { header: "content-security-policy", operation: "remove" }, { header: "content-security-policy-report-only", operation: "remove" }] },
    condition: { initiatorDomains: ["injazkwt.com", "yalabdullmohsen.github.io"], resourceTypes: ["sub_frame"], requestDomains: HOSTS } },
    // v2.3: WhatsApp Web refuses to load when it sees it is requested as a frame — present the frame request as a normal page.
    { id: 2, priority: 2, action: { type: "modifyHeaders", requestHeaders: [{ header: "sec-fetch-dest", operation: "set", value: "document" }, { header: "sec-fetch-site", operation: "set", value: "none" }],
      responseHeaders: [{ header: "x-frame-options", operation: "remove" }, { header: "content-security-policy", operation: "remove" }, { header: "content-security-policy-report-only", operation: "remove" }, { header: "cross-origin-opener-policy", operation: "remove" }, { header: "cross-origin-embedder-policy", operation: "remove" }] },
      condition: { initiatorDomains: ["injazkwt.com", "yalabdullmohsen.github.io"], resourceTypes: ["sub_frame"], requestDomains: ["web.whatsapp.com"] } }] });
}
chrome.runtime.onInstalled.addListener(() => allowSystem().catch(() => {}));
chrome.runtime.onStartup.addListener(() => allowSystem().catch(() => {}));
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === "jaliyat-register") { allowSystem().catch(() => {}); if (!(sender.tab?.id >= 0)) { reply({ ok: true }); return; } allowTab(sender.tab.id, msg.hosts).then(() => reply({ ok: true }), e => reply({ ok: false, e: String(e) })); return true; }
});
chrome.tabs.onRemoved.addListener(tabId => chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [1000 + (tabId % 2000000)] }).catch(() => {}));

// ===== v2.5: تنفيذ كتب «إنجاز» داخل وثيقة بجلسة الموظف نفسه =====
const WQ = "https://watheqa.awqaf.gov.kw";
const RUNS = new Map(); // tabId -> { job, from, phase, timer }
const tell = (r, o) => { try { chrome.tabs.sendMessage(r.from, { type: "wq-status", id: r.job.id, ...o }); } catch (_) {} };
const finish = (tabId, o, close) => { const r = RUNS.get(tabId); if (!r) return; clearTimeout(r.timer); RUNS.delete(tabId); tell(r, o); if (close) setTimeout(() => chrome.tabs.remove(tabId).catch(() => {}), 1500); };
async function ping(tabId) { for (let i = 0; i < 60; i++) { try { const r = await chrome.tabs.sendMessage(tabId, { type: "wq-ping" }); if (r?.ok) return r; } catch (_) {} await new Promise(r => setTimeout(r, 500)); } return null; }
async function startRun(job, from) {
  const url = job.mode === "draft" ? `${WQ}/Documents/Compose?draftFor=${encodeURIComponent(job.draftFor || "")}` : `${WQ}/Documents/Compose`;
  if (job.mode === "draft" && !job.draftFor) return chrome.tabs.sendMessage(from, { type: "wq-status", id: job.id, state: "failed", error: "لم تُحدَّد جهة المسودة في الإعدادات" }).catch(() => {});
  const tab = await chrome.tabs.create({ url, active: true });
  const r = { job, from, phase: "load", timer: setTimeout(() => finish(tab.id, { state: "failed", error: "انتهت المهلة قبل اكتمال الكتاب" }, false), 240000) };
  RUNS.set(tab.id, r); tell(r, { state: "working", step: "فتح وثيقة" });
}
async function onLoaded(tabId, tab) {
  const r = RUNS.get(tabId); if (!r) return;
  if (/\/Account\/Login|\/Login/i.test(tab.url || "")) return finish(tabId, { state: "failed", error: "وثيقة تطلب تسجيل الدخول، سجّل دخولك فيها ثم أعد المحاولة" }, false);
  if (r.phase === "load") {
    r.phase = "fill"; const p = await ping(tabId);
    if (!p) return finish(tabId, { state: "failed", error: "لم تستجب صفحة وثيقة للإضافة" }, false);
    const res = await chrome.tabs.sendMessage(tabId, { type: "wq-fill", job: r.job }).catch(() => null);
    if (!res) { r.phase = "submitted"; clearTimeout(r.timer); r.timer = setTimeout(() => finish(tabId, { state: "failed", error: "لم تُقبل الصفحة الحفظ أو الإرسال، راجع النموذج في وثيقة" }, false), 60000); return; } // الصفحة انتقلت بعد الضغط
    if (!res.ok) return finish(tabId, { state: "failed", error: res.error }, false);
    if (res.dry) return finish(tabId, { state: "dry", step: "جاهز للحفظ (تجربة)", who: res.who }, false);
    r.phase = "submitted"; clearTimeout(r.timer);
    r.timer = setTimeout(() => finish(tabId, { state: "failed", error: "لم تُقبل الصفحة الحفظ أو الإرسال، راجع النموذج في وثيقة" }, false), 60000);
    return;
  }
  if (r.phase === "submitted" && !/\/Documents\/Compose/.test(tab.url || "")) {
    r.phase = "verify"; const p = await ping(tabId);
    const v = p ? await chrome.tabs.sendMessage(tabId, { type: "wq-verify", job: r.job }).catch(() => null) : null;
    if (v?.ok) finish(tabId, { state: r.job.mode === "send" ? "sent" : "drafted", ref: v.ref }, true);
    else finish(tabId, { state: "failed", error: v?.error || "لم أستطع التحقق من الحفظ في وثيقة" }, false);
  }
}
chrome.tabs.onUpdated.addListener((tabId, info, tab) => { if (info.status === "complete") onLoaded(tabId, tab).catch(() => {}); });
chrome.tabs.onRemoved.addListener(tabId => { const r = RUNS.get(tabId); if (r && r.phase !== "verify") finish(tabId, { state: "failed", error: "أُغلقت نافذة وثيقة قبل الاكتمال" }, false); });
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === "wq-run" && sender.tab?.id >= 0 && msg.job) { startRun(msg.job, sender.tab.id).then(() => reply({ ok: true }), e => reply({ ok: false, e: String(e) })); return true; }
  if (msg?.type === "wq-progress" && sender.tab?.id >= 0) { const r = RUNS.get(sender.tab.id); if (r) tell(r, { state: "working", step: msg.step, who: msg.who }); return; }
  if (msg?.type === "wq-fetch" && /^https:\/\/[a-z0-9-]+\.supabase\.co\//.test(msg.url || "")) {
    fetch(msg.url).then(async x => { const b = new Uint8Array(await x.arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); reply({ ok: x.ok, type: x.headers.get("content-type"), b64: btoa(s) }); }).catch(() => reply({ ok: false })); return true; }
});

// ===== v2.6 (JL-SYNC-2): «مزامنة الآن» على الجهاز الذي ضُغط منه =====
// يفتح وثيقة في لسان خلفي بجلسة الموظف نفسه، يقرأ الكتب (wq.js)، ويرسلها إلى watheqa-ingest بجلسة المستخدم في «إنجاز» (لا مفتاح).
const SYNCS = new Map(); // tabId -> { job, from, timer }
// v2.8 (B12، م4): كل طلب إلى watheqa-ingest يحمل طابعًا زمنيًا (x-ts) ورقمًا فريدًا (x-nonce، 48 خانة عشرية)؛ الخادم يسجّل الرقم في wqx_nonce
// ويرفض تكراره (409) وما خرج عن نافذة 5 دقائق. الهوية تبقى جلسة المستخدم في «إنجاز» (Bearer)؛ الجسر لا يحمل أي رمز مشترك ولا يرسل x-sig،
// لأن x-sig يحوّل الطلب إلى مسار الرمز المشترك (جهاز الدوام) الذي يوقّعه tools/wq-signed-post.mjs.
const wqNonce = () => [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, "0")).join("");
const wqIngestHeaders = (token, anon, now = Date.now()) => ({ "Content-Type": "application/json", Authorization: `Bearer ${token}`, apikey: anon || "", "x-ts": String(now), "x-nonce": wqNonce() });
const syncTell = (s, o) => { try { chrome.tabs.sendMessage(s.from, { type: "wq-sync-status", id: s.job.id, ...o }); } catch (_) {} };
const syncEnd = (tabId, o) => { const s = SYNCS.get(tabId); if (!s) return; clearTimeout(s.timer); SYNCS.delete(tabId); syncTell(s, o); chrome.tabs.remove(tabId).catch(() => {}); };
async function startSync(job, from) {
  const tab = await chrome.tabs.create({ url: `${WQ}/Inbox`, active: false });
  const s = { job, from, phase: "load", timer: setTimeout(() => syncEnd(tab.id, { state: "failed", error: "لم تكتمل قراءة وثيقة خلال 8 دقائق" }), 480000) };
  SYNCS.set(tab.id, s); syncTell(s, { state: "working", step: "فتح وثيقة" });
}
async function syncLoaded(tabId, tab) {
  const s = SYNCS.get(tabId); if (!s || s.phase !== "load") return;
  if (/\/Account\/Login|\/Login/i.test(tab.url || "")) return syncEnd(tabId, { state: "failed", error: "login" });
  s.phase = "read"; const p = await ping(tabId);
  if (!p) return syncEnd(tabId, { state: "failed", error: "لم تستجب صفحة وثيقة للإضافة" });
  const res = await chrome.tabs.sendMessage(tabId, { type: "wq-read", job: { since: s.job.since, max: s.job.max, att_ids: s.job.att_ids } }).catch(() => null);
  if (!res?.ok) return syncEnd(tabId, { state: "failed", error: res?.error || "تعذّرت قراءة وثيقة" });
  // v2.7 (JL-ATT): ترفع مرفقات الكتب إلى إنجاز (مخزن wq-att) بجلسة المستخدم، ثم يُرسل الكتاب بقائمتها فقط
  const files = res.docs.flatMap(d => (d.att_files || []).map(f => ({ d, f })));
  let up = 0;
  if (files.length) {
    const base = s.job.url.replace(/\/functions\/v1\/watheqa-ingest$/, "/storage/v1/object/wq-att/");
    for (const [i, { d, f }] of files.entries()) {
      if (i % 5 === 0) syncTell(s, { state: "working", step: `رفع المرفقات ${i + 1} من ${files.length}` });
      try {
        const bin = Uint8Array.from(atob(f.b64), c => c.charCodeAt(0));
        const r = await fetch(base + f.path, { method: "POST", headers: { Authorization: `Bearer ${s.job.token}`, apikey: s.job.anon || "", "Content-Type": f.type || "application/octet-stream", "x-upsert": "true" }, body: bin });
        if (r.ok) { (d.att = d.att || []).push({ path: f.path, name: f.name, type: f.type, size: f.size }); up++; }
      } catch (_) {}
    }
  }
  res.docs.forEach(d => delete d.att_files);
  syncTell(s, { state: "working", step: `إرسال ${res.docs.length} كتابًا إلى إنجاز` });
  try {
    let n = 0;
    for (let i = 0; i < res.docs.length || i === 0; i += 400) {
      const payload = JSON.stringify({ docs: res.docs.slice(i, i + 400) });
      let r = await fetch(s.job.url, { method: "POST", headers: wqIngestHeaders(s.job.token, s.job.anon), body: payload });
      // 409 = ساعة الجهاز خارج نافذة الخادم (5 دقائق) أو رقم مكرر: إعادة واحدة بلا طابع (مسار الجلسة يقبلها كالإصدار 2.7) فلا تتوقف المزامنة
      if (r.status === 409) { const h = wqIngestHeaders(s.job.token, s.job.anon); delete h["x-ts"]; delete h["x-nonce"]; r = await fetch(s.job.url, { method: "POST", headers: h, body: payload }); }
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.ok) return syncEnd(tabId, { state: "failed", error: j?.error || `رفض الخادم الكتب (${r.status})` });
      n += j.n || 0;
    }
    syncEnd(tabId, { state: "done", n, read: res.docs.length, att: up });
  } catch (e) { syncEnd(tabId, { state: "failed", error: "تعذّر الاتصال بإنجاز" }); }
}
chrome.tabs.onUpdated.addListener((tabId, info, tab) => { if (info.status === "complete") syncLoaded(tabId, tab).catch(() => {}); });
chrome.tabs.onRemoved.addListener(tabId => { if (SYNCS.has(tabId)) syncEnd(tabId, { state: "failed", error: "أُغلقت نافذة وثيقة قبل الاكتمال" }); });
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === "wq-sync" && sender.tab?.id >= 0 && msg.job && /^https:\/\/[a-z0-9-]+\.supabase\.co\/functions\/v1\/watheqa-ingest$/.test(msg.job.url || "") && msg.job.token) {
    startSync(msg.job, sender.tab.id).then(() => reply({ ok: true }), e => reply({ ok: false, e: String(e) })); return true; }
  if (msg?.type === "wq-progress" && sender.tab?.id >= 0) { const s = SYNCS.get(sender.tab.id); if (s) syncTell(s, { state: "working", step: msg.step }); }
});
