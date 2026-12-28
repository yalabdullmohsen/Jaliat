/* add343 (v356، طلب يوسف 15/12/2026):
   زر «حذف» بأيقونة سلة بجانب «فتح» و«نسخ كتاب التجديد» و«لا يرغب بالتجديد» و«تم طلب التجديد»،
      في «طلبات المنسقين». ضغطتان للتأكيد. يحذف البند من القائمة فقط (للموظفين)؛
      لا يحذف كتابًا ولا موافقة ولا رد المنسق، ويُسجَّل في السجل الداخلي نفسه (من حذف ومتى) فيمكن الرجوع إليه. */
const RN343_TRASH = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>`;
const rn343Btn = (key, comm) => `<button type="button" class="btn btn-ghost rn343-del" data-rndel="${esc(key)}" data-rndelc="${esc(comm || "")}" title="حذف من القائمة" aria-label="حذف من القائمة">${RN343_TRASH}<span>حذف</span></button>`;
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-rndel]"); if (!t) return; ev.stopImmediatePropagation(); ev.preventDefault();
  if (!S.canWrite || t.disabled) return;
  const pin = t.closest(".pin-r")?.dataset.pin;
  if (pin) { const [k,id]=pin.split("|"); if (!pinRenewRow(t,k,id) || rrmKey(k,id)!==t.dataset.rndel) return; }
  else return;
  const lab = t.querySelector("span");
  if (!t.dataset.armed) { t.dataset.armed = "1"; lab.textContent = "اضغط مرة ثانية للحذف"; t.classList.add("rt-arm"); setTimeout(() => { if (t.isConnected && !t.disabled) { delete t.dataset.armed; lab.textContent = "حذف"; t.classList.remove("rt-arm"); } }, 4000); return; }
  t.disabled = true; const key = t.dataset.rndel;
  try { await rrmMark(key, t.dataset.rndelc, "حذف من القائمة"); } catch (e) { t.disabled = false; return writeFail(e); }
  t.closest(".pin-r")?.remove();
  pinBadge();
  toast("حُذف من القائمة (الكتاب والموافقة لم يُحذفا)"); if ($("#drawer").hidden) render(); }, true);
