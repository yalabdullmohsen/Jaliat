// جسر إنجاز 3.0.1 — خطوتان فقط بجلسة الموظف نفسه: (1) تجهيز كتاب «إنجاز» في وثيقة (تعبئة فقط، والحفظ أو الإرسال بضغطة الموظف)،
// (2) «مزامنة الآن»: قراءة وارد وثيقة وإرساله إلى watheqa-ingest. لا تعديل لأي ترويسة، ولا تضمين لأي موقع، ولا نقر آلي على حفظ أو إرسال.
// 3.0.1 (B17): مرفقات الكتب من طابور الخادم (wq_att_claim/wq_att_report) بدل att_ids، ولا رفع إلا لكتاب في الطابور (حكم الدمج سبقه)،
//   وكل فشل رفع يُسجَّل temp_fail بسببه؛ وجدولة ذاتية (chrome.alarms) من settings.wq_sync_schedule بعقد B15، معطّلة ما لم تكن enabled.
importScripts("upload-check.js", "sched.js"); // UPCHK: فحص المرفقات بالمحتوى؛ WQSCHED: حساب موعد المزامنة (نسخته في add312)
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
  // «إنجاز» يسأل: هل الجسر مثبّت؟ (لا قواعد ترويسات ولا تضمين بعد الآن). 3.0.1: يُحفظ رقم لسانه (لا رمز) ليُسأل عن الجلسة عند موعد المزامنة
  if (msg?.type === "jaliyat-register") { const ok = fromSys(sender); if (ok) { sysTabAdd(sender.tab.id); setTimeout(() => schedTick("page"), 3000); } reply({ ok }); return; }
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
// also: طلبات انضمت إلى المزامنة الجارية (4.0) فتصلها الخطوات والنتيجة نفسها
const syncTell = (s, o) => [{ from: s.from, id: s.job.id }, ...(s.also || [])].forEach(x => chrome.tabs.sendMessage(x.from, { type: "wq-sync-status", id: x.id, ...o }).catch(() => {}));
const syncEnd = (tabId, o) => { const s = SYNCS.get(tabId); if (!s) return; clearTimeout(s.timer); SYNCS.delete(tabId);
  // المجدولة: الجسر صاحب العقد يُفشل الطلب بنفسه (لا انتظار انتهاء العقد)؛ «مزامنة الآن» اليدوية تُفشلها صفحة «إنجاز» (add161)
  if (s.job.lease && o.state !== "done" && !o.auth) { const job = { ...s.job }; rest(job, "wq_sync_fail_me", { p_id: +job.id, p_error: String(o.error || "failed").slice(0, 300), p_token: job.lease })
    .then(r => { if (!r.ok) console.warn("wq_sync_fail_me", r.status); }, e => console.warn("wq_sync_fail_me", e === AUTH ? "auth" : "net")); }
  s.job.token = ""; pendSet("sync:" + tabId, null); syncTell(s, o); chrome.tabs.remove(tabId).catch(() => {}); };
// انتهاء الجلسة: 401/403 من «إنجاز» أو صفحة دخول وثيقة ⇒ إيقاف الجدولة على هذا الجهاز حتى دخول جديد، وتبليغ state: login
const brGet = async () => { try { return (await SS.get("br")).br || {}; } catch (_) { return {}; } };
const brSet = async o => { try { await SS.set({ br: { ...(await brGet()), ...o } }); } catch (_) { /* التخزين المؤقت اختياري */ } };
const syncAuth = (tabId, n) => { brSet({ stop_enjaz: Date.now() }); syncEnd(tabId, { state: "failed", login: "enjaz", auth: true, error: authErr(401), n }); };
const syncLogin = tabId => { brSet({ stop_wq: Date.now() }); syncEnd(tabId, { state: "failed", login: "wq", error: "login" }); };
// تجديد عقد الإيجار (B15) أثناء المزامنة المجدولة، مرة في الدقيقة على الأكثر
function leaseRenew(s) { if (!s.job.lease || Date.now() - (s.renewAt || 0) < 60000) return; s.renewAt = Date.now();
  rest(s.job, "wq_sync_renew", { p_id: +s.job.id, p_token: s.job.lease }).then(r => { if (!r.ok) console.warn("wq_sync_renew", r.status); }, e => console.warn("wq_sync_renew", e === AUTH ? "auth" : "net")); }
// المهلة على التوقف لا على طول القراءة: 4 دقائق بلا تقدم، و25 دقيقة حدًا أقصى
function syncArm(tabId, s) { clearTimeout(s.timer); s.timer = setTimeout(() => syncEnd(tabId, { state: "failed", error: "توقفت قراءة وثيقة قبل أن تكتمل، أعد المزامنة (الكتب المرسلة لا تتكرر)" }), Math.max(1000, Math.min(240000, s.t0 + 1500000 - Date.now()))); }
async function startSync(job, from) {
  const run = [...SYNCS.values()][0]; // قراءة واحدة لوثيقة في كل مرة على هذا المتصفح؛ الطلب الثاني ينضم إليها بدل أن يفشل
  if (run) { if (run.sending) return { ok: false, busy: true }; if (from != null && run.job.id !== job.id) (run.also ||= []).push({ from, id: job.id }); return { ok: true, joined: true }; }
  const tab = await chrome.tabs.create({ url: `${WQ}/Inbox`, active: false });
  const s = { job, from, phase: "load", t0: Date.now() }; syncArm(tab.id, s);
  SYNCS.set(tab.id, s); keepAlive(); pendSet("sync:" + tab.id, { from, id: job.id }); syncTell(s, { state: "working", step: "فتح وثيقة" });
  return { ok: true };
}
const WHY = { x_type: "نوع غير مسموح", x_empty: "ملف فارغ", x_size: "أكبر من 12 ميغابايت", x_mismatch: "محتواه لا يطابق امتداده", x_macro: "يحوي ماكرو",
  type: "نوع غير مسموح", empty: "ملف فارغ", size: "أكبر من 12 ميغابايت", mismatch: "محتواه لا يطابق امتداده", macro: "يحوي ماكرو" };
async function syncLoaded(tabId, tab) {
  const s = SYNCS.get(tabId); if (!s || s.phase !== "load") return;
  if (/\/Account\/Login|\/Login/i.test(tab.url || "")) return syncLogin(tabId);
  s.phase = "read"; const p = await ping(tabId);
  if (!p) return syncEnd(tabId, { state: "failed", error: "لم تستجب صفحة وثيقة للإضافة" });
  // 3.0.1: القراءة بلا مرفقات؛ المرفقات بعد حكم الدمج من الطابور فقط (لا ملف لكتاب لم يُحفظ)
  const res = await chrome.tabs.sendMessage(tabId, { type: "wq-read", job: { since: s.job.since, max: s.job.max, ids: s.job.ids || [], noatt: true } }).catch(() => null);
  if (res?.error === "login") return syncLogin(tabId);
  if (!res?.ok || !Array.isArray(res.docs)) return syncEnd(tabId, { state: "failed", error: res?.error || "تعذّرت قراءة وثيقة" });
  res.docs.forEach(d => { delete d.att_files; delete d.att; });
  syncTell(s, { state: "working", step: `إرسال ${res.docs.length} كتابًا إلى إنجاز` }); syncArm(tabId, s); s.sending = true; // من هنا لا ينضم طلب جديد
  let n = 0, q = null;
  try {
    const rid = /^\d{1,12}$/.test(String(s.job.id)) ? +s.job.id : null;
    for (let i = 0; i < res.docs.length || i === 0; i += 150) {
      const { r, j, err } = await ingestPost(s, JSON.stringify({ docs: res.docs.slice(i, i + 150), request_id: rid, more: i + 150 < res.docs.length }));
      if (err) return syncEnd(tabId, { state: "failed", error: err, n });
      if (authErr(r.status)) return syncAuth(tabId, n);
      if (!r.ok || !j?.ok) return syncEnd(tabId, { state: "failed", error: j?.error || `رفض الخادم الكتب (${r.status})`, n });
      n += j.n || 0; syncArm(tabId, s);
    }
    q = await runQueue(s, tabId);
  } catch (e) {
    if (e === AUTH) return syncAuth(tabId, n);
    if (e === LOGIN) return syncLogin(tabId);
    return syncEnd(tabId, { state: "failed", error: "تعذّر الاتصال بإنجاز بعد 3 محاولات، أعد المزامنة عند عودة الاتصال (الكتب المرسلة لا تتكرر)", n });
  }
  syncEnd(tabId, { state: "done", n, read: res.docs.length, subs: res.subs || 0, miss: (res.miss || []).map(m => m.no || m.id).slice(0, 20), att: q.ok, att_none: q.none, att_failed: q.fail, att_rejected: Object.entries(q.why).map(([k, v]) => `${WHY[k] || k}: ${v}`).join("، "), att_queue: q.skipped || "" });
}
// ===== 3.0.1: مرفقات الطابور. الخادم يحدد الكتب (wq_att_claim بعقد 10 دقائق بلا تداخل)، والجسر يفتح صفحة كل كتاب ويرفع ملفاته المجتازة للفحص
// ثم يبلّغ: complete بالمسارات (يتحقق الخادم من وجودها وحجمها)، none_verified فقط إن فُتحت صفحة الكتاب فعلًا ولا روابط مرفقات،
// no_access إن لم تُفتح صفحته لهذا الموظف، وtemp_fail بسببه في كل فشل آخر (تنزيل، فحص، رفع بحالة HTTP). لا catch صامت.
const AUTH = new Error("auth"), LOGIN = new Error("login");
async function rest(job, fn, body) {
  const r = await postRetry(SB + "/rest/v1/rpc/" + fn, () => ({ "Content-Type": "application/json", Authorization: `Bearer ${job.token}`, apikey: job.anon || "" }), JSON.stringify(body || {}), 2);
  if (r.status === 401 || r.status === 403) throw AUTH;
  return { ok: r.ok, status: r.status, data: r.ok ? await r.json().catch(() => null) : null };
}
// 3.1.2: كتابنا الذي يتبعه كل رد فرعي (رقمه ينتهي بـ -0X)، بصلاحية الموظف نفسه؛ تعذّر القراءة يُبقي السلوك السابق
async function subParents(job, ids) {
  try { const r = await fetch(`${SB}/rest/v1/watheqa_docs?select=id,no,parent&parent=not.is.null&id=in.(${ids.join(",")})`, { headers: { Authorization: `Bearer ${job.token}`, apikey: job.anon || "" } });
    return r.ok ? Object.fromEntries((await r.json()).filter(d => /-\d{1,3}$/.test(String(d.no || "").replace(/^\d{4}-\d{4}/, "")) && /^\d{1,12}$/.test(d.parent || "")).map(d => [String(d.id), d.parent])) : {}; } catch (_) { return {}; }
}
// 3.2.0: ثلاثة كتب معًا بدل واحد (زمن الكتاب انتظار شبكة). أول خطأ دخول يوقف البقية
async function pool3(ids, f) { let i = 0, stop = null; const one = async () => { while (!stop && i < ids.length) { const id = ids[i++]; try { await f(id); } catch (e) { stop = stop || e; } } }; await Promise.all([one(), one(), one()]); if (stop) throw stop; }
// رمز رفض التخزين الفعلي: يرد 400 ويضع السبب في الجسم (403 سياسة، 413 حجم)
const upCode = async r => { const j = r.status === 400 ? await r.json().catch(() => null) : null; return "upload_" + (/^\d{3}$/.test(String(j?.statusCode || "")) ? j.statusCode : r.status); };
const HOUR = () => Math.floor(Date.now() / 36e5);
async function hourLeft(max) { const { hr } = await SS.get("hr").catch(() => ({})); return Math.max(0, (max || 60) - (hr && hr.h === HOUR() ? hr.n : 0)); }
async function hourAdd(n) { if (!n) return; const { hr } = await SS.get("hr").catch(() => ({})); const h = HOUR(); await SS.set({ hr: { h, n: (hr && hr.h === h ? hr.n : 0) + n } }).catch(() => {}); }
async function runQueue(s, tabId) {
  const q = { ok: 0, none: 0, fail: 0, why: {}, skipped: "" }, t0 = Date.now(), cap = await hourLeft(s.job.att_max);
  const bump = k => { q.why[k] = (q.why[k] || 0) + 1; };
  if (!cap) { q.skipped = "hour_cap"; return q; }
  for (let done = 0; done < cap && Date.now() - t0 < 300000;) {
    const c = await rest(s.job, "wq_att_claim", { p_limit: Math.min(Math.max(+s.job.att_batch || 5, 1), 10, cap - done) });
    if (c.status === 404) { q.skipped = "no_queue"; break; } // B17 لم تُطبَّق بعد
    if (!c.ok) { q.skipped = "claim_" + c.status; break; }
    const ids = (Array.isArray(c.data) ? c.data : []).map(x => String(x && typeof x === "object" ? x.doc_id : x)).filter(x => /^\d{1,12}$/.test(x));
    if (!ids.length) break; const subs = await subParents(s.job, ids);
    await pool3(ids, async id => {
      done++; syncTell(s, { state: "working", step: `مرفقات الكتب: ${done}` }); leaseRenew(s); syncArm(tabId, s);
      const res = await chrome.tabs.sendMessage(tabId, { type: "wq-att", id, parent: subs[id] || "" }).catch(() => null);
      if (res?.login) throw LOGIN; // يبقى الكتاب بعقده حتى ينتهي فيعود للطابور (لا تُحسب محاولة على الكتاب)
      let out = "complete", err = null; const files = [];
      if (!res) { out = "temp_fail"; err = "page_no_reply"; }
      else if (res.no_access) { out = "no_access"; err = "no_access"; }
      else if (res.none) out = "none_verified";
      else if (!res.ok || !Array.isArray(res.files) || !res.files.length) { out = "temp_fail"; err = String(res.why || "read").slice(0, 30); }
      else {
        for (const f of res.files) {
          const m = attPath(f); if (!m || String(f.path).split("/")[0] !== id || typeof f.b64 !== "string") { err = "att_path"; break; }
          const bin = Uint8Array.from(atob(f.b64), x => x.charCodeAt(0)), ck = await attCheck(bin, m[1]);
          if (!ck.ok) { err = "att_" + ck.why; break; }
          let r; try { r = await postRetry(SB + "/storage/v1/object/wq-att/" + f.path, () => ({ Authorization: `Bearer ${s.job.token}`, apikey: s.job.anon || "", "Content-Type": ck.type, "x-upsert": "true" }), bin, 2); }
          catch (_) { err = "upload_net"; break; }
          if (r.status === 401 || r.status === 403) throw AUTH;
          if (!r.ok) { err = await upCode(r); break; }
          files.push({ path: f.path, name: String(f.name || "").slice(0, 200), type: ck.type, size: bin.length, md5: String(f.md5 || ""), ref: String(f.ref || "") });
        }
        if (!err && res.failed) err = "att_download";
        if (err) out = "temp_fail";
      }
      if (err && out === "temp_fail") bump(err.replace(/^att_(?=type|empty|size|mismatch|macro)/, "x_"));
      const rep = await rest(s.job, "wq_att_report", { p_doc: id, p_outcome: out, p_files: out === "complete" ? files : [], p_error_code: err });
      if (!rep.ok) { bump("report_" + rep.status); q.fail++; return; } // عقد الكتاب ينتهي فيعود للطابور
      if (rep.data === "complete") q.ok++; else if (rep.data === "none_verified") q.none++; else { q.fail++; if (rep.data === "temp_fail" && out === "complete") bump("file_verify"); }
    });
  }
  q.verified = await runVerify(s, tabId, Math.max(0, cap - (q.ok + q.none + q.fail)));
  await hourAdd(q.ok + q.none + q.fail + q.verified);
  return q;
}
// 3.1.0 (B26): ملفات سُحبت قبل حساب البصمة: يُفتح الكتاب في وثيقة وتُقارن بصمة كل مرفق بالمخزّن، فلا تُحذف نسخة مؤقتة إلا وأصلها ثابت الوجود.
// لا رفع ولا كتابة في وثيقة. الخادم قبل B26 يرد 404 فيُتخطى بلا خطأ.
async function runVerify(s, tabId, cap) {
  const t0 = Date.now(); let n = 0;
  while (n < cap && Date.now() - t0 < 90000) {
    const c = await rest(s.job, "wq_att_verify_claim", { p_limit: Math.min(5, cap - n) }); if (!c.ok) break;
    const ids = (Array.isArray(c.data) ? c.data : []).map(x => String(x && typeof x === "object" ? x.doc_id : x)).filter(x => /^\d{1,12}$/.test(x)); if (!ids.length) break; const subs = await subParents(s.job, ids);
    await pool3(ids, async id => { n++; syncTell(s, { state: "working", step: `التحقق من أصول المرفقات: ${n}` }); leaseRenew(s);
      const res = await chrome.tabs.sendMessage(tabId, { type: "wq-att", id, probe: true, parent: subs[id] || "" }).catch(() => null); if (res?.login) throw LOGIN;
      const note = !res ? "page_no_reply" : res.no_access ? "no_access" : res.none ? "no_attachments" : res.ok ? null : String(res.why || "read").slice(0, 30);
      await rest(s.job, "wq_att_verify_report", { p_doc: id, p_files: res?.ok && Array.isArray(res.files) ? res.files : [], p_note: note }); });
  }
  return n;
}
chrome.tabs.onUpdated.addListener((tabId, info, tab) => { if (info.status === "complete") syncLoaded(tabId, tab).catch(e => syncEnd(tabId, { state: "failed", error: "خطأ غير متوقع: " + String(e?.message || e).slice(0, 120) })); });
chrome.tabs.onRemoved.addListener(tabId => { if (SYNCS.has(tabId)) syncEnd(tabId, { state: "failed", error: "أُغلقت نافذة وثيقة قبل الاكتمال" }); });
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  // الرابط يجب أن يكون watheqa-ingest في مشروع «إنجاز» نفسه، فلا يُرسل رمز الجلسة إلى أي عنوان آخر
  if (msg?.type === "wq-sync" && fromSys(sender) && msg.job && msg.job.url === INGEST && msg.job.token) {
    startSync(msg.job, sender.tab.id).then(reply, e => reply({ ok: false, e: String(e) })); return true; }
  if (msg?.type === "wq-progress" && fromWq(sender)) { const s = SYNCS.get(sender.tab.id); if (s) { syncTell(s, { state: "working", step: msg.step }); leaseRenew(s); syncArm(sender.tab.id, s); } }
  // 3.0.1: فتح وثيقة من الخلفية (كعكة جلسة وثيقة SameSite=Strict: الفتح من صفحة «إنجاز» يهبط على صفحة الدخول)
  if (msg?.type === "wq-open" && fromSys(sender) && /^\/(?!\/)[A-Za-z0-9/?=&%._~-]{0,300}$/.test(String(msg.path || ""))) { chrome.tabs.create({ url: WQ + msg.path, active: true }).then(() => reply({ ok: true }), () => reply({ ok: false })); return true; }
  // دخول جديد يرفع الإيقاف: في «إنجاز» (حدث SIGNED_IN) أو في وثيقة (صفحة غير صفحة الدخول)
  if (msg?.type === "wq-signed-in" && fromSys(sender)) { brSet({ stop_enjaz: 0 }); return; }
  if (msg?.type === "wq-session-ok" && fromWq(sender) && !/\/Account\/Login/i.test(sender.url || "")) { brSet({ stop_wq: 0 }); return; }
});

// ===== 3.0.1: الجدولة الذاتية. منبّه كل دقيقة يسأل لسان «إنجاز» مفتوحًا عن جلسته (الرمز في الذاكرة لهذه الدورة فقط، لا يُخزَّن) والجدولة وآخر مزامنة؛
// إن كانت enabled وحلّ الموعد: wq_sync_now ثم الالتقاط بعقد B15 (wq_sync_claim_me بمعرّف الجهاز). أي جهاز مخوّل يلتقط، ولا تداخل (الخادم يحكم).
const ALARM = "wq-sched";
async function sysTabs() { try { return (await SS.get("tabs")).tabs || []; } catch (_) { return []; } }
async function sysTabAdd(id) { const t = (await sysTabs()).filter(x => x !== id); t.unshift(id); try { await SS.set({ tabs: t.slice(0, 5) }); } catch (_) { /* اختياري */ } }
async function sysTabDel(id) { try { await SS.set({ tabs: (await sysTabs()).filter(x => x !== id) }); } catch (_) { /* اختياري */ } }
const brState = b => b.stop_enjaz || b.stop_wq ? "login" : "ok";
const authOk = a => a && typeof a.token === "string" && a.token.length > 20 && /^[a-z0-9]{16,40}$/.test(String(a.dev || ""));
let ticking = false;
async function schedTick(why) {
  if (ticking || SYNCS.size) return; ticking = true;
  try {
    const br = await brGet(); let a = null;
    for (const id of await sysTabs()) {
      let r; try { r = await chrome.tabs.sendMessage(id, { type: "auth-req", state: brState(br), why }); } catch (_) { await sysTabDel(id); continue; }
      if (authOk(r)) { a = { ...r, tab: id }; break; }
    }
    if (!a) return; // لا صفحة «إنجاز» مفتوحة بجلسة كاتب على هذا المتصفح: لا مزامنة مجدولة منه
    const pl = WQSCHED.plan(a.sched, a.last, Date.now());
    if (!pl.enabled || !pl.due || br.stop_enjaz || br.stop_wq) return;
    const job = { token: a.token, anon: String(a.anon || ""), since: String(a.since || ""), ids: a.ids || [], max: 300, att_batch: +a.sched.att_batch || 5, att_max: +a.sched.att_max_per_hour || 60 };
    let req, c;
    try {
      req = await rest(job, "wq_sync_now", {}); if (!req.ok || !req.data?.id) return;
      c = await rest(job, "wq_sync_claim_me", { p_id: req.data.id, p_device: a.dev });
    } catch (e) { if (e === AUTH) { await brSet({ stop_enjaz: Date.now() }); chrome.tabs.sendMessage(a.tab, { type: "wq-sync-status", id: "sched", state: "failed", login: "enjaz", error: authErr(401) }).catch(() => {}); } return; }
    if (!c.ok || !c.data || c.data.claim_device !== a.dev || !c.data.claim_token) return; // جهاز آخر التقطه أو العقد سارٍ لغيره
    await startSync({ ...job, id: String(c.data.id), lease: c.data.claim_token, sched: true }, a.tab);
  } catch (e) { console.warn("schedTick", String(e?.message || e).slice(0, 80)); }
  finally { ticking = false; }
}
chrome.alarms?.get(ALARM).then(x => { if (!x) chrome.alarms.create(ALARM, { periodInMinutes: 1 }); }, () => {});
chrome.alarms?.onAlarm.addListener(x => { if (x.name === ALARM) schedTick("alarm"); });
// الاستدراك: بعد تشغيل المتصفح أو عودة الشبكة مزامنة واحدة إن فات موعد (الحساب نفسه من آخر مزامنة)
chrome.runtime.onStartup.addListener(() => { schedTick("startup"); });
if (typeof self !== "undefined" && self.addEventListener) self.addEventListener("online", () => { schedTick("online"); });
// استئناف بعد إعادة تشغيل الخلفية: كتاب ينتظر ضغطة الموظف ولسانه ما زال مفتوحًا يُستأنف التحقق منه؛ غيره يُبلَّغ «إنجاز» بالفشل.
// ألسنة المزامنة اليتيمة تُغلق (الطلب على الخادم يُستأنف بعد انتهاء عقد الإيجار).
(async () => { try { const { pend = {} } = await SS.get("pend"); if (!Object.keys(pend).length) return; await SS.set({ pend: {} });
  for (const [k, v] of Object.entries(pend)) { const [kind, t] = k.split(":"), tabId = +t;
    if (kind === "sync") { chrome.tabs.sendMessage(v.from, { type: "wq-sync-status", id: v.id, state: "failed", error: "توقفت الإضافة أثناء المزامنة، أعدها (لا تتكرر الكتب)" }).catch(() => {}); chrome.tabs.remove(tabId).catch(() => {}); continue; }
    const job = v.job || { id: v.id }, alive = await chrome.tabs.get(tabId).then(x => !!x, () => false);
    if (alive && v.phase === "await") { const r = { job, from: v.from, phase: "await", action: v.action || "" }; RUNS.set(tabId, r); armAwait(tabId, r); runSave(tabId, r); keepAlive(); continue; }
    chrome.tabs.sendMessage(v.from, { type: "wq-status", id: job.id, state: "failed", error: v.action ? "توقفت الإضافة بعد ضغط الموظف، وقد يكون حُفظ: تحقّق في وثيقة قبل إعادة المحاولة" : "توقفت الإضافة قبل حفظ الكتاب، أعد المحاولة", maybe: !!v.action }).catch(() => {}); }
} catch (_) { /* لا حالة محفوظة */ } })();
