/* ================= v21: clean, grouped notification centre + a refresh button on every device ================= */
const NKIND = [ // [prefix, icon, colour var, label]
  ["request", "i-inbox", "--t1", "طلب"], ["task", "i-list", "--t2", "مهمة"], ["question", "i-chat", "--t3", "سؤال"], ["q_", "i-chat", "--t3", "سؤال"],
  ["booking", "i-hall", "--gold", "حجز"], ["doc", "i-doc", "--warn", "موافقة"], ["permit", "i-qr", "--ok", "تصريح"], ["sermon", "i-mic", "--gold", "خطبة"],
  ["mention", "i-chat", "--t1", "إشارة"], ["comment", "i-chat", "--t1", "تعليق"], ["act", "i-cal", "--primary", "نشاط"], ["note", "i-note", "--muted", "ملاحظة"], ["wa", "i-wa", "--ok", "واتساب"]];
const nKind = k => NKIND.find(([p]) => String(k || "").startsWith(p)) || ["", "i-bell", "--primary", "تنبيه"];

/* v247: الوقت النسبي من arAgo المركزية، وبعد يوم التاريخ بصيغة dd/mm/yyyy */

function aItem(a){ const col = { bad:"--bad", warn:"--warn", gold:"--gold", ok:"--ok", t1:"--t1" }[a.k] || "--primary";
  return `<button type="button" class="nc-i" data-go="${a.go}"${a.f ? ` data-f="${esc(JSON.stringify(F0(a.f)))}"` : ""} style="--c:var(${col})"><span class="nc-ic"><svg><use href="#${a.k === "bad" ? "i-log" : "i-spark"}"/></svg></span><span class="nc-b"><span class="nc-top"><b>${esc(a.t)}</b></span>${a.s ? `<span class="nc-tx">${esc(a.s)}</span>` : ""}</span></button>`; }

/* refresh button (top bar, every device): pick up the newest release, then reload */
async function hardRefresh(btn){
  btn?.classList.add("spin");
  try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); if (r?.waiting) r.waiting.postMessage({ type:"skip" }); } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ }
  try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ }
  location.reload();
}
function addRefreshBtn(){ if ($("#refresh-btn")) return; const anchor = $("#bell") || $("#ocr-top"); if (!anchor) return;
  anchor.insertAdjacentHTML("beforebegin", `<button class="btn refresh-btn" id="refresh-btn" type="button" title="تحديث الصفحة" aria-label="تحديث الصفحة"><svg><use href="#i-refresh"/></svg></button>`); }
/* ARC-02: سجل hooks بدل الغلاف (_afterRender21) */
hookOn("afterRender:chain", function(v){ addRefreshBtn(); }, "add21:ar1");
document.addEventListener("click", ev => { const t = ev.target.closest("button"); if (!t) return; const D = t.dataset;
  if (t.id === "refresh-btn") return hardRefresh(t);
  if (D.ncx !== undefined) { $("#bell-pop")?.remove(); $("#nc-scrim")?.remove(); return; }
  if (D.ncf) { S.ncF = D.ncf; $("#bell-pop")?.remove(); $("#nc-scrim")?.remove(); return bellOpen(); }
  if (D.nlink !== undefined || D.nset !== undefined) $("#nc-scrim")?.remove();
});
