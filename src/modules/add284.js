/* ================= v284: القائمة الجانبية الهرمية والشريط السفلي =================
   1) الأكثر استخدامًا أولًا: في كل مجموعة تظهر الصفحات الأساسية (ومعها ما يكثر المستخدم فتحه)، والبقية تحت «المزيد» تُفتح بضغطة
      (حالتها محفوظة)، وتظهر كلها عند البحث في القائمة، والصفحة الحالية ظاهرة دائمًا. لا حذف لأي عنصر ولا تغيير لروابطه.
   2) عدادات مهمة فقط: الأحمر لما ينتظر المستخدم نفسه (صندوق عملي، المهام، الالتزامات)، وبقية العدادات محايدة هادئة.
   3) البحث في القائمة: رسالة «لا نتائج» عند عدم التطابق. 4) الشريط السفلي: عدّاد على «الطلبات» ونشط أوضح (التنسيق في add284.css). */
/*NV-PURE*/
const NV_TOP = { work:["home", "myinbox", "tasks", "txc", "oblig", "aihub"], acts:["acts", "permits", "cal", "docs"], msgs:["inbox", "watheqa", "portal"], khat:["khatibs"], reps:["stats"], adm:["dept", "users", "audit"] };
const NV_USED = 8, NV_MIN_FOLD = 2;
/* يقسم مفاتيح المجموعة الظاهرة إلى أساسية (بترتيبها) وثانوية؛ لا طي إن لم يبق أساسي أو قلّ الثانوي عن حدّه */
function nvSplit(g, keys, used){ const top = NV_TOP[g] || [], u = used || {};
  const prim = keys.filter(k => top.includes(k) || (+u[k] || 0) >= NV_USED).sort((a, b) => (top.includes(a) ? top.indexOf(a) : 50) - (top.includes(b) ? top.indexOf(b) : 50));
  const sec = keys.filter(k => !prim.includes(k));
  return !prim.length || sec.length < NV_MIN_FOLD ? { prim:keys.slice(), sec:[] } : { prim, sec }; }
/*NV-PURE-END*/
const nvLS = { get(k, d){ try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* بلا تخزين محلي: الحالة لهذه الجلسة */ } } };
function nvLayout(){ const nav = document.getElementById("nav"); if (!nav || document.body.classList.contains("dp-only")) return;
  const used = nvLS.get("navf", {}) || {}, open = nvLS.get("nav284", {}) || {};
  nav.querySelectorAll(":scope > .ng230").forEach(el => { const g = String(el.dataset.g || "").replace("n230-", ""), box = el.querySelector(":scope > .ng-b"); if (!box) return;
    const btns = [...box.querySelectorAll(":scope > button[data-nav], :scope > button[data-ext]")].filter(b => !b.hidden && !b.classList.contains("vg-off") && !(b.classList.contains("admin-only") && !S.admin));
    const key = b => b.dataset.nav || "wq-ext", sp = nvSplit(g, btns.map(key), used);
    btns.forEach((b, i) => { const k = key(b), p = sp.prim.indexOf(k); b.classList.toggle("nv-2", p < 0); const o = String(p >= 0 ? p : 60 + i); if (b.style.order !== o) b.style.order = o; });
    let more = box.querySelector(":scope > .nv-more");
    if (!sp.sec.length) { if (more) more.hidden = true; el.classList.remove("nv-open"); return; }
    if (!more) { more = document.createElement("button"); more.type = "button"; more.className = "nv-more"; more.dataset.nvmore = g; more.innerHTML = `<svg aria-hidden="true"><use href="#i-chev"/></svg><span></span><i class="num"></i>`; box.appendChild(more); }
    const isOpen = !!open[g]; el.classList.toggle("nv-open", isOpen); more.hidden = false; more.setAttribute("aria-expanded", String(isOpen));
    const lab = isOpen ? "أقل" : "المزيد", sn = more.querySelector("span"), n = more.querySelector("i"); if (sn.textContent !== lab) sn.textContent = lab;
    const c = isOpen ? "" : String(sp.sec.length); if (n.textContent !== c) n.textContent = c; n.hidden = !c; });
  /* البحث: رسالة عند عدم وجود نتائج */
  let none = nav.querySelector(":scope > .nv-none"); const q = nav.classList.contains("q-on");
  const any = q && [...nav.querySelectorAll("button[data-nav]")].some(b => !b.classList.contains("q-hide") && !b.hidden && !b.classList.contains("vg-off"));
  if (q && !any) { if (!none) { none = document.createElement("div"); none.className = "nv-none"; none.textContent = "لا نتائج في القائمة. جرّب كلمة أخرى أو البحث العام."; nav.querySelector(":scope > .nav-q")?.after(none); } none.hidden = false; } else if (none) none.hidden = true;
  /* الشريط السفلي: عدّاد «الطلبات» من عدّاد القائمة نفسه */
  for (const k of ["inbox", "myinbox"]) { const tb = document.querySelector(`#tabbar [data-nav="${k}"]`), src = nav.querySelector(`button[data-nav="${k}"] .nb`);
  if (tb) { const v = src && !src.hidden ? (src.textContent || "").trim() : ""; let nb = tb.querySelector(".nb"); if (v) { if (!nb) { nb = document.createElement("i"); nb.className = "nb num"; tb.appendChild(nb); } if (nb.textContent !== v) nb.textContent = v; nb.hidden = false; } else if (nb) nb.hidden = true; } } }
document.addEventListener("click", ev => { const b = ev.target.closest("#nav .nv-more"); if (!b) return; ev.preventDefault(); ev.stopPropagation();
  const st = nvLS.get("nav284", {}) || {}; st[b.dataset.nvmore] = !st[b.dataset.nvmore]; nvLS.set("nav284", st); nvRun(); }, true);
document.addEventListener("input", ev => { if (ev.target.id === "nav-q") setTimeout(nvRun, 0); });
function nvRun(){ try { nvLayout(); } catch (e) { logErr("nav284", e); } }
hookOn("afterRender", () => setTimeout(nvRun, 0), "add284:nav");
(function(){ let q = 0; const start = () => { const nav = document.getElementById("nav"); if (!nav) return;
    new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; nvRun(); }); }).observe(nav, { childList:true, subtree:true }); nvRun(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start(); })();
