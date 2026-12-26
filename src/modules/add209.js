/* ================= v209 (طلب يوسف 09/12/2026): نافذة خانة الجمعة أكبر وأوضح.
   كانت نافذة صغيرة (300px) بجانب الخانة تقطع الأسماء والخيارات ولا تُظهر الملاحظات.
   صارت نافذة وسط الشاشة بخلفية معتمة: رأس فيه المسجد والجمعة والجالية، وحالة التسجيل الحالي وملاحظته،
   والخطيب المؤقت لفترة أو الاستبدال إن وُجدا مع سببهما، ثم الخيارات بأسماء كاملة، وبحث الخطيب المؤقت بمساحة أوسع. */
function srPop(btn){ srPopMid(btn); const p = SR.pop; if (!p) return;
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
  ov.hidden = false; setTimeout(() => p.querySelector("#sr-oq")?.focus({ preventScroll:true }), 50); }
document.addEventListener("click", ev => { const kb = ev.target.closest("[data-srpkt]"); if (kb) { ev.preventDefault(); ev.stopPropagation(); const id = kb.dataset.srpkt, f = kb.dataset.fri; srPopClose(); ktForm(id); setTimeout(() => { const i = $("#kt-f"); if (i && f) i.value = f; }, 400); return; }
  if (ev.target.closest("[data-srpx]") || ev.target.id === "srp-ov") { ev.preventDefault(); srPopClose(); } }, true);
