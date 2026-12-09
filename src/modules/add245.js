/* ================= v245: تعليق إرسال بيانات إنجاز إلى Microsoft 365 Copilot (قرار المالك 10/12/2026) =================
   كل نقاط الإرسال إلى إطار Copilot (add7 وadd11) تمر من هنا ولا تُرسل شيئًا حتى يُعتمد مؤسسيًا معالجة بيانات إنجاز فيه.
   فتح Copilot نفسه بلا بيانات يبقى متاحًا؛ البديل: المساعد المحلي (add234). */
const CP_SUSPENDED = true;
function cpSuspended(frame, msg, origin){
  if (!CP_SUSPENDED) return frame?.contentWindow?.postMessage(msg, origin);
  try { toast("إرسال بيانات إنجاز إلى Copilot معلّق بقرار أمني؛ استخدم «المساعد» المحلي"); } catch(e){}
  try { if (typeof BR === "object" && BR) BR.busy = false; } catch(e){}
  return false;
}
