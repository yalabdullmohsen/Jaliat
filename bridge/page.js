// يعمل في صفحات «إنجاز» فقط: يبلغ الصفحة بوجود الجسر، وينقل طلبات وثيقة (تجهيز الكتب، «مزامنة الآن») بين الصفحة والإضافة.
// v3.0: لا تضمين لـ Copilot أو واتساب ولا تعديل لأي ترويسة: يُفتحان في تبويب مستقل بالرابط الرسمي من «إنجاز» نفسه.
document.documentElement.dataset.copilotBridge = "1";
chrome.runtime.sendMessage({ type: "jaliyat-register" }, r => { document.documentElement.dataset.copilotBridge = r?.ok ? "ready" : "1"; });
// المرفقات روابط موقّعة من مشروع «إنجاز» وحده
const SIGNED = "https://nybuospfwbbtejvjivhd.supabase.co/storage/v1/object/sign/";
window.addEventListener("message", e => {
  if (e.source !== window || e.origin !== location.origin) return;
  // تجهيز كتاب في وثيقة: الإضافة تعبّئ النموذج فقط، والحفظ أو الإرسال بضغطة الموظف داخل وثيقة
  if (e.data?.type === "jaliyat-wq-run" && e.data.job && typeof e.data.job === "object") {
    const j = e.data.job, job = { id: String(j.id), mode: j.mode === "send" ? "send" : "draft", draftFor: String(j.draftFor || ""), to: String(j.to || ""), subj: String(j.subj || ""), note: String(j.note || ""), html: String(j.html || ""), visa: String(j.visa || "لعمل اللازم"), dry: !!j.dry,
      attach: (Array.isArray(j.attach) ? j.attach : []).filter(a => a && typeof a.url === "string" && a.url.startsWith(SIGNED)).slice(0, 10).map(a => ({ name: String(a.name || "attachment.pdf"), url: a.url })) };
    chrome.runtime.sendMessage({ type: "wq-run", job });
  }
  // «مزامنة الآن» من هذا الجهاز (يقرأ وثيقة بجلسة الموظف ويرسل الكتب بجلسة «إنجاز»)
  if (e.data?.type === "jaliyat-wq-sync" && e.data.job && typeof e.data.job === "object") {
    const j = e.data.job;
    chrome.runtime.sendMessage({ type: "wq-sync", job: { id: String(j.id), url: String(j.url || ""), token: String(j.token || ""), anon: String(j.anon || ""), since: String(j.since || ""), max: +j.max || 300, att_ids: Array.isArray(j.att_ids) ? j.att_ids.map(String).filter(x => /^\d+$/.test(x)).slice(0, 80) : [] } },
      r => { if (!r?.ok) window.postMessage({ type: "jaliyat-wq-sync-status", id: String(j.id), state: "failed", error: r?.busy ? "مزامنة أخرى جارية على هذا الجهاز، انتظر اكتمالها" : "لم تستجب إضافة الجسر" }, location.origin); });
  }
  // 3.0.1: فتح وثيقة من الخلفية (مسار داخل وثيقة فقط)، وإشعار الدخول الجديد في «إنجاز» يرفع إيقاف الجدولة
  if (e.data?.type === "jaliyat-wq-open" && typeof e.data.path === "string") chrome.runtime.sendMessage({ type: "wq-open", path: e.data.path.slice(0, 300) });
  if (e.data?.type === "jaliyat-signed-in") chrome.runtime.sendMessage({ type: "wq-signed-in" });
  // رد «إنجاز» على سؤال الجدولة: الجلسة للدورة الحالية فقط (لا تُخزَّن)، والجدولة وآخر مزامنة
  if (e.data?.type === "jaliyat-auth" && AUTHQ.has(e.data.n)) { const d = e.data, f = AUTHQ.get(d.n); AUTHQ.delete(d.n);
    f(d.none ? null : { token: String(d.token || ""), anon: String(d.anon || ""), dev: String(d.dev || ""), since: String(d.since || ""), last: String(d.last || ""),
      sched: d.sched && typeof d.sched === "object" ? JSON.parse(JSON.stringify(d.sched)) : null }); }
});
const AUTHQ = new Map();
chrome.runtime.onMessage.addListener((m, _s, reply) => {
  if (m?.type === "auth-req") { const n = [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, "0")).join("");
    const t = setTimeout(() => { if (AUTHQ.delete(n)) reply(null); }, 5000); AUTHQ.set(n, v => { clearTimeout(t); reply(v); });
    window.postMessage({ type: "jaliyat-auth-req", n, state: m.state === "login" ? "login" : "ok" }, location.origin); return true; }
  if (m?.type === "wq-status") window.postMessage({ ...m, type: "jaliyat-wq-status" }, location.origin); // النوع بعد النشر: m.type ("wq-status") كان يطغى عليه فلا تصل الحالة لـ«إنجاز» (خلل حتى 2.9)
  if (m?.type === "wq-sync-status") window.postMessage({ ...m, type: "jaliyat-wq-sync-status" }, location.origin);
});
// v3.0.1 (كقيود 3.0.0): بلا تعديل ترويسات ولا تضمين، أضيق صلاحيات، تجهيز الكتب دون إرسال آلي، طلبات موقّعة دائمًا، فحص المرفقات بمحتواها
document.documentElement.dataset.copilotBridgeV = "3.0.2";
document.documentElement.dataset.copilotBridgeSched = "1"; // 3.0.1: جدولة ذاتية وطابور مرفقات وفتح وثيقة من الخلفية
