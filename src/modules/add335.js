/* من لا يريد التجديد (renew_answers = «لا»): رد المنسق من البوابة، أو سجّله الموظف من طلبه الوارد. لا تُعرض موافقته لقرار رئيس القسم */
const rtNo = no => { const a = S.renewAns.get(no) || {}; return a.answer === "لا" && !a.alt; };
hookOn("rtItems", (L, kind) => kind === "update" ? L : L.filter(x => !rtNo(x.d.no)), "add335:rtItems");
/* «طلبات البوابة»: على كل «تجديد موافقة» زر «لا يرغب بالتجديد» (ضغطتان)؛ يسجّل الرد «لا» فيختفي الصف فورًا،
   ولا تظهر الموافقة في التذكيرات ولا عند المنسق. وعلى طلب «تجديد» من البوابة يُغلق الطلب «ملغى» بالسبب نفسه. */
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
  if (no) { const { data, error } = await sb.from("renew_answers").upsert({ doc_no:no, comm, answer:"لا", note, alt:null, at:new Date().toISOString() }).select().single();
    if (error) { t.disabled = false; return toast("تعذّر التسجيل، حاول مرة أخرى"); } S.renewAns.set(no, data); }
  S.pin = (S.pin || []).filter(x => !(x.k === k && String(x.id) === id)); t.closest(".pin-r")?.remove(); if (typeof pinBadge === "function") pinBadge();
  toast("سُجّل: لا يرغب بالتجديد، لن يظهر مرة أخرى"); if ($("#drawer").hidden) render(); });
