/* v720: أسفل نافذة النشاط كان يعرض حتى عشرة أزرار. يبقى الظاهر: الحفظ والتصريح والإغلاق والحذف (وعلى الجوال الحفظ والإغلاق)، وما عداها في «المزيد» بأزرارها نفسها، فلا يتغير عمل أي منها.
   الزر الأيقوني يأخذ اسمه المكتوب داخل القائمة */
function footFold(){ const f = $("#drawer .drawer-f"); if (!f || S.form?.kind !== "act") return;
  const stays = b => b.matches(".btn-primary,.btn-ok,.btn-done,[data-close],.df-more" + (isTouch() || innerWidth < 700 ? "" : ",.btn-danger,.bad-t,#delwrap,[data-pfrom]")) || b.hidden, extra = [...f.children].filter(b => !stays(b));
  let m = f.querySelector(":scope > .df-more"); if (!m && extra.length < 3 || !extra.length) return;
  if (!m) { m = document.createElement("details"); m.className = "df-more"; m.innerHTML = `<summary class="btn">المزيد</summary><div></div>`; f.appendChild(m); }
  for (const b of extra) { if (!b.textContent.trim() && (b.title || b.getAttribute("aria-label"))) b.append(" " + (b.title || b.getAttribute("aria-label"))); m.lastElementChild.appendChild(b); } }
hookOn("actForm", () => { footFold(); const f = $("#drawer .drawer-f"); if (f) new MutationObserver(footFold).observe(f, { childList:true }); }, "add456:fold");
document.addEventListener("click", ev => { const m = $(".df-more[open]"); if (m && !ev.target.closest(".df-more>summary")) m.open = false; });
