/* v341 (طلب يوسف 14/12/2026): «✓ تم استلام الطلب» أو «✓ تم عمل اللازم» مباشرة من قائمة «طلبات المنسقين» بلا فتح الطلب.
   طلب يحتاج موافقة (جديد، تجديد، نشاط غير مسجل، استبدال خطيب) → «بانتظار الموافقة» والمنسق يرى «تم عمل اللازم، بانتظار الموافقة».
   غيره → «مكتمل» والمنسق يرى «تم». حجز القاعات واستبدال الخطيب لهما قرارهما الخاص فلا يظهر عليهما. ضغطتان للتأكيد. */
const rqDqOk = r => r && S.canWrite && !r.data?.done && !r.data?.edit /* v384: له بطاقة اعتماد تطبّقه */ && r.data?.kind !== "إيقاف" && !rq5Inq(r) /* الاستفسار يُغلق بالرد عليه */ && !["حجز قاعة", "استبدال خطيب"].includes(r.data?.kind || "جديد") /* 21/12/2026: الاستبدال قراره «اعتماد الاستبدال» أو «رفض الطلب» داخل الطلب */ && !["معتمد", "مرفوض", "مكتمل", "ملغى", "بانتظار الموافقة"].includes(r.status);
/* ما يحتاج موافقة: استلمه القسم ورفعه للإدارة فينتقل إلى «بانتظار الموافقة». وغيره يُنجز ويُغلق */
const rqDqTx = r => RQ_NEEDS_OK.has(r?.data?.kind || "جديد") ? "✓ تم استلام الطلب" : "✓ تم عمل اللازم";
const rqDqBtn = r => `<span class="rq-dq" role="button" tabindex="0" data-rqdq="${esc(r.id)}">${esc(rqDqTx(r))}</span>`;
async function rqDoneQuick(id, el){ const r = S.reqs.find(x => x.id === id); if (!rqDqOk(r)) return;
  const k = r.data?.kind || "جديد", wait = RQ_NEEDS_OK.has(k), now = new Date().toISOString();
  const data = { ...r.data, done:{ at:now, by:S.me.id }, ack:r.data?.ack || { at:now, by:S.me.id, via:"done" } };
  if (!String(data.reply || "").trim()) data.reply = wait ? "تم اتخاذ اللازم ورُفع طلبكم للموافقة، وسيصلكم إشعار عند صدورها." : "تم عمل اللازم لطلبكم، بارك الله فيكم.";
  const status = wait ? "بانتظار الموافقة" : "مكتمل";
  if (!(await rqPatch(r, data, status))) return el.removeAttribute("aria-disabled");
  toast(wait ? "✓ تم استلام الطلب، وانتقل إلى «بانتظار الموافقة»" : "✓ أُغلق الطلب وأُبلغ المنسق"); if ($("#drawer").hidden) render(); }
const rqDqHit = ev => { const t = ev.target.closest && ev.target.closest("[data-rqdq]"); if (!t) return; ev.preventDefault(); ev.stopPropagation();
  if (t.getAttribute("aria-disabled")) return;
  if (!t.dataset.armed) { t.dataset.armed = "1"; t.textContent = "اضغط مرة ثانية للتأكيد"; t.classList.add("arm"); setTimeout(() => { if (t.isConnected && !t.getAttribute("aria-disabled")) { delete t.dataset.armed; t.textContent = rqDqTx(S.reqs.find(x => x.id === t.dataset.rqdq)); t.classList.remove("arm"); } }, 4000); return; }
  t.setAttribute("aria-disabled", "true"); rqDoneQuick(t.dataset.rqdq, t); };
window.addEventListener("click", rqDqHit, true);
window.addEventListener("keydown", ev => { if ((ev.key === "Enter" || ev.key === " ") && ev.target.closest && ev.target.closest("[data-rqdq]")) rqDqHit(ev); }, true);
