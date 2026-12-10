// v2.9 (مراجعة الجسر): أضيق نطاق. مشروع Supabase واحد فقط، والرسائل تُقبل من صفحات «إنجاز» أو وثيقة بحسب نوعها.
const SB = "https://nybuospfwbbtejvjivhd.supabase.co"; // عند نسخ النظام لنطاق آخر: غيّره هنا وفي page.js وmanifest.json (docs/CLONE.md)
const INGEST = SB + "/functions/v1/watheqa-ingest";
const SYS = ["https://injazkwt.com/", "https://yalabdullmohsen.github.io/Jaliat/"];
const fromSys = s => s?.tab?.id >= 0 && SYS.some(p => String(s.url || "").startsWith(p));
const fromWq = s => s?.tab?.id >= 0 && String(s.url || "").startsWith("https://watheqa.awqaf.gov.kw/");
// المرفقات: امتدادات مسموحة فقط، ونوع المحتوى يُحدَّد من الامتداد لا مما يعلنه الخادم (لا html ولا svg ولا تنفيذي)
const ATT_TYPES = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", bmp: "image/bmp", tif: "image/tiff", tiff: "image/tiff",
  doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
const attOk = f => { const m = /^\d{1,12}\/\d{1,2}\.([a-z0-9]{2,5})$/.exec(String(f?.path || "")); return m && ATT_TYPES[m[1]] && typeof f.b64 === "string" ? ATT_TYPES[m[1]] : null; };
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
  if (msg?.type === "jaliyat-register") { if (!fromSys(sender)) { reply({ ok: false }); return; } allowSystem().catch(() => {}); if (!(sender.tab?.id >= 0)) { reply({ ok: true }); return; } allowTab(sender.tab.id, msg.hosts).then(() => reply({ ok: true }), e => reply({ ok: false, e: String(e) })); return true; }
});
chrome.tabs.onRemoved.addListener(tabId => chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [1000 + (tabId % 2000000)] }).catch(() => {}));

// ===== v2.5: تنفيذ كتب «إنجاز» داخل وثيقة بجلسة الموظف نفسه =====
const WQ = "https://watheqa.awqaf.gov.kw";
const RUNS = new Map(); // tabId -> { job, from, phase, timer }
const sleep = ms => new Promise(r => setTimeout(r, ms));
// v2.9: حالة التشغيل الجاري (بلا رموز ولا محتوى) في chrome.storage.session، لاستعادة ما علِق إن أعاد المتصفح تشغيل الإضافة،
// ونتيجة كل كتاب اكتمل في هذه الجلسة لمنع تنفيذه مرتين إن أُعيد إرسال الرقم نفسه.
const SS = chrome.storage.session;
const pendSet = async (k, v) => { try { const { pend = {} } = await SS.get("pend"); if (v) pend[k] = v; else delete pend[k]; await SS.set({ pend }); } catch (_) { /* التخزين المؤقت اختياري */ } };
const doneGet = async id => { try { const { done = {} } = await SS.get("done"); return done[id] || null; } catch (_) { return null; } };
const doneSet = async (id, v) => { try { const { done = {} } = await SS.get("done"); done[id] = v; const k = Object.keys(done); for (const x of k.slice(0, Math.max(0, k.length - 200))) delete done[x]; await SS.set({ done }); } catch (_) { /* اختياري */ } };
// إبقاء الإضافة نشطة ما دام في يدها عمل (MV3 يوقف الخلفية بعد 30 ثانية خمول فتضيع المؤقتات)
let ka = null;
const keepAlive = () => { if (ka) return; ka = setInterval(() => { if (!RUNS.size && !SYNCS.size) { clearInterval(ka); ka = null; } else chrome.runtime.getPlatformInfo().catch(() => {}); }, 20000); };
const tell = (r, o) => chrome.tabs.sendMessage(r.from, { type: "wq-status", id: r.job.id, ...o }).catch(() => {});
const finish = (tabId, o, close) => { const r = RUNS.get(tabId); if (!r) return; clearTimeout(r.timer); RUNS.delete(tabId); pendSet("run:" + tabId, null);
  if (["sent", "drafted"].includes(o.state)) doneSet(r.job.id, { state: o.state, ref: o.ref || "" });
  // بعد الضغط على الحفظ أو الإرسال لا نعرف يقينًا إن قُبل الكتاب: ننبّه قبل إعادة المحاولة حتى لا يتكرر
  if (o.state === "failed" && ["submitted", "verify"].includes(r.phase)) o = { ...o, error: o.error + "، وقد يكون حُفظ فعلًا: تحقّق في وثيقة قبل إعادة المحاولة", maybe: true };
  tell(r, o); if (close) setTimeout(() => chrome.tabs.remove(tabId).catch(() => {}), 1500); };
async function ping(tabId) { for (let i = 0; i < 60; i++) { try { const r = await chrome.tabs.sendMessage(tabId, { type: "wq-ping" }); if (r?.ok) return r; } catch (_) { /* الصفحة لم تجهز بعد */ } await sleep(500); } return null; }
async function startRun(job, from) {
  // منع التكرار: الكتاب نفسه لا يُنفَّذ مرتين (جارٍ الآن، أو اكتمل في هذه الجلسة)
  for (const r of RUNS.values()) if (r.job.id === job.id) return { ok: true, dup: "running" };
  const prev = await doneGet(job.id);
  if (prev) { chrome.tabs.sendMessage(from, { type: "wq-status", id: job.id, ...prev, dup: true }).catch(() => {}); return { ok: true, dup: "done" }; }
  const url = job.mode === "draft" ? `${WQ}/Documents/Compose?draftFor=${encodeURIComponent(job.draftFor || "")}` : `${WQ}/Documents/Compose`;
  if (job.mode === "draft" && !job.draftFor) { chrome.tabs.sendMessage(from, { type: "wq-status", id: job.id, state: "failed", error: "لم تُحدَّد جهة المسودة في الإعدادات" }).catch(() => {}); return { ok: true }; }
  const tab = await chrome.tabs.create({ url, active: true });
  const r = { job, from, phase: "load", timer: setTimeout(() => finish(tab.id, { state: "failed", error: "انتهت المهلة قبل اكتمال الكتاب" }, false), 240000) };
  RUNS.set(tab.id, r); keepAlive(); pendSet("run:" + tab.id, { from, id: job.id }); tell(r, { state: "working", step: "فتح وثيقة" });
  return { ok: true };
}
async function onLoaded(tabId, tab) {
  const r = RUNS.get(tabId); if (!r) return;
  if (/\/Account\/Login|\/Login/i.test(tab.url || "")) return finish(tabId, { state: "failed", error: "وثيقة تطلب تسجيل الدخول، سجّل دخولك فيها ثم أعد المحاولة", login: true }, false);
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
const attUrlOk = u => typeof u === "string" && u.startsWith(SB + "/storage/v1/object/sign/");
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === "wq-run" && fromSys(sender) && msg.job && msg.job.id) { startRun(msg.job, sender.tab.id).then(reply, e => reply({ ok: false, e: String(e) })); return true; }
  if (msg?.type === "wq-progress" && fromWq(sender)) { const r = RUNS.get(sender.tab.id); if (r) tell(r, { state: "working", step: msg.step, who: msg.who }); return; }
  // تنزيل مرفق الكتاب الصادر: من صفحة وثيقة فقط، ومن رابط موقّع في مشروع «إنجاز» فقط، وبحد 15 ميغابايت
  if (msg?.type === "wq-fetch" && fromWq(sender) && attUrlOk(msg.url)) {
    fetch(msg.url, { credentials: "omit" }).then(async x => { const b = new Uint8Array(await x.arrayBuffer()); if (b.length > 15e6) return reply({ ok: false }); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); reply({ ok: x.ok, type: x.headers.get("content-type"), b64: btoa(s) }); }).catch(() => reply({ ok: false })); return true; }
});

// ===== v2.6 (JL-SYNC-2): «مزامنة الآن» على الجهاز الذي ضُغط منه =====
// يفتح وثيقة في لسان خلفي بجلسة الموظف نفسه، يقرأ الكتب (wq.js)، ويرسلها إلى watheqa-ingest بجلسة المستخدم في «إنجاز» (لا مفتاح).
const SYNCS = new Map(); // tabId -> { job, from, timer }
// v2.8 (B12، م4): كل طلب إلى watheqa-ingest يحمل طابعًا زمنيًا (x-ts) ورقمًا فريدًا (x-nonce، 48 خانة عشرية)؛ الخادم يسجّل الرقم في wqx_nonce
// ويرفض تكراره (409) وما خرج عن نافذة 5 دقائق. الهوية تبقى جلسة المستخدم في «إنجاز» (Bearer)؛ الجسر لا يحمل أي رمز مشترك ولا يرسل x-sig،
// لأن x-sig يحوّل الطلب إلى مسار الرمز المشترك (جهاز الدوام) الذي يوقّعه tools/wq-signed-post.mjs.
const wqNonce = () => [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, "0")).join("");
const wqIngestHeaders = (token, anon, now = Date.now()) => ({ "Content-Type": "application/json", Authorization: `Bearer ${token}`, apikey: anon || "", "x-ts": String(now), "x-nonce": wqNonce() });
// v2.9: انقطاع الشبكة أو خطأ مؤقت في الخادم (5xx/429) يعاد حتى 3 محاولات بمهلة متزايدة؛ كل محاولة بترويسات جديدة (رقم فريد جديد).
// الإعادة آمنة: الخادم يكتب الكتب بـ upsert على المعرّف، والمرفقات بـ x-upsert.
async function postRetry(url, mk, body, tries = 3) {
  for (let a = 1; ; a++) {
    try { const r = await fetch(url, { method: "POST", headers: mk(), body }); if (a < tries && (r.status >= 500 || r.status === 429)) throw new Error("http " + r.status); return r; }
    catch (e) { if (a >= tries) throw e; await sleep(2000 * a); }
  }
}
const authErr = st => st === 401 || st === 403 ? "انتهت جلستك في «إنجاز» أو لا تملك الصلاحية: حدّث صفحة «إنجاز» وسجّل الدخول ثم أعد المزامنة" : "";
const syncTell = (s, o) => chrome.tabs.sendMessage(s.from, { type: "wq-sync-status", id: s.job.id, ...o }).catch(() => {});
const syncEnd = (tabId, o) => { const s = SYNCS.get(tabId); if (!s) return; clearTimeout(s.timer); SYNCS.delete(tabId); s.job.token = ""; pendSet("sync:" + tabId, null); syncTell(s, o); chrome.tabs.remove(tabId).catch(() => {}); };
async function startSync(job, from) {
  // مزامنة واحدة في كل مرة على هذا المتصفح: ضغطة مكررة لا تفتح قراءة ثانية لوثيقة
  if (SYNCS.size) return { ok: false, busy: true };
  const tab = await chrome.tabs.create({ url: `${WQ}/Inbox`, active: false });
  const s = { job, from, phase: "load", timer: setTimeout(() => syncEnd(tab.id, { state: "failed", error: "لم تكتمل قراءة وثيقة خلال 8 دقائق" }), 480000) };
  SYNCS.set(tab.id, s); keepAlive(); pendSet("sync:" + tab.id, { from, id: job.id }); syncTell(s, { state: "working", step: "فتح وثيقة" });
  return { ok: true };
}
async function syncLoaded(tabId, tab) {
  const s = SYNCS.get(tabId); if (!s || s.phase !== "load") return;
  if (/\/Account\/Login|\/Login/i.test(tab.url || "")) return syncEnd(tabId, { state: "failed", error: "login" });
  s.phase = "read"; const p = await ping(tabId);
  if (!p) return syncEnd(tabId, { state: "failed", error: "لم تستجب صفحة وثيقة للإضافة" });
  const res = await chrome.tabs.sendMessage(tabId, { type: "wq-read", job: { since: s.job.since, max: s.job.max, att_ids: s.job.att_ids } }).catch(() => null);
  if (!res?.ok || !Array.isArray(res.docs)) return syncEnd(tabId, { state: "failed", error: res?.error || "تعذّرت قراءة وثيقة" });
  // v2.7 (JL-ATT): ترفع مرفقات الكتب إلى إنجاز (مخزن wq-att) بجلسة المستخدم، ثم يُرسل الكتاب بقائمتها فقط
  const files = res.docs.flatMap(d => (d.att_files || []).map(f => ({ d, f })));
  let up = 0, bad = 0;
  if (files.length) {
    const base = SB + "/storage/v1/object/wq-att/";
    for (const [i, { d, f }] of files.entries()) {
      if (i % 5 === 0) syncTell(s, { state: "working", step: `رفع المرفقات ${i + 1} من ${files.length}` });
      const type = attOk(f); if (!type) { bad++; continue; } // امتداد غير مسموح أو مسار غير متوقع: لا يُرفع
      try {
        const bin = Uint8Array.from(atob(f.b64), c => c.charCodeAt(0));
        const r = await postRetry(base + f.path, () => ({ Authorization: `Bearer ${s.job.token}`, apikey: s.job.anon || "", "Content-Type": type, "x-upsert": "true" }), bin, 2);
        if (r.ok) { (d.att = d.att || []).push({ path: f.path, name: String(f.name || "").slice(0, 200), type, size: bin.length }); up++; }
        else if (authErr(r.status)) return syncEnd(tabId, { state: "failed", error: authErr(r.status) });
      } catch (_) { /* مرفق تعذّر رفعه: يبقى الكتاب في att_ids فيُعاد في المزامنة التالية */ }
    }
  }
  res.docs.forEach(d => delete d.att_files);
  syncTell(s, { state: "working", step: `إرسال ${res.docs.length} كتابًا إلى إنجاز` });
  try {
    let n = 0;
    for (let i = 0; i < res.docs.length || i === 0; i += 400) {
      const payload = JSON.stringify({ docs: res.docs.slice(i, i + 400) });
      let r = await postRetry(INGEST, () => wqIngestHeaders(s.job.token, s.job.anon), payload);
      // 409 = ساعة الجهاز خارج نافذة الخادم (5 دقائق) أو رقم مكرر: إعادة واحدة بلا طابع (مسار الجلسة يقبلها كالإصدار 2.7) فلا تتوقف المزامنة
      if (r.status === 409) { const h = wqIngestHeaders(s.job.token, s.job.anon); delete h["x-ts"]; delete h["x-nonce"]; r = await fetch(INGEST, { method: "POST", headers: h, body: payload }); }
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.ok) return syncEnd(tabId, { state: "failed", error: authErr(r.status) || j?.error || `رفض الخادم الكتب (${r.status})`, n });
      n += j.n || 0;
    }
    syncEnd(tabId, { state: "done", n, read: res.docs.length, att: up, att_skipped: bad });
  } catch (e) { syncEnd(tabId, { state: "failed", error: "تعذّر الاتصال بإنجاز بعد 3 محاولات، أعد المزامنة عند عودة الاتصال (الكتب المرسلة لا تتكرر)" }); }
}
chrome.tabs.onUpdated.addListener((tabId, info, tab) => { if (info.status === "complete") syncLoaded(tabId, tab).catch(e => syncEnd(tabId, { state: "failed", error: "خطأ غير متوقع: " + String(e?.message || e).slice(0, 120) })); });
chrome.tabs.onRemoved.addListener(tabId => { if (SYNCS.has(tabId)) syncEnd(tabId, { state: "failed", error: "أُغلقت نافذة وثيقة قبل الاكتمال" }); });
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  // الرابط يجب أن يكون watheqa-ingest في مشروع «إنجاز» نفسه، فلا يُرسل رمز الجلسة إلى أي عنوان آخر
  if (msg?.type === "wq-sync" && fromSys(sender) && msg.job && msg.job.url === INGEST && msg.job.token) {
    startSync(msg.job, sender.tab.id).then(reply, e => reply({ ok: false, e: String(e) })); return true; }
  if (msg?.type === "wq-progress" && fromWq(sender)) { const s = SYNCS.get(sender.tab.id); if (s) syncTell(s, { state: "working", step: msg.step }); }
});
// v2.9: استعادة ما علِق إن أُعيد تشغيل الإضافة أثناء العمل (تحديث، تعطل، إعادة تشغيل الخلفية): يُبلَّغ «إنجاز» بالفشل فيعيد المحاولة،
// وتُغلق ألسنة المزامنة اليتيمة. ألسنة الكتب لا تُغلق لأن الكتاب قد يكون حُفظ؛ يراجعها الموظف.
(async () => { try { const { pend = {} } = await SS.get("pend"); if (!Object.keys(pend).length) return; await SS.set({ pend: {} });
  for (const [k, v] of Object.entries(pend)) { const [kind, tab] = k.split(":");
    if (kind === "sync") { chrome.tabs.sendMessage(v.from, { type: "wq-sync-status", id: v.id, state: "failed", error: "توقفت الإضافة أثناء المزامنة، أعدها (لا تتكرر الكتب)" }).catch(() => {}); chrome.tabs.remove(+tab).catch(() => {}); }
    else chrome.tabs.sendMessage(v.from, { type: "wq-status", id: v.id, state: "failed", error: "توقفت الإضافة أثناء تنفيذ الكتاب، وقد يكون حُفظ: تحقّق في وثيقة قبل إعادة المحاولة", maybe: true }).catch(() => {}); }
} catch (_) { /* لا حالة محفوظة */ } })();
