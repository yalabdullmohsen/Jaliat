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
});
chrome.runtime.onMessage.addListener(m => {
  if (m?.type === "wq-status") window.postMessage({ ...m, type: "jaliyat-wq-status" }, location.origin); // النوع بعد النشر: m.type ("wq-status") كان يطغى عليه فلا تصل الحالة لـ«إنجاز» (خلل حتى 2.9)
  if (m?.type === "wq-sync-status") window.postMessage({ ...m, type: "jaliyat-wq-sync-status" }, location.origin);
});
// v3.0.0: بلا تعديل ترويسات ولا تضمين، أضيق صلاحيات، تجهيز الكتب دون إرسال آلي، طلبات موقّعة دائمًا، فحص المرفقات بمحتواها
document.documentElement.dataset.copilotBridgeV = "3.0";
