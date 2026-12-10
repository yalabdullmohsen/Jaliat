/* ================= v285: تعميم النمط على الجداول والنماذج =================
   قاعدة عامة فوق طبقة الجداول المشتركة (add240): في بطاقات الجوال يصير أول عمود نصي عنوان البطاقة،
   والقيم الفارغة («—») لا تُعرض، فتقصر البطاقة وتبرز المعلومة. عرض فقط: وسوم على الخلايا المرسومة، بلا تغيير للبيانات. */
/*TB-PURE*/
const tbEmpty = t => /^[—–\-\s]*$/.test(String(t == null ? "" : t));
/* فهرس عمود العنوان: أول عمود ليس رقمًا تسلسليًا ولا فارغًا */
function tbTitleIdx(cells){ for (let i = 0; i < cells.length; i++) { const t = String(cells[i] == null ? "" : cells[i]).trim(); if (tbEmpty(t) || /^[\d٠-٩]{1,5}$/.test(t)) continue; return i; } return -1; }
/*TB-PURE-END*/
function tbCards(root){ if (!root) return; root.querySelectorAll("table.tx-cards tbody tr:not(.tx-empty)").forEach(tr => { const n = tr.cells.length + ":" + tr.textContent.length; if (tr._tb === n) return; tr._tb = n;
    const cells = [...tr.cells], ti = tbTitleIdx(cells.map(c => c.colSpan > 1 ? "" : c.textContent));
    cells.forEach((c, i) => { c.classList.toggle("tx-title", i === ti); const em = i !== ti && !c.querySelector("button,a,input,select,img,svg") && tbEmpty(c.textContent); if (em) c.setAttribute("data-empty", ""); else c.removeAttribute("data-empty"); }); }); }
function tbRun(){ try { if (matchMedia("(max-width:700px)").matches) { tbCards(document.getElementById("view")); tbCards(document.getElementById("drawer")); } } catch (e) { logErr("tb285", e); } }
hookOn("afterRender", () => setTimeout(tbRun, 60), "add285:tb");
(function(){ let q = 0; const start = () => { for (const id of ["view", "drawer"]) { const el = document.getElementById(id); if (el) new MutationObserver(() => { if (!q) q = setTimeout(() => { q = 0; tbRun(); }, 80); }).observe(el, { childList:true, subtree:true }); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start(); })();
