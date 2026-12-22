/* ================= واتساب القسم: يفتح تطبيق واتساب مباشرة (الصفحة في add180) =================
   v668: حُذف مسار Cloud API المعطّل (محادثات وإعداد وإرسال): لم يُربط رقم قط، والقرار فتح التطبيق مباشرة. */
Object.assign(TITLES, { whatsapp:"واتساب القسم" });
const isTouchDev = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
/* على الجوال زر القائمة يفتح التطبيق بضغطة واحدة */
document.addEventListener("click", ev => { const b = ev.target.closest('#nav [data-nav="whatsapp"], #tabbar [data-nav="whatsapp"]'); if (!b || !isTouchDev()) return; ev.preventDefault(); ev.stopImmediatePropagation(); $("#side")?.classList.remove("open"); location.href = "whatsapp://"; }, true);
/* زر نسخ عام: data-cpy="النص" */
document.addEventListener("click", async ev => { const t = ev.target.closest("[data-cpy]"); if (!t) return; try { await navigator.clipboard.writeText(t.dataset.cpy); toast("نُسخ"); } catch (_) { toast(t.dataset.cpy); } });
