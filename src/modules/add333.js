/* ================= v334: «تم اتخاذ اللازم» ظاهر للموظفين مع اسم من أنجزه (طلب يوسف 14/12/2026) =================
   حتى لا يتكرر العمل على طلب واحد: على كل طلب أُنجز ما يلزمه (كُتب كتابه) شارة «✓ تم اتخاذ اللازم: فلان، متى»
   في «طلبات المنسقين» وفي «صندوق البوابة» وداخل الطلب نفسه. المصدر data.done {at, by} الذي يكتبه زر «تم عمل اللازم». */
const rqDoneTx = r => { const d = r?.data?.done; return d ? `✓ تم اتخاذ اللازم: ${whoName(d.by) || "موظف"}، ${fmtTime(d.at)}` : ""; };
const _vInbox333 = vInbox;
vInbox = function(){ let h = _vInbox333(); for (const r of S.reqs) { const t = rqDoneTx(r); if (!t) continue;
    h = h.replace(`data-rq="${r.id}"><div class="rq-h">`, `data-rq="${r.id}"><div class="rq-h"><span class="chip ok rq-dn" title="${esc(t)}">${esc(t)}</span>`); }
  return h; };
/* صندوق البوابة: الشارة تحت الطلب */
hookOn("afterRender:chain", function(){ document.querySelectorAll('[data-pin^="request|"]').forEach(b => { const row = b.closest(".pin-r"); if (!row || row.querySelector(".rq-dn")) return;
  const r = S.reqs.find(x => x.id === b.dataset.pin.split("|")[1]), t = rqDoneTx(r); if (!t) return;
  row.querySelector(".pv-n")?.insertAdjacentHTML("beforeend", `<span class="chip ok rq-dn">${esc(t)}</span>`); }); }, "add333:pin");
/* داخل الطلب: من أنجزه ومتى */
const _reqForm333 = reqForm;
reqForm = async function(id){ await _reqForm333(id); const r = S.reqs.find(x => x.id === id), t = rqDoneTx(r); if (!t || S.form?.id !== id) return;
  const box = document.querySelector(".drawer-b .rq-done b"); if (box) box.textContent = t + (r.status === "بانتظار الموافقة" ? "، بانتظار الموافقة" : "");
  else document.querySelector(".drawer-b .rqd")?.insertAdjacentHTML("afterend", `<div class="check rq-done"><b>${esc(t)}</b></div>`); };
