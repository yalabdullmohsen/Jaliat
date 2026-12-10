/* ================= v283: الإشعارات و«يحتاج تدخلي»: تصنيف بالأولوية، تجميع المتشابه، بطاقات أقصر =================
   قاعدة عامة لقوائم التنبيهات (صندوق عملي، الرادار، وأي قائمة تُسجَّل في AL_LISTS):
   1) عناوين مجموعات بالأولوية بحالات v280 (عاجل، يحتاج تدخل، قريب) مع العدد.
   2) المتشابه (النوع نفسه داخل الأولوية نفسها) يتجاور، وما زاد على ثلاثة يُطوى بزر «عرض N أخرى».
   3) بطاقات أقصر: السبب والدليل المتطابقان يُعرضان مرة واحدة، ووسوم «أيضًا في» تُختصر إلى عدد.
   عرض فقط: إعادة ترتيب عناصر مرسومة أصلًا (الأزرار بالتفويض فتبقى تعمل)، بلا طلبات شبكة ولا تغيير للحالات أو البيانات. */
/*AL-PURE*/
const AL_MAX = 3;
const AL_PRIO = [["urgent", "عاجل"], ["action", "يحتاج تدخل"], ["soon", "قريب"]];
/* يرتّب البنود: الأولوية أولًا (ثابت)، ثم يجاور النوع نفسه بترتيب أول ظهور له، ويحدد ما يُطوى */
function alPlan(items, max){ max = max == null ? AL_MAX : max; const out = [];
  for (let p = 0; p < AL_PRIO.length; p++) { const G = items.filter(x => x.p === p); if (!G.length) continue;
    const kinds = []; G.forEach(x => { if (!kinds.includes(x.k)) kinds.push(x.k); });
    const rows = []; kinds.forEach(k => { const R = G.filter(x => x.k === k); R.forEach((x, i) => rows.push({ i:x.i, k, fold:R.length > max && i >= max, more:R.length > max && i === R.length - 1 ? R.length - max : 0 })); });
    out.push({ p, key:AL_PRIO[p][0], label:AL_PRIO[p][1], n:G.length, rows }); }
  return out; }
/*AL-PURE-END*/
const AL_OTHERS = { one:"بند آخر", two:"بندان آخران", few:"بنود أخرى", many:"بندًا آخر", f:false };
const AL_LISTS = [
  { view:"myinbox", list:".ib-list", item:":scope > .ib-row", prio:el => el.classList.contains("bad") ? 0 : el.classList.contains("warn") ? 1 : 2, kind:el => (el.querySelector(".ib-kind")?.textContent || "").trim() },
  { view:"radar", list:".rd2-body > .rd-cards, #view > .rd-cards", item:":scope > .rd-card", prio:el => el.classList.contains("bad") ? 0 : el.classList.contains("warn") ? 1 : 2, kind:el => (el.querySelector(".rd-kind")?.textContent || "").trim() }];
const AL = { open:new Set() };
function alGroup(list, cfg){ const items = [...list.querySelectorAll(cfg.item)]; if (items.length < 2) { list.querySelectorAll(":scope > .al-h, :scope > .al-more").forEach(x => { x.hidden = true; }); return; }
  const sig = items.map(el => el.dataset.ak || el.textContent.length).join("|") + "#" + [...AL.open].join(","); if (list._al === sig) return; list._al = sig;
  const plan = alPlan(items.map((el, i) => ({ i, p:cfg.prio(el), k:cfg.kind(el) })));
  const old = [...list.querySelectorAll(":scope > .al-h, :scope > .al-more")], frag = document.createDocumentFragment();
  for (const g of plan) { const h = document.createElement("h3"); h.className = "al-h"; h.innerHTML = `${stBadge(g.key, g.label)}<span class="num">${esc(g.n)}</span>`; frag.appendChild(h);
    for (const r of g.rows) { const el = items[r.i], gid = `${cfg.view}:${g.key}:${r.k}`, open = AL.open.has(gid); el.classList.toggle("al-x", r.fold && !open); frag.appendChild(el);
      if (r.more && !open) { const b = document.createElement("button"); b.type = "button"; b.className = "btn btn-ghost al-more"; b.dataset.alg = gid; b.textContent = `عرض ${arCount(r.more, AL_OTHERS)}: ${r.k}`; frag.appendChild(b); } } }
  old.forEach(x => x.parentNode && x.parentNode.removeChild(x)); list.prepend(frag); list.classList.add("al-list"); }
/* السبب والدليل المتطابقان: مرة واحدة */
function alTrim(root){ root.querySelectorAll("dl.rd-dl:not([data-al])").forEach(dl => { dl.dataset.al = "1"; const dt = [...dl.querySelectorAll("dt")], tx = d => (d.nextElementSibling?.textContent || "").replace(/\s+/g, " ").trim();
    const a = dt.find(d => d.textContent.trim() === "السبب"), b = dt.find(d => d.textContent.trim() === "الدليل");
    if (a && b && tx(a) === tx(b)) { b.hidden = true; if (b.nextElementSibling) b.nextElementSibling.hidden = true; } }); }
function alRun(){ const V = document.getElementById("view"); if (!V) return;
  try { alTrim(V); for (const c of AL_LISTS) if (S.view === c.view) V.querySelectorAll(c.list).forEach(l => alGroup(l, c)); } catch (e) { logErr("al283", e); } }
document.addEventListener("click", ev => { const b = ev.target.closest(".al-more"); if (!b) return; AL.open.add(b.dataset.alg); alRun(); });
hookOn("afterRender", () => alRun(), "add283:al");
(function(){ let q = 0; const start = () => { const V = document.getElementById("view"); if (!V) return;
    new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; alRun(); }); }).observe(V, { childList:true, subtree:true }); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start(); })();
