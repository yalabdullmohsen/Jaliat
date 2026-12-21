/* ===== v55: quiet motion — content rises in only when a page is entered, never on background refreshes ===== */
let _fxView = null;
/* ARC-02: سجل hooks بدل الغلاف (_afterRender55) */
hookOn("afterRender:chain", function(v){ const el = $("#view"); if (!el) return;
  if (S.view !== _fxView) { _fxView = S.view; if (el.classList.contains("fx-enter")) { el.classList.remove("fx-enter"); void el.offsetWidth; } el.classList.add("fx-enter"); clearTimeout(el._fx); el._fx = setTimeout(() => el.classList.remove("fx-enter"), 700); } }, "add45:ar1");
