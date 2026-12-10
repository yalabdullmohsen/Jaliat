/* ================= v311: جسر إنجاز 3.0 — Copilot وواتساب في تبويب مستقل بالرابط الرسمي (مراجعة المالك للجسر، 10/12/2026) =================
   الجسر 3.0 لا يعدّل أي ترويسة حماية (CSP وX-Frame-Options) ولا يضمّن خدمات Microsoft أو WhatsApp، فكل إطار iframe لهما يُستبدل هنا:
   - Copilot: السؤال يمر بحارس الطبقة الوسيطة نفسه (cpGate، add254: لا ملفات ولا بيانات كاملة)، يُنسخ للحافظة، ويُفتح
     https://m365.cloud.microsoft/chat/ في تبويب مستقل ليلصقه الموظف. الرد يُقرأ هناك؛ التنفيذ التلقائي لأوامر Copilot داخل «إنجاز»
     كان يعتمد على الإطار فتوقف (المساعد المحلي ومساعد Copilot الرسمي عبر Graph في add254 باقيان).
   - واتساب: لا إطار web.whatsapp.com؛ الأزرار تفتح التطبيق (add180) أو واتساب ويب في تبويب مستقل.
   - الكتب إلى وثيقة: الجسر يجهّز النموذج فقط، والحفظ أو الإرسال بضغطة الموظف داخل وثيقة (add68).
   - «مزامنة الآن»: عقد إيجار على الخادم (B15-bridge) بمعرّف هذا الجهاز، فلا يلتقطها جهازان (add161). */
const CP_URL = "https://m365.cloud.microsoft/chat/";
const devId311 = () => { let d = LS.get("wq-dev", ""); if (!/^[a-z0-9]{16,40}$/.test(d)) { d = [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, "0")).join(""); LS.set("wq-dev", d); } return d; };
function cpTab311(text){
  const msg = { type:"jaliyat-ask", text:String(text || "") };
  const ok = msg.text && typeof cpGate === "function" ? cpGate(msg) : null;
  const w = window.open(CP_URL, "enjaz-copilot");                        /* تبويب واحد مسمّى يُعاد استعماله */
  if (w) { try { w.opener = null; } catch (e) { logErr("add311:op", e); } }
  if (!msg.text) return;
  if (!ok) { toast("لم يُنسخ السؤال: الملفات والبيانات الكاملة لا تُرسل إلى Copilot. اكتب سؤالًا قصيرًا"); return; }
  cpCopy(ok.text).then(() => toast("نُسخ سؤالك، الصقه في Copilot في التبويب الذي فُتح"), e => { logErr("add311:cp", e); toast("افتح Copilot والصق سؤالك فيه"); });
}
/* نقاط الإرسال القديمة إلى الإطار (add7/add11/add80) تمر من هنا: لا إطار، بل تبويب مستقل */
brPost = function(m){ if (m && typeof m === "object") cpTab311(m.text || ""); };
brPump = function(){};
brPrime = function(){ BR.primed = true; };
brSend = function(q, withData){ q = String(q || "").trim(); if (!q) return toast("اكتب سؤالك أولًا"); void withData; cpTab311(q); const qi = $("#br-q"); if (qi) qi.value = ""; };
function vCopilotTab311(){
  return `<div class="cp cp-tab311"><div class="panel"><div class="panel-b" style="display:grid;gap:12px">
    <span class="cp-badge">${icon("i-spark", 16)} Microsoft 365 Copilot</span>
    <span class="s">يفتح Copilot في تبويب مستقل بحسابك في الوزارة (الرابط الرسمي). اكتب سؤالك هنا فيُنسخ لتلصقه هناك، أو افتح Copilot مباشرة.</span>
    <textarea class="f" id="br-q" rows="3" placeholder="اكتب سؤالك… يُنسخ ويُفتح Copilot في تبويب مستقل"></textarea>
    <div class="br-acts"><button class="btn btn-primary" id="br-go" type="button">${icon("i-spark")} اسأل Copilot في تبويب مستقل</button>
      <button class="btn" type="button" data-cptab311>فتح Copilot</button></div>
    <div class="cp-chips">${(typeof CP_PROMPTS !== "undefined" ? CP_PROMPTS : []).map((p, i) => `<button type="button" data-brp="${i}">${esc(p[0])}</button>`).join("")}</div>
    <span class="hint">لا يُعرض Copilot داخل «إنجاز»: Microsoft تمنع عرضه داخل موقع آخر، والجسر لا يتجاوز هذا المنع.</span>
  </div></div></div>`;
}
const _vCopilot311 = vCopilot;
vCopilot = function(){ const h = _vCopilot311(); return /<iframe[^>]+(?:m365\.cloud\.microsoft|cp-frame)/.test(h) ? vCopilotTab311() : h; };
document.addEventListener("click", ev => { if (ev.target.closest("[data-cptab311]")) { ev.preventDefault(); cpTab311(""); } });
/* واتساب: لا إطار أبدًا */
waEmbed = function(){ $("#wa-embed")?.remove(); document.body.classList.remove("wa-on"); };
hookOn("afterRender:chain", function(v){ try { if ($("#wa-embed")) waEmbed(false); } catch (e) { logErr("add311:wa", e); } }, "add311:ar1");
