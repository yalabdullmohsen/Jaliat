/* ================= v209 (طلب يوسف 09/12/2026): نافذة خانة الجمعة أكبر وأوضح.
   كانت نافذة صغيرة (300px) بجانب الخانة تقطع الأسماء والخيارات ولا تُظهر الملاحظات.
   صارت نافذة وسط الشاشة بخلفية معتمة: رأس فيه المسجد والجمعة والجالية، وحالة التسجيل الحالي وملاحظته،
   والخطيب المؤقت لفترة أو الاستبدال إن وُجدا مع سببهما، ثم الخيارات بأسماء كاملة، وبحث الخطيب المؤقت بمساحة أوسع. */
const _srPop209 = srPop;
srPop = function(btn){ _srPop209(btn); const p = SR.pop; if (!p) return;
  const key = p.dataset.key, [fri, khId] = key.split("|"), k = S.khatibs.get(khId) || {}, r = SR.rows.get(key);
  const kt = typeof ktActive === "function" ? ktActive(khId, fri) : null, sw = KS?.swaps?.get?.(key);
  const notes = [];
  if (r) notes.push(`<div class="srp-n"><b>${srPendingReward(r) ? "بيانات مقترحة؛ بانتظار تأكيد الموظف:" : "المسجَّل في سجل الخطب:"}</b> ${esc(WHO[r.who]?.[0] || "")}${r.name ? " · " + esc(r.name) : ""}${r.note ? `<br><span>${esc(r.note)}</span>` : ""}</div>`);
  if (kt) notes.push(`<div class="srp-n t1"><b>مقترح من جدول الخطيب المؤقت:</b> ${esc(kt.name)} من ${fmt(kt.d_from)} إلى ${fmt(kt.d_to)}${kt.note ? `<br><span>${esc(kt.note)}</span>` : ""}</div>`);
  if (sw) notes.push(`<div class="srp-n gold"><b>مقترح من جدول الاستبدال:</b> ${esc(sw.sub_name || "بلا بديل بعد")} بدل ${esc(sw.orig_name || "")}${sw.reason ? ` · ${esc(sw.reason)}` : ""}${sw.note ? `<br><span>${esc(sw.note)}</span>` : ""}</div>`);
  const head = p.querySelector(":scope > b"); if (head) head.outerHTML = `<div class="srp-h"><div><b>${esc(k.mosque || "")}</b><span>الجمعة ${fmt(fri)}${k.comm ? " · " + esc(k.comm) : ""}${k.area ? " · " + esc(k.area) : ""}</span></div><button type="button" class="srp-x" data-srpx aria-label="إغلاق">×</button></div>${notes.join("")}${sw || kt ? '<div class="s">المقترح لا يثبت الإلقاء ولا يُغيّر المكافأة. سجّل من خطب بعد التحقق.</div>' : ""}`;
  /* (طلب يوسف 09/12/2026) «خطيب مؤقت وملاحظات» من السجل والمكافآت نفسه، مثل جدول الخطباء */
  if (S.canWrite && typeof ktForm === "function") p.querySelector(".srp-h")?.insertAdjacentHTML("afterend", `<button type="button" class="srp-kt" data-srpkt="${esc(khId)}" data-fri="${fri}">${KT_ICON}<span><b>خطيب مؤقت وملاحظات</b><small>${kt ? `ساري: ${esc(kt.name)} حتى ${fmt(kt.d_to)}` : "حدّد خطيبًا مؤقتًا لفترة ليظهر كمقترح فقط"}</small></span></button>`);
  const bak = p.querySelector('[data-srw="bak"]'); if (bak && kdbNone(k.bak)) bak.disabled = true;
  p.classList.add("srp-lg"); p.style.top = ""; p.style.left = "";
  let ov = document.getElementById("srp-ov"); if (!ov) { ov = document.createElement("div"); ov.id = "srp-ov"; document.body.appendChild(ov); }
  ov.hidden = false; setTimeout(() => p.querySelector("#sr-oq")?.focus({ preventScroll:true }), 50); };
const _srPopClose209 = srPopClose;
srPopClose = function(){ _srPopClose209(); const ov = document.getElementById("srp-ov"); if (ov) ov.hidden = true; };
document.addEventListener("click", ev => { const kb = ev.target.closest("[data-srpkt]"); if (kb) { ev.preventDefault(); ev.stopPropagation(); const id = kb.dataset.srpkt, f = kb.dataset.fri; srPopClose(); ktForm(id); setTimeout(() => { const i = $("#kt-f"); if (i && f) i.value = f; }, 400); return; }
  if (ev.target.closest("[data-srpx]") || ev.target.id === "srp-ov") { ev.preventDefault(); srPopClose(); } }, true);
{ const st = document.createElement("style"); st.textContent = `
#srp-ov{position:fixed;inset:0;z-index:49;background:#0b1f1866;backdrop-filter:blur(2px)}
.sr-pop.srp-lg{width:min(560px,94vw)!important;max-height:86vh;overflow:auto;top:50%!important;left:50%!important;transform:translate(-50%,-50%);padding:18px;gap:10px;font-size:15px;border-radius:18px}
.srp-lg .srp-h{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--line)}
.srp-lg .srp-h b{font-size:17px;display:block}.srp-lg .srp-h span{color:var(--muted);font-size:13.5px;line-height:1.7}
.srp-lg .srp-x{border:0;background:var(--surface-2);width:34px;height:34px;border-radius:10px;font-size:20px;line-height:1;cursor:pointer;flex:none}
.srp-lg .srp-n{background:var(--surface-2);border-radius:12px;padding:10px 12px;line-height:1.8;font-size:14px}
.srp-lg .srp-n.t1{background:var(--t1s)}.srp-lg .srp-n.gold{background:var(--gold-soft)}.srp-lg .srp-n span{color:var(--muted)}
.srp-lg .srp-kt{display:flex;align-items:center;gap:10px;text-align:start;background:var(--primary-soft);color:var(--primary);border:1px solid color-mix(in srgb,var(--primary) 30%,var(--line))!important}.srp-lg .srp-kt svg{width:22px;height:22px;flex:none}.srp-lg .srp-kt span{display:grid;gap:2px}.srp-lg .srp-kt small{font-weight:400;color:var(--muted);font-size:12.5px}
.srp-lg>button{padding:13px 14px;font-size:15px;white-space:normal;line-height:1.6}.srp-lg>button:disabled{opacity:.45;cursor:not-allowed}
.srp-lg .sr-other{padding:10px;border:1px solid var(--line);border-radius:12px}.srp-lg .kdb-res{max-height:42vh}
.srp-lg .kdb-pk{padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface)}.srp-lg .kdb-pk:hover{border-color:var(--primary)}
@media (max-width:600px){.sr-pop.srp-lg{top:auto!important;bottom:0;left:0!important;transform:none;width:100vw!important;max-height:90vh;border-radius:18px 18px 0 0}}`; document.head.appendChild(st); }
