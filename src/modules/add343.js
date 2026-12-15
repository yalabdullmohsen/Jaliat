/* add343 (v356، طلب يوسف 15/12/2026):
   1) زر «حذف» بأيقونة سلة بجانب «فتح» و«نسخ كتاب التجديد» و«لا يرغب بالتجديد» و«تم طلب التجديد»،
      في «طلبات البوابة» وفي «تذكيرات المنسقين». ضغطتان للتأكيد. يحذف البند من القائمة فقط (للموظفين)؛
      لا يحذف كتابًا ولا موافقة ولا رد المنسق، ويُسجَّل في السجل الداخلي نفسه (من حذف ومتى) فيمكن الرجوع إليه.
   2) سطر يوضح مصدر كل بند: هل المنسق أرسل طلب التجديد بنفسه من البوابة، أم هو تذكير من القسم لأن الموافقة تنتهي. */
const RN343_TRASH = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>`;
const rn343Btn = (key, comm) => `<button type="button" class="btn btn-ghost rn343-del" data-rndel="${esc(key)}" data-rndelc="${esc(comm || "")}" title="حذف من القائمة" aria-label="حذف من القائمة">${RN343_TRASH}<span>حذف</span></button>`;
const rn343Day = s => s ? fmt(String(s).slice(0, 10)) : "";
/* مصدر البند: «المنسق طلب» أو «تذكير من القسم» */
function rn343Src(no, reqRow){
  if (reqRow) return { yes:true, t:`المنسق أرسل طلب التجديد من البوابة${reqRow.created_at ? ` بتاريخ ${rn343Day(reqRow.created_at)}` : ""}` };
  const a = S.renewAns?.get(no);
  if (a?.answer === "نعم") { const who = /^سجّله الموظف/.test(a.note || "") ? "سجّله الموظف نيابة عن المنسق" : "المنسق أرسل طلب التجديد بنفسه من البوابة";
    return { yes:true, t:`${who}${a.at ? ` بتاريخ ${rn343Day(a.at)}` : ""}` }; }
  return { yes:false, t:"تذكير من القسم لأن الموافقة تنتهي، والمنسق لم يرسل طلب تجديد بعد" };
}
const rn343Line = s => `<span class="rn343-src ${s.yes ? "yes" : "sug"}">${s.yes ? "طلب من المنسق" : "اقتراح منا"}: ${esc(s.t)}</span>`;
async function rn343Mark(key, comm){
  const marks = { ...RRM.marks, [key]:{ at:new Date().toISOString(), by:S.me?.id || null, comm:comm || "", kind:"حذف من القائمة" } };
  await T.put("notes", RRM_ID, { title:"سجل داخلي: تم طلب التجديد (للموظفين فقط)", status:"مغلقة", sys:true, marks });
  RRM.marks = marks; S.notes.delete(RRM_ID);
}
/* تذكيرات المنسقين */
{ const _card = rtCard; rtCard = function(kind, x){ let h = _card(kind, x); if (kind === "update" || !x.d) return h;
  h = h.replace(/(<div class="rt-t">[\s\S]*?<\/div>)/, m => m + rn343Line(rn343Src(x.d.no)));
  if (S.canWrite) h = h.replace(/<div class="rt-more">/, m => m + rn343Btn("doc:" + x.d.no, x.d.comm));
  return h; }; }
/* طلبات البوابة */
hookOn("afterRender:chain", function(){
  document.querySelectorAll('[data-pin^="renew|"],[data-pin^="request|"]').forEach(el => { const [k, id] = el.dataset.pin.split("|"), key = rrmKey(k, id); if (!key) return;
    const row = el.closest(".pin-r"); if (!row) return;
    if (!row.querySelector(".rn343-src")) { const r = k === "request" ? (S.reqs || []).find(x => x.id === id) : null;
      row.querySelector(".pv-n .s")?.insertAdjacentHTML("afterend", rn343Line(rn343Src(k === "renew" ? id : "", r))); }
    const box = el.parentElement; if (!box || box.querySelector("[data-rndel]") || !S.canWrite) return;
    box.insertAdjacentHTML("beforeend", rn343Btn(key, (S.pin || []).find(x => x.k === k && String(x.id) === id)?.comm || "")); });
}, "add343:rndel");
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-rndel]"); if (!t) return; ev.stopImmediatePropagation(); ev.preventDefault();
  const lab = t.querySelector("span");
  if (!t.dataset.armed) { t.dataset.armed = "1"; lab.textContent = "اضغط مرة ثانية للحذف"; t.classList.add("rt-arm"); setTimeout(() => { if (t.isConnected && !t.disabled) { delete t.dataset.armed; lab.textContent = "حذف"; t.classList.remove("rt-arm"); } }, 4000); return; }
  t.disabled = true; const key = t.dataset.rndel;
  try { await rn343Mark(key, t.dataset.rndelc); } catch (e) { t.disabled = false; return writeFail(e); }
  t.closest(".pin-r")?.remove(); t.closest(".rt-c")?.remove();
  if (S.pin) { S.pin = S.pin.filter(x => rrmKey(x.k, String(x.id)) !== key); if (typeof pinBadge === "function") pinBadge(); }
  toast("حُذف من القائمة (الكتاب والموافقة لم يُحذفا)"); if ($("#drawer").hidden) render(); }, true);
