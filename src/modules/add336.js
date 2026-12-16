/* v341 (طلب يوسف 14/12/2026): «✓ تم عمل اللازم» مباشرة من قائمة «طلبات المنسقين» و«صندوق البوابة» بلا فتح الطلب.
   طلب يحتاج موافقة (جديد، تجديد، نشاط غير مسجل، استبدال خطيب) → «بانتظار الموافقة» والمنسق يرى «جارٍ اتخاذ اللازم، بانتظار الموافقة».
   غيره → «معتمد» والمنسق يرى «تم». حجز القاعات له قراره الخاص فلا يظهر عليه. ضغطتان للتأكيد. */
const rqDqOk = r => r && S.canWrite && !r.data?.done && !r.data?.edit /* v384: له بطاقة اعتماد تطبّقه */ && r.data?.kind !== "إيقاف" && (r.data?.kind || "جديد") !== "حجز قاعة" && !["معتمد", "مرفوض", "مكتمل", "ملغى", "بانتظار الموافقة"].includes(r.status);
const rqDqBtn = r => `<span class="rq-dq" role="button" tabindex="0" data-rqdq="${esc(r.id)}">✓ تم عمل اللازم</span>`;
{ const _v = vInbox; vInbox = function(){ let h = _v(); for (const r of S.reqs) if (rqDqOk(r)) h = h.replace(`data-rq="${r.id}"><div class="rq-h">`, `data-rq="${r.id}"><div class="rq-h">${rqDqBtn(r)}`); return h; }; }
hookOn("afterRender:chain", function(){ document.querySelectorAll('[data-pin^="request|"]').forEach(b => { const row = b.closest(".pin-r"); if (!row || row.querySelector(".rq-dq")) return;
  const r = S.reqs.find(x => x.id === b.dataset.pin.split("|")[1]); if (rqDqOk(r)) row.insertAdjacentHTML("beforeend", rqDqBtn(r)); }); }, "add336:pin");
async function rqDoneQuick(id, el){ const r = S.reqs.find(x => x.id === id); if (!rqDqOk(r)) return;
  const k = r.data?.kind || "جديد", wait = RQ_NEEDS_OK.has(k), now = new Date().toISOString();
  const data = { ...r.data, done:{ at:now, by:S.me.id }, ack:r.data?.ack || { at:now, by:S.me.id, via:"done" } };
  if (!String(data.reply || "").trim()) data.reply = wait ? "تم اتخاذ اللازم ورُفع طلبكم للموافقة، وسيصلكم إشعار عند صدورها." : "تم عمل اللازم لطلبكم، وجزاكم الله خيرًا.";
  const status = wait ? "بانتظار الموافقة" : "معتمد";
  const { error } = await sb.from("requests").update({ data, status, updated_at:now }).eq("id", id); if (error) { el.removeAttribute("aria-disabled"); return writeFail(error); }
  Object.assign(r, { data, status }); toast(wait ? "✓ وصل المنسق: جارٍ اتخاذ اللازم، بانتظار الموافقة" : "✓ أُغلق الطلب وأُبلغ المنسق"); if ($("#drawer").hidden) render(); }
const rqDqHit = ev => { const t = ev.target.closest && ev.target.closest("[data-rqdq]"); if (!t) return; ev.preventDefault(); ev.stopPropagation();
  if (t.getAttribute("aria-disabled")) return;
  if (!t.dataset.armed) { t.dataset.armed = "1"; t.textContent = "اضغط مرة ثانية للتأكيد"; t.classList.add("arm"); setTimeout(() => { if (t.isConnected && !t.getAttribute("aria-disabled")) { delete t.dataset.armed; t.textContent = "✓ تم عمل اللازم"; t.classList.remove("arm"); } }, 4000); return; }
  t.setAttribute("aria-disabled", "true"); rqDoneQuick(t.dataset.rqdq, t); };
window.addEventListener("click", rqDqHit, true);
window.addEventListener("keydown", ev => { if ((ev.key === "Enter" || ev.key === " ") && ev.target.closest && ev.target.closest("[data-rqdq]")) rqDqHit(ev); }, true);
