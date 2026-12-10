// جسر إنجاز 3.0.0 — خطوتان فقط بجلسة الموظف نفسه: (1) تجهيز كتاب «إنجاز» في وثيقة (تعبئة فقط، والحفظ أو الإرسال بضغطة الموظف)،
// (2) «مزامنة الآن»: قراءة وارد وثيقة وإرساله إلى watheqa-ingest. لا تعديل لأي ترويسة، ولا تضمين لأي موقع، ولا نقر آلي على حفظ أو إرسال.
importScripts("upload-check.js"); // UPCHK: الفحص نفسه الذي يستعمله «إنجاز» والبوابة (التوقيع، الماكرو داخل OOXML)
const SB = "https://nybuospfwbbtejvjivhd.supabase.co"; // عند نسخ النظام لنطاق آخر: غيّره هنا وفي page.js وmanifest.json (docs/CLONE.md)
const INGEST = SB + "/functions/v1/watheqa-ingest";
const SYS = ["https://injazkwt.com/", "https://yalabdullmohsen.github.io/Jaliat/"];
const fromSys = s => s?.tab?.id >= 0 && SYS.some(p => String(s.url || "").startsWith(p));
const fromWq = s => s?.tab?.id >= 0 && String(s.url || "").startsWith("https://watheqa.awqaf.gov.kw/");

// ===== المرفقات: الحكم بالمحتوى الفعلي لا بالامتداد ولا بنوع المحتوى المعلن =====
// المسموح: PDF والصور وWord/Excel بصيغة OOXML بلا ماكرو. المرفوض: التنفيذي، والمضغوط، وOffice القديم (OLE)، وأنواع الماكرو، وما لا يطابق توقيعه امتداده.
const ATT_MAX = 12e6;
const ATT_KIND = { pdf: "pdf", jpg: "jpeg", jpeg: "jpeg", png: "png", webp: "webp", gif: "gif", bmp: "bmp", tif: "tiff", tiff: "tiff", docx: "docx", xlsx: "xlsx" };
const ATT_MIME = { pdf: "application/pdf", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", bmp: "image/bmp", tiff: "image/tiff", docx: UPCHK.DOCX, xlsx: UPCHK.XLSX };
const attSig = b => UPCHK.sniff(b) || (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 ? "gif" : b[0] === 0x42 && b[1] === 0x4d && b.length > 14 ? "bmp"
  : (b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a && b[3] === 0) || (b[0] === 0x4d && b[1] === 0x4d && b[2] === 0 && b[3] === 0x2a) ? "tiff" : "");
// { ok, type } أو { ok: false, why: type|empty|size|mismatch|macro }
async function attCheck(bytes, ext) {
  const kind = ATT_KIND[String(ext || "").toLowerCase()];
  if (!kind) return { ok: false, why: "type" };
  if (!bytes || !bytes.length) return { ok: false, why: "empty" };
  if (bytes.length > ATT_MAX) return { ok: false, why: "size" };
  const s = attSig(bytes.subarray(0, 16));
  if (kind === "docx" || kind === "xlsx") {
    if (s !== "zip") return { ok: false, why: "mismatch" };
    const w = await UPCHK.ooxml(bytes, kind);
    return w ? { ok: false, why: /ماكرو|macro/i.test(w) ? "macro" : "mismatch" } : { ok: true, type: ATT_MIME[kind] };
  }
  return s === kind ? { ok: true, type: ATT_MIME[kind] } : { ok: false, why: "mismatch" };
}
const attPath = f => /^\d{1,12}\/\d{1,2}\.([a-z0-9]{2,5})$/.exec(String(f?.path || ""));
const extOf = n => (/\.([a-z0-9]{1,8})$/i.exec(String(n || "")) || [])[1] || "";

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  // «إنجاز» يسأل: هل الجسر مثبّت؟ (لا قواعد ترويسات ولا تضمين بعد الآن)
  if (msg?.type === "jaliyat-register") { reply({ ok: fromSys(sender) }); return; }
});

// ===== حالة العمل الجاري: في chrome.storage.session (بلا رموز ولا محتوى) لاستئناف التحقق إن أعاد المتصفح تشغيل الخلفية =====
// منع التكرار ليس هنا: الكتاب يلتقطه الخادم مرة واحدة (wq_claim)، و«مزامنة الآن» بعقد إيجار على الخادم (B15-bridge).
const SS = chrome.storage.session;
const pendSet = async (k, v) => { try { const { pend = {} } = await SS.get("pend"); if (v) pend[k] = v; else delete pend[k]; await SS.set({ pend }); } catch (_) { /* التخزين المؤقت اختياري */ } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ka = null;
const keepAlive = () => { if (ka) return; ka = setInterval(() => { if (!RUNS.size && !SYNCS.size) { clearInterval(ka); ka = null; } else chrome.runtime.getPlatformInfo().catch(() => {}); }, 20000); };
async function ping(tabId) { for (let i = 0; i < 60; i++) { try { const r = await chrome.tabs.sendMessage(tabId, { type: "wq-ping" }); if (r?.ok) return r; } catch (_) { /* الصفحة لم تجهز بعد */ } await sleep(500); } return null; }

// ===== (1) تجهيز الكتاب في وثيقة: تعبئة فقط. الحفظ أو الإرسال بضغطة الموظف (حدث موثوق isTrusted يبلّغ به wq.js) =====
const WQ = "https://watheqa.awqaf.gov.kw";
const AWAIT_MS = 30 * 60000;
const RUNS = new Map(); // tabId -> { job, from, phase: load|await|verify, action, timer }
const tell = (r, o) => chrome.tabs.sendMessage(r.from, { type: "wq-status", id: r.job.id, ...o }).catch(() => {});
const runSave = (tabId, r) => pendSet("run:" + tabId, { from: r.from, job: { id: r.job.id, mode: r.job.mode, subj: String(r.job.subj || "").slice(0, 120) }, phase: r.phase, action: r.action || "" });
const finish = (tabId, o, close) => { const r = RUNS.get(tabId); if (!r) return; clearTimeout(r.timer); RUNS.delete(tabId); pendSet("run:" + tabId, null);
  tell(r, o); if (close) setTimeout(() => chrome.tabs.remove(tabId).catch(() => {}), 1500); };
const READY = "جاهز في وثيقة: راجع الكتاب ثم اضغط بنفسك «حفظ المسودّة» أو «إرسال»";
const armAwait = (tabId, r) => { clearTimeout(r.timer); r.timer = setTimeout(() => finish(tabId, { state: "failed", error: "لم يُحفظ الكتاب في وثيقة خلال 30 دقيقة: أكمله من وثيقة أو أعد المحاولة" }, false), AWAIT_MS); };
async function startRun(job, from) {
  for (const r of RUNS.values()) if (r.job.id === job.id) return { ok: true, dup: "running" }; // مفتوح الآن على هذا المتصفح
  if (job.mode === "draft" && !job.draftFor) { chrome.tabs.sendMessage(from, { type: "wq-status", id: job.id, state: "failed", error: "لم تُحدَّد جهة المسودة في الإعدادات" }).catch(() => {}); return { ok: true }; }
  const url = job.mode === "draft" ? `${WQ}/Documents/Compose?draftFor=${encodeURIComponent(job.draftFor)}` : `${WQ}/Documents/Compose`;
  const tab = await chrome.tabs.create({ url, active: true });
  const r = { job, from, phase: "load", action: "", timer: setTimeout(() => finish(tab.id, { state: "failed", error: "انتهت المهلة قبل اكتمال تعبئة الكتاب" }, false), 240000) };
  RUNS.set(tab.id, r); keepAlive(); runSave(tab.id, r); tell(r, { state: "working", step: "فتح وثيقة" });
  return { ok: true };
}
async function onLoaded(tabId, tab) {
  const r = RUNS.get(tabId); if (!r) return;
  if (/\/Account\/Login|\/Login/i.test(tab.url || "")) return finish(tabId, { state: "failed", error: "وثيقة تطلب تسجيل الدخول، سجّل دخولك فيها ثم أعد المحاولة", login: true }, false);
  if (r.phase === "load") {
    r.phase = "fill"; const p = await ping(tabId);
    if (!p) return finish(tabId, { state: "failed", error: "لم تستجب صفحة وثيقة للإضافة" }, false);
    const res = await chrome.tabs.sendMessage(tabId, { type: "wq-fill", job: r.job }).catch(() => null);
    if (!res) return finish(tabId, { state: "failed", error: "انقطعت صفحة وثيقة أثناء التعبئة، راجع النموذج فيها" }, false);
    if (!res.ok) return finish(tabId, { state: "failed", error: res.error }, false);
    if (res.dry) return finish(tabId, { state: "dry", step: "جاهز للحفظ (تجربة)", who: res.who }, false);
    r.phase = "await"; r.job = { id: r.job.id, mode: r.job.mode, subj: r.job.subj }; armAwait(tabId, r); runSave(tabId, r);
    tell(r, { state: "working", step: READY, ready: true, who: res.who });
    return;
  }
  if (r.phase === "await" && !/\/Documents\/Compose/.test(tab.url || "")) {
    // غادرت الصفحة النموذج: يُعتمد فقط إن سبقها ضغط الموظف نفسه على حفظ أو إرسال
    if (!r.action) return finish(tabId, { state: "failed", error: "غادرت صفحة وثيقة النموذج دون ضغطة حفظ أو إرسال من الموظف" }, false);
    r.phase = "verify"; runSave(tabId, r); const p = await ping(tabId);
    const v = p ? await chrome.tabs.sendMessage(tabId, { type: "wq-verify", job: { ...r.job, mode: r.action } }).catch(() => null) : null;
    if (v?.ok) finish(tabId, { state: r.action === "send" ? "sent" : "drafted", ref: v.ref }, true);
    else finish(tabId, { state: "failed", error: (v?.error || "لم أستطع التحقق من الحفظ في وثيقة") + "، وقد يكون حُفظ فعلًا: تحقّق في وثيقة قبل إعادة المحاولة", maybe: true }, false);
  }
}
chrome.tabs.onUpdated.addListener((tabId, info, tab) => { if (info.status === "complete") onLoaded(tabId, tab).catch(() => {}); });
chrome.tabs.onRemoved.addListener(tabId => { const r = RUNS.get(tabId); if (r && r.phase !== "verify") finish(tabId, { state: "failed", error: r.action ? "أُغلقت نافذة وثيقة بعد الضغط وقبل التحقق: تحقّق في وثيقة" : "أُغلقت نافذة وثيقة قبل الحفظ", maybe: !!r.action }, false); });
const attUrlOk = u => typeof u === "string" && u.startsWith(SB + "/storage/v1/object/sign/");
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === "wq-run" && fromSys(sender) && msg.job && msg.job.id) { startRun(msg.job, sender.tab.id).then(reply, e => reply({ ok: false, e: String(e) })); return true; }
  if (msg?.type === "wq-progress" && fromWq(sender)) { const r = RUNS.get(sender.tab.id); if (r) tell(r, { state: "working", step: msg.step, who: msg.who }); return; }
  // ضغطة الموظف على حفظ أو إرسال (حدث موثوق من المتصفح، لا من شيفرة)
  if (msg?.type === "wq-human" && fromWq(sender) && ["send", "draft"].includes(msg.action)) { const r = RUNS.get(sender.tab.id); if (r && r.phase === "await") { r.action = msg.action; armAwait(sender.tab.id, r); runSave(sender.tab.id, r); tell(r, { state: "working", step: msg.action === "send" ? "ضغط الموظف «إرسال»، جارٍ التحقق" : "ضغط الموظف «حفظ المسودّة»، جارٍ التحقق" }); } return; }
  // تنزيل مرفق الكتاب الصادر: من صفحة وثيقة فقط، ومن رابط موقّع في مشروع «إنجاز» فقط، ويُفحص بمحتواه
  if (msg?.type === "wq-fetch" && fromWq(sender) && attUrlOk(msg.url)) {
    fetch(msg.url, { credentials: "omit" }).then(async x => { if (!x.ok) return reply({ ok: false });
      const b = new Uint8Array(await x.arrayBuffer()), c = await attCheck(b, extOf(msg.name));
      if (!c.ok) return reply({ ok: false, why: c.why });
      let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); reply({ ok: true, type: c.type, b64: btoa(s) }); }).catch(() => reply({ ok: false })); return true; }
});

// ===== (2) «مزامنة الآن» على الجهاز الذي التقط الطلب (عقد الإيجار على الخادم: wq_sync_claim_me) =====
const SYNCS = new Map(); // tabId -> { job, from, timer }
// كل طلب إلى watheqa-ingest يحمل x-ts وx-nonce (48 خانة عشرية) مع جلسة المستخدم (Bearer). لا مسار بلا توقيع ولا رمز مشترك.
const wqNonce = () => [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, "0")).join("");
const wqIngestHeaders = (token, anon, now = Date.now()) => ({ "Content-Type": "application/json", Authorization: `Bearer ${token}`, apikey: anon || "", "x-ts": String(now), "x-nonce": wqNonce() });
// انقطاع الشبكة أو خطأ مؤقت في الخادم (5xx/429): حتى 3 محاولات بمهلة متزايدة، وكل محاولة بترويسات جديدة (رقم فريد جديد).
async function postRetry(url, mk, body, tries = 3) {
  for (let a = 1; ; a++) {
    try { const r = await fetch(url, { method: "POST", headers: mk(), body }); if (a < tries && (r.status >= 500 || r.status === 429)) throw new Error("http " + r.status); return r; }
    catch (e) { if (a >= tries) throw e; await sleep(2000 * a); }
  }
}
// وقت الخادم من رد 409 (حقل now في watheqa-ingest v17، أو ترويسة Date)
const srvNow = (r, j) => { const n = Number(j?.now); if (n > 1e12) return n; const d = Date.parse(r.headers?.get?.("date") || ""); return d > 0 ? d : NaN; };
const CLOCK_ERR = "رفض الخادم الطلب: ساعة هذا الجهاز غير مضبوطة أو تكرّر رقم الطلب. فعّل ضبط الوقت تلقائيًا ثم أعد «مزامنة الآن» (الكتب المرسلة لا تتكرر)";
// إرسال دفعة: عند 409 (ساعة خارج نافذة الخادم أو رقم مكرر) إعادة واحدة فقط بطابع مصحَّح بوقت الخادم ورقم فريد جديد، وإلا يتوقف ويبلّغ.
async function ingestPost(s, payload) {
  let skew = 0;
  for (let k = 0; k < 2; k++) {
    const r = await postRetry(INGEST, () => wqIngestHeaders(s.job.token, s.job.anon, Date.now() + skew), payload);
    const j = await r.json().catch(() => null);
    if (r.status !== 409) return { r, j };
    if (k === 1) return { r, j, err: CLOCK_ERR };
    const t = srvNow(r, j); skew = t > 0 ? t - Date.now() : 0;
  }
}
const authErr = st => st === 401 || st === 403 ? "انتهت جلستك في «إنجاز» أو لا تملك الصلاحية: حدّث صفحة «إنجاز» وسجّل الدخول ثم أعد المزامنة" : "";
const syncTell = (s, o) => chrome.tabs.sendMessage(s.from, { type: "wq-sync-status", id: s.job.id, ...o }).catch(() => {});
const syncEnd = (tabId, o) => { const s = SYNCS.get(tabId); if (!s) return; clearTimeout(s.timer); SYNCS.delete(tabId); s.job.token = ""; pendSet("sync:" + tabId, null); syncTell(s, o); chrome.tabs.remove(tabId).catch(() => {}); };
async function startSync(job, from) {
  if (SYNCS.size) return { ok: false, busy: true }; // قراءة واحدة لوثيقة في كل مرة على هذا المتصفح
  const tab = await chrome.tabs.create({ url: `${WQ}/Inbox`, active: false });
  const s = { job, from, phase: "load", timer: setTimeout(() => syncEnd(tab.id, { state: "failed", error: "لم تكتمل قراءة وثيقة خلال 8 دقائق" }), 480000) };
  SYNCS.set(tab.id, s); keepAlive(); pendSet("sync:" + tab.id, { from, id: job.id }); syncTell(s, { state: "working", step: "فتح وثيقة" });
  return { ok: true };
}
const WHY = { type: "نوع غير مسموح", empty: "ملف فارغ", size: "أكبر من 12 ميغابايت", mismatch: "محتواه لا يطابق امتداده", macro: "يحوي ماكرو" };
async function syncLoaded(tabId, tab) {
  const s = SYNCS.get(tabId); if (!s || s.phase !== "load") return;
  if (/\/Account\/Login|\/Login/i.test(tab.url || "")) return syncEnd(tabId, { state: "failed", error: "login" });
  s.phase = "read"; const p = await ping(tabId);
  if (!p) return syncEnd(tabId, { state: "failed", error: "لم تستجب صفحة وثيقة للإضافة" });
  const res = await chrome.tabs.sendMessage(tabId, { type: "wq-read", job: { since: s.job.since, max: s.job.max, att_ids: s.job.att_ids } }).catch(() => null);
  if (!res?.ok || !Array.isArray(res.docs)) return syncEnd(tabId, { state: "failed", error: res?.error || "تعذّرت قراءة وثيقة" });
  // مرفقات الكتب إلى مخزن wq-att بجلسة المستخدم بعد فحص محتواها، ثم يُرسل الكتاب بقائمتها فقط
  const files = res.docs.flatMap(d => (d.att_files || []).map(f => ({ d, f })));
  let up = 0, bad = 0; const rej = {};
  if (files.length) {
    const base = SB + "/storage/v1/object/wq-att/";
    for (const [i, { d, f }] of files.entries()) {
      if (i % 5 === 0) syncTell(s, { state: "working", step: `رفع المرفقات ${i + 1} من ${files.length}` });
      const m = attPath(f); if (!m || String(f.path).split("/")[0] !== String(d.id) || typeof f.b64 !== "string") { bad++; rej.type = (rej.type || 0) + 1; continue; }
      try {
        const bin = Uint8Array.from(atob(f.b64), c => c.charCodeAt(0)), c = await attCheck(bin, m[1]);
        if (!c.ok) { bad++; rej[c.why] = (rej[c.why] || 0) + 1; continue; } // لا يُرفع: لا يُعلَّم الكتاب بلا مرفقات، فيُعاد فحصه لاحقًا
        const r = await postRetry(base + f.path, () => ({ Authorization: `Bearer ${s.job.token}`, apikey: s.job.anon || "", "Content-Type": c.type, "x-upsert": "true" }), bin, 2);
        if (r.ok) { (d.att = d.att || []).push({ path: f.path, name: String(f.name || "").slice(0, 200), type: c.type, size: bin.length }); up++; }
        else if (authErr(r.status)) return syncEnd(tabId, { state: "failed", error: authErr(r.status) });
      } catch (_) { /* مرفق تعذّر رفعه: يبقى الكتاب في att_ids فيُعاد في المزامنة التالية */ }
    }
  }
  res.docs.forEach(d => delete d.att_files);
  syncTell(s, { state: "working", step: `إرسال ${res.docs.length} كتابًا إلى إنجاز` });
  try {
    let n = 0;
    for (let i = 0; i < res.docs.length || i === 0; i += 400) {
      const { r, j, err } = await ingestPost(s, JSON.stringify({ docs: res.docs.slice(i, i + 400) }));
      if (err) return syncEnd(tabId, { state: "failed", error: err, n });
      if (!r.ok || !j?.ok) return syncEnd(tabId, { state: "failed", error: authErr(r.status) || j?.error || `رفض الخادم الكتب (${r.status})`, n });
      n += j.n || 0;
    }
    syncEnd(tabId, { state: "done", n, read: res.docs.length, att: up, att_skipped: bad, att_rejected: Object.entries(rej).map(([k, v]) => `${WHY[k] || k}: ${v}`).join("، ") });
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
// استئناف بعد إعادة تشغيل الخلفية: كتاب ينتظر ضغطة الموظف ولسانه ما زال مفتوحًا يُستأنف التحقق منه؛ غيره يُبلَّغ «إنجاز» بالفشل.
// ألسنة المزامنة اليتيمة تُغلق (الطلب على الخادم يُستأنف بعد انتهاء عقد الإيجار).
(async () => { try { const { pend = {} } = await SS.get("pend"); if (!Object.keys(pend).length) return; await SS.set({ pend: {} });
  for (const [k, v] of Object.entries(pend)) { const [kind, t] = k.split(":"), tabId = +t;
    if (kind === "sync") { chrome.tabs.sendMessage(v.from, { type: "wq-sync-status", id: v.id, state: "failed", error: "توقفت الإضافة أثناء المزامنة، أعدها (لا تتكرر الكتب)" }).catch(() => {}); chrome.tabs.remove(tabId).catch(() => {}); continue; }
    const job = v.job || { id: v.id }, alive = await chrome.tabs.get(tabId).then(x => !!x, () => false);
    if (alive && v.phase === "await") { const r = { job, from: v.from, phase: "await", action: v.action || "" }; RUNS.set(tabId, r); armAwait(tabId, r); runSave(tabId, r); keepAlive(); continue; }
    chrome.tabs.sendMessage(v.from, { type: "wq-status", id: job.id, state: "failed", error: v.action ? "توقفت الإضافة بعد ضغط الموظف، وقد يكون حُفظ: تحقّق في وثيقة قبل إعادة المحاولة" : "توقفت الإضافة قبل حفظ الكتاب، أعد المحاولة", maybe: !!v.action }).catch(() => {}); }
} catch (_) { /* لا حالة محفوظة */ } })();
