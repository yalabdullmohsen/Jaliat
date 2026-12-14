/* v347 (طلب المالك 14/12/2026: «الكتب في وثيقة ما في مكان واحد يجمعها ويرتبها، ولا تخلي شاشة مزدحمة»):
   شاشة «وثيقة» كانت 11 قسمًا متتاليًا (نحو 27 شاشة جوال)، والكتب نفسها في ثلاث قوائم.
   القاعدة: يبقى في الأعلى المزامنة و«المطلوب منك الآن»، والباقي في تبويبات واضحة؛ لا يُحذف أي قسم، فقط يُرتَّب.
   كل قسم يُصنَّف بصنفه، وما لا يُعرف صنفه يبقى ظاهرًا دائمًا (فلا يختفي قسم جديد). */
const WQT_TABS = [["list", "الكتب"], ["follow", "المتابعة"], ["out", "قيد الإرسال"], ["sum", "الملخص"], ["link", "الربط"]];
const WQT = { tab: "list", mo: null };
function wqtKind(el){
  const c = el.classList;
  if (c.contains("wq-tabs")) return "";
  if (c.contains("wqsy-card") || c.contains("wq-head") || c.contains("wqtodo")) return "top";
  if (c.contains("wqx-mon")) return "link";
  if (c.contains("wqx")) return "follow";
  if (c.contains("wqk") || c.contains("wq-tiles")) return "sum";
  if (c.contains("wo") || c.contains("wo-p")) return "out";
  if (c.contains("wq-list") || (c.contains("toolbar") && c.contains("fx-skip"))) return "list";
  return "";
}
function wqtCount(view, k){
  if (k === "list") { const n = view.querySelectorAll(".wq-list [data-wqid], .wq-list .wq-it, .wq-list article").length; return n || ""; }
  return "";
}
function wqtApply(){
  const view = $("#view"); if (!view || S.view !== "watheqa") return;
  [...view.children].forEach(el => { const k = wqtKind(el); if (k) el.dataset.wqt = k; });
  let bar = view.querySelector(":scope > .wq-tabs");
  if (!bar) {
    bar = document.createElement("div"); bar.className = "wq-tabs"; bar.setAttribute("role", "tablist"); bar.setAttribute("aria-label", "أقسام وثيقة");
    bar.innerHTML = WQT_TABS.map(([k, t]) => `<button type="button" role="tab" data-wqtab="${k}">${esc(t)}</button>`).join("");
    const tops = [...view.children].filter(el => el.dataset.wqt === "top"), after = tops[tops.length - 1];
    if (after) after.after(bar); else view.prepend(bar);
  }
  bar.querySelectorAll("[data-wqtab]").forEach(b => { const on = b.dataset.wqtab === WQT.tab; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); });
  view.dataset.wqtab = WQT.tab;
  if (WQT.tab === "follow" || WQT.tab === "link") view.querySelectorAll(`:scope > details[data-wqt="${WQT.tab}"]`).forEach(d => { d.open = true; });
}
function wqtWatch(){
  const view = $("#view"); if (!view) return;
  if (WQT.mo) WQT.mo.disconnect();
  if (S.view !== "watheqa") { delete view.dataset.wqtab; return; }
  wqtApply();
  WQT.mo = new MutationObserver(() => { WQT.mo.disconnect(); try { wqtApply(); } catch (e) { logErr("add338:apply", e); } WQT.mo.observe(view, { childList: true }); });
  WQT.mo.observe(view, { childList: true });
}
hookOn("afterRender:chain", function(){ try { wqtWatch(); } catch (e) { logErr("add338:watch", e); } }, "add338:wq");
document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-wqtab]"); if (!b) return;
  WQT.tab = b.dataset.wqtab; wqtApply(); const bar = b.closest(".wq-tabs"); if (bar && bar.getBoundingClientRect().top < 0) bar.scrollIntoView({ block: "start" }); });
