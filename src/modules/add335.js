/* v340 (طلب يوسف 14/12/2026): «تذكيرات المنسقين»: زر «لا يريد التجديد» يسجّل أن المنسق لا يريد التجديد (renew_answers = «لا»)،
   فتختفي الموافقة من «تنتهي قريبًا» و«انتهت» ولا يُذكَّر بها. وما رد عليه المنسق نفسه بـ«لا» من البوابة يختفي كذلك.
   تظهر في قسم «لن تُجدَّد» أسفل الصفحة مع «تراجع» بتأكيد. */
const rtNo = no => (S.renewAns.get(no) || {}).answer === "لا";
{ const _items = rtItems; rtItems = function(kind){ const L = _items(kind); return kind === "update" ? L : L.filter(x => !rtNo(x.d.no)); }; }
{ const _card = rtCard; rtCard = function(kind, x){ const h = _card(kind, x); if (kind === "update") return h;
  const b = `<button type="button" class="btn btn-ghost rt-no" data-rtno="${esc(x.d.no)}">لا يرغب بالتجديد</button>`;
  return h.replace(/<div class="rt-more">/, m => m + b); }; }
{ const _v = vRenew; vRenew = function(){ const h = _v(), tab = S.rtTab === "expired" ? "expired" : S.rtTab === "soon" ? "soon" : ""; if (!tab) return h;
  const from = addDays(TODAY, -90), docBy = new Map(S.docs.map(d => [d.no, d]));
  const L = [...S.renewAns.values()].filter(r => r.answer === "لا" && docBy.get(r.doc_no)?.end >= from).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  if (!L.length) return h;
  const rows = L.map(r => { const d = docBy.get(r.doc_no); return `<div class="rt-nr"><div><b>${esc(r.comm || d.comm || "—")}</b><span>موافقة <bdi dir="ltr">${esc(r.doc_no)}</bdi> · ${d.end < TODAY ? "انتهت" : "تنتهي"} ${fmt(d.end)}</span>${r.note ? `<small>${esc(String(r.note).split("\n")[0])}</small>` : ""}</div><button type="button" class="btn btn-ghost" data-rtundo="${esc(r.doc_no)}">تراجع</button></div>`; }).join("");
  return h + `<details class="rt-nolist"><summary>لن تُجدَّد (${L.length}) · لا تذكير لها</summary>${rows}</details>`; }; }
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("button[data-rtno],button[data-rtundo]"); if (!t || S.view !== "renew") return; /* v352: الزر فقط (البطاقة تحمل data-rtno أيضًا) */
  if (!t.dataset.armed) { t.dataset.armed = "1"; t.dataset.txt = t.textContent; t.textContent = "اضغط مرة ثانية للتأكيد"; t.classList.add("rt-arm"); setTimeout(() => { if (t.isConnected) { delete t.dataset.armed; t.textContent = t.dataset.txt; t.classList.remove("rt-arm"); } }, 4000); return; }
  t.disabled = true;
  if (t.dataset.rtno) { const no = t.dataset.rtno, d = S.docs.find(x => x.no === no) || {};
    const row = { doc_no:no, comm:d.comm || "", answer:"لا", note:`سجّله الموظف ${pname(S.me.id) || ""}: المنسق لا يرغب بالتجديد`, at:new Date().toISOString() };
    const { data, error } = await sb.from("renew_answers").upsert(row).select().single();
    if (error) { t.disabled = false; return toast("تعذّر التسجيل، حاول مرة أخرى"); }
    S.renewAns.set(no, data); toast("سُجّل: لا يرغب بالتجديد، لن تظهر في التذكيرات"); }
  else { const no = t.dataset.rtundo, { error } = await sb.from("renew_answers").delete().eq("doc_no", no);
    if (error) { t.disabled = false; return toast("تعذّر التراجع"); } S.renewAns.delete(no); toast("أُعيدت إلى التذكيرات"); }
  if ($("#drawer").hidden) render(); });
/* «طلبات البوابة»: على كل «تجديد موافقة» زر «لا يرغب بالتجديد» (ضغطتان)؛ يسجّل الرد «لا» فيختفي الصف فورًا،
   ولا تظهر الموافقة في التذكيرات ولا عند المنسق. وعلى طلب «تجديد» من البوابة يُغلق الطلب «ملغى» بالسبب نفسه. */
hookOn("afterRender:chain", function(){
  const view=pinRenewView();
  pinRenewButtons().forEach(el => { const box = el.parentElement; if (!box || box.querySelector("[data-pinno]")) return;
    const [k, id] = el.dataset.pin.split("|"); if (!S.canWrite || !pinRenewRow(el,k,id,view)) return;
    box.insertAdjacentHTML("beforeend", `<button type="button" class="btn btn-ghost rt-no" data-pinno="${esc(k)}|${esc(id)}">لا يرغب بالتجديد</button>`); }); }, "add335:pinno");
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-pinno]"); if (!t || t.disabled || !S.canWrite) return;
  const [k,id]=t.dataset.pinno.split("|"), scope=pinRenewRow(t,k,id); if(!scope)return;
  if (!t.dataset.armed) { t.dataset.armed = "1"; t.textContent = "اضغط مرة ثانية للتأكيد"; t.classList.add("rt-arm"); setTimeout(() => { if (t.isConnected && !t.disabled) { delete t.dataset.armed; t.textContent = "لا يرغب بالتجديد"; t.classList.remove("rt-arm"); } }, 4000); return; }
  t.disabled = true; const note = `سجّله الموظف ${pname(S.me.id) || ""}: المنسق لا يرغب بالتجديد`;
  let no = id, comm = "";
  if (k === "request") { const r = scope.request; no = r.data?.renew_of || r.data?.doc || ""; comm = r.data?.comm || "";
    const data = { ...r.data, reply:"تم إلغاء طلب التجديد بناءً على رغبتكم بعدم التجديد." };
    const result = await sb.from("requests").update({ status:"ملغى", data, updated_at:new Date().toISOString() }).eq("id", id).eq("data->>kind","تجديد").eq("status",r.status).select("id").maybeSingle();
    if (result.error) { t.disabled = false; return writeFail(result.error); }
    if (!result.data) { t.disabled = false; return toast("تغيّر الطلب؛ حدّث القائمة وأعد المحاولة."); }
    Object.assign(r, { status:"ملغى", data }); }
  else comm = scope.item.comm || "";
  if (no) { const { data, error } = await sb.from("renew_answers").upsert({ doc_no:no, comm, answer:"لا", note, at:new Date().toISOString() }).select().single();
    if (error) { t.disabled = false; return toast("تعذّر التسجيل، حاول مرة أخرى"); } S.renewAns.set(no, data); }
  S.pin = (S.pin || []).filter(x => !(x.k === k && String(x.id) === id)); t.closest(".pin-r")?.remove(); if (typeof pinBadge === "function") pinBadge();
  toast("سُجّل: لا يرغب بالتجديد، لن يظهر مرة أخرى"); });
