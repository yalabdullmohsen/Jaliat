/* «الاقتراحات»، أسفل القائمة تحت «خروج»: اقتراح سريع يصل لرئيس القسم */
(function(){ const lo = document.getElementById("logout"); if (!lo || document.getElementById("sugg-btn")) return;
  lo.parentElement.insertAdjacentHTML("afterend", `<button class="btn sugg-btn" id="sugg-btn" type="button"><span>الاقتراحات</span></button>`); })();
document.addEventListener("click", ev => { if (ev.target.closest("#sugg-btn")) { $("#side")?.classList.remove("open"); const hd = S.profiles.find(p => p.id === S.auth.head_id) || S.profiles.find(p => p.role === "مدير"); qForm(null, { to:hd?.id, body:"اقتراح: " }); } });
