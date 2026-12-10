/* ================= v245: تعليق إرسال بيانات إنجاز إلى Microsoft 365 Copilot (قرار المالك 10/12/2026) =================
   v254: أُلغي التعليق العام بقرار المالك (10/12/2026 2:07 ص) باعتماد Microsoft 365 Copilot المؤسسي؛ لكن كل رسالة تمر بحارس الطبقة الوسيطة
   cpGate (add254): لا ملفات (لا sysMarkdown)، ولا نص إلا ما بنته الطبقة الوسيطة أو سؤال قصير مقنّع. غياب الحارس = منع.
   كل نقاط الإرسال إلى إطار Copilot (add7 وadd11) تمر من هنا ولا تُرسل شيئًا حتى يُعتمد مؤسسيًا معالجة بيانات إنجاز فيه.
   فتح Copilot نفسه بلا بيانات يبقى متاحًا؛ البديل: المساعد المحلي (add234). */
const CP_SUSPENDED = false;
function cpSuspended(frame, msg, origin){
  const ok = !CP_SUSPENDED && typeof cpGate === "function" ? cpGate(msg) : null;
  if (ok) return frame?.contentWindow?.postMessage(ok, origin);
  try { toast(CP_SUSPENDED ? "إرسال بيانات إنجاز إلى Copilot معلّق بقرار أمني؛ استخدم «المساعد» المحلي" : "مُنع الإرسال: الملفات والبيانات الكاملة لا تُرسل إلى Copilot إلا عبر «مساعد إنجاز الذكي»"); } catch (e) { /* لا يُسجَّل فشل الإبلاغ نفسه حتى لا يتكرر */ }
  try { if (typeof BR === "object" && BR) BR.busy = false; } catch (e) { logErr("add245:11", e); }
  return false;
}
