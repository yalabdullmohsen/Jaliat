// Runs on the Jaliyat system: tells the page the bridge is installed and enables Copilot framing for this tab.
// v2.0: the system can send updated settings (extra Microsoft hosts) without reinstalling the bridge.
document.documentElement.dataset.copilotBridge = "1";
document.documentElement.dataset.copilotBridgeV = "2.3";
const register = hosts => chrome.runtime.sendMessage({ type: "jaliyat-register", hosts }, r => { document.documentElement.dataset.copilotBridge = r?.ok ? "ready" : "1"; });
register([]);
window.addEventListener("message", e => {
  if (e.source !== window || e.origin !== location.origin) return;
  if (e.data?.type === "jaliyat-bridge-hosts" && Array.isArray(e.data.hosts)) register(e.data.hosts.filter(h => typeof h === "string").slice(0, 30));
});
// v2.5: جسر بين «إنجاز» وإضافة وثيقة (كتب بلا حسابات: تعمل بجلسة الموظف في وثيقة)
// v2.9: المرفقات روابط موقّعة من مشروع «إنجاز» وحده
const SIGNED = "https://nybuospfwbbtejvjivhd.supabase.co/storage/v1/object/sign/";
document.documentElement.dataset.copilotBridgeV = "2.5";
window.addEventListener("message", e => {
  if (e.source !== window || e.origin !== location.origin) return;
  if (e.data?.type === "jaliyat-wq-run" && e.data.job && typeof e.data.job === "object") {
    const j = e.data.job, job = { id: String(j.id), mode: j.mode === "send" ? "send" : "draft", draftFor: String(j.draftFor || ""), to: String(j.to || ""), subj: String(j.subj || ""), note: String(j.note || ""), html: String(j.html || ""), visa: String(j.visa || "لعمل اللازم"), dry: !!j.dry,
      attach: (Array.isArray(j.attach) ? j.attach : []).filter(a => a && typeof a.url === "string" && a.url.startsWith(SIGNED)).slice(0, 10).map(a => ({ name: String(a.name || "attachment.pdf"), url: a.url })) };
    chrome.runtime.sendMessage({ type: "wq-run", job });
  }
});
chrome.runtime.onMessage.addListener(m => { if (m?.type === "wq-status") window.postMessage({ type: "jaliyat-wq-status", ...m }, location.origin); });
// v2.6 (JL-SYNC-2): «مزامنة الآن» من هذا الجهاز (يقرأ وثيقة بجلسة الموظف ويرسل الكتب بجلسة «إنجاز»)
document.documentElement.dataset.copilotBridgeV = "2.6";
window.addEventListener("message", e => {
  if (e.source !== window || e.origin !== location.origin) return;
  if (e.data?.type === "jaliyat-wq-sync" && e.data.job && typeof e.data.job === "object") {
    const j = e.data.job;
    chrome.runtime.sendMessage({ type: "wq-sync", job: { id: String(j.id), url: String(j.url || ""), token: String(j.token || ""), anon: String(j.anon || ""), since: String(j.since || ""), max: +j.max || 300, att_ids: Array.isArray(j.att_ids) ? j.att_ids.map(String).filter(x => /^\d+$/.test(x)).slice(0, 80) : [] } },
      r => { if (!r?.ok) window.postMessage({ type: "jaliyat-wq-sync-status", id: String(j.id), state: "failed", error: r?.busy ? "مزامنة أخرى جارية على هذا الجهاز، انتظر اكتمالها" : "لم تستجب إضافة الجسر" }, location.origin); });
  }
});
chrome.runtime.onMessage.addListener(m => { if (m?.type === "wq-sync-status") window.postMessage({ type: "jaliyat-wq-sync-status", ...m }, location.origin); });
// v2.8 (B12): طلبات watheqa-ingest تحمل طابعًا ورقمًا فريدًا (حماية الإعادة على الخادم)
// v2.9: مراجعة الأمان والاستقرار (أضيق صلاحيات، منع تكرار الكتب والمزامنة، استئناف بعد الانقطاع، حماية المرفقات)
document.documentElement.dataset.copilotBridgeV = "2.9";
