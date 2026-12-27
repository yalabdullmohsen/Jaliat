/* ================= v282: شريط فلاتر موحّد قابل للطي + الأنشطة بوضعي عرض (مبسّط/تفصيلي) =================
   1) قاعدة عامة لكل شاشة: أي شريط أدوات (.toolbar) فيه ثلاث قوائم تصفية فأكثر يصير صفًّا واحدًا نظيفًا:
      البحث، زر «تصفية» بعدد الفلاتر المفعّلة، ثم الإجراءات؛ والقوائم نفسها تنتقل إلى لوحة تُفتح وتُطوى (لا تُحذف ولا يتغير ربطها).
   2) الأنشطة: تبويبات الحالة في سطر واحد، فلاتر الموافقة داخل لوحة التصفية، وقائمة الحالة المكررة مع التبويبات تُخفى.
      وضع «مبسّط» (الافتراضي في الجوال): بطاقة لكل نشاط فيها النوع والجالية والمسجد واليوم والوقت والمحاضر والحالة والإجراء التالي فقط.
      وضع «تفصيلي»: الجدول الكامل كما هو. الاختيار محفوظ على الجهاز. البطاقات تُبنى من صفوف الجدول المعروضة نفسها (الفلاتر والترتيب كما هي). */
/*FX-PURE*/
const FX_MIN = 3;
/* الإجراء التالي من حالة الموافقة والتصريح المعروضة في الصف */
function acNext(labels){ const L = (labels || []).map(s => String(s || "").replace(/^[\u2713\u2714\u26A0\s]+/, "").replace(/\s+/g, " ").trim());
  const rest = L.find(s => /^متبقي/.test(s)); if (rest) return { k:"action", t:rest.replace(/^متبقي\s*[:：]?\s*/, "") || "استكمال المتبقي" };
  if (L.some(s => /^لم تتم الموافقة/.test(s))) return { k:"action", t:"إبلاغ المنسق" };
  if (L.some(s => /بلا موافقة|تحتاج موافقة|انتهت الموافقة/.test(s))) return { k:"urgent", t:"تجديد الموافقة" };
  return { k:"", t:"" }; }
const axMode = (saved, mobile) => saved === "simple" || saved === "full" ? saved : mobile ? "simple" : "full";
/*FX-PURE-END*/
const fxLS = { get(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v){ try { localStorage.setItem(k, v); } catch (e) { /* بلا تخزين محلي: الاختيار لهذه الجلسة فقط */ } } };
const FX = { open:{} };
function fxActive(panel){ return [...panel.querySelectorAll("select")].filter(s => !s.hidden && !s.closest("[hidden]") && s.selectedIndex > 0).length + panel.querySelectorAll(".ap-f.on,.ap-f[aria-pressed=true]").length; }
function fxBar(tb){ const V = document.getElementById("view"); if (!V || !tb || tb.classList.contains("fx-skip")) return;
  const view = S.view, key = "fx282:" + view;
  let panel = tb.parentNode.querySelector(":scope > .fx-panel");
  const sels = [...tb.querySelectorAll(":scope > select.f")];
  if (!panel) { if (sels.length < FX_MIN) { tb.classList.add("fx-skip"); return; }
    panel = document.createElement("div"); panel.className = "fx-panel"; panel.id = "fx-panel-" + view; tb.after(panel); }
  sels.forEach(s => panel.appendChild(s));
  let btn = tb.querySelector(":scope > .fx-btn");
  if (!btn) { btn = document.createElement("button"); btn.type = "button"; btn.className = "btn fx-btn"; btn.setAttribute("aria-controls", panel.id);
    btn.innerHTML = `${ei("list")}<span>تصفية</span><b class="num" hidden></b>`; const sr = tb.querySelector(":scope > .search"); if (sr) sr.after(btn); else tb.prepend(btn); }
  tb.classList.add("fx-bar");
  if (FX.open[view] == null) FX.open[view] = fxLS.get(key) === "1";
  const n = fxActive(panel), b = btn.querySelector("b"); b.hidden = !n; if (b.textContent !== String(n)) b.textContent = String(n);
  btn.setAttribute("aria-expanded", String(!!FX.open[view])); panel.hidden = !FX.open[view]; btn.classList.toggle("on", !!n); }
function fxAll(){ const V = document.getElementById("view"); if (!V) return; V.querySelectorAll(".toolbar:not(.fx-skip)").forEach(fxBar); }

/* ---------- الأنشطة ---------- */
const AX_KEY = "acts-mode282";
function axCard(tr){ const id = String(tr.dataset.open || "").slice(4), e = S.byId && S.byId.get(id); if (!e) return "";
  const chips = [...tr.querySelectorAll(".chip, .pill")].map(c => c.textContent), nx = acNext(chips);
  const when = [typeof daysText === "function" ? daysText(e) : "", e.time].filter(x => x && x !== "—").join(" · ");
  const st = typeof arStatus === "function" ? arStatus(e.st) : e.st;
  const row = (ic, v) => v ? `<span class="ax-r">${ei(ic)}<span>${esc(v)}</span></span>` : "";
  return `<article class="ax-c" data-open="act:${esc(id)}" tabindex="0" role="button" aria-label="${esc(`${e.type || "نشاط"}، ${e.comm || ""}`)}">
    <header class="ax-h"><span class="chip t1" data-st-no>${esc(e.type || "نشاط")}</span><b>${esc(e.comm || "—")}</b>${stBadge("", st)}</header>
    <div class="ax-b">${row("dome", [e.mosName, e.area].filter(Boolean).join(" · "))}${row("cal", when)}${row("people", e.lect)}</div>
    <footer class="ax-f">${nx.t ? `<span class="ax-nx" data-st="${nx.k}">${esc(nx.t)}</span>` : `<span class="ax-ok">لا إجراء مطلوب</span>`}<span class="ax-go">فتح${ei("chev")}</span></footer></article>`; }
function axLayout(){ const V = document.getElementById("view"); if (!V) return; if (S.view !== "acts") return V.classList.remove("ax-simple");   /* كان يبقى فيخفي جداول الشاشات التالية */
  const tb = V.querySelector(":scope > .toolbar"), av = V.querySelector(":scope > .av-bar"), ap = V.querySelector(":scope > .ap-bar"), tbl = V.querySelector("table.cardify.tx, .panel table"); if (!tb) return;
  const panel = tb.parentNode.querySelector(":scope > .fx-panel");
  if (panel) { if (ap) { ap.classList.add("fx-ap"); panel.appendChild(ap); }
    /* قائمة الحالة تكرر تبويبات الحالة أعلاه: تبقى في الصفحة مخفية (قيمتها مربوطة بالتبويبات) */
    if (av) panel.querySelectorAll('select[data-fk="st"]').forEach(s => { s.hidden = true; }); fxBar(tb); }
  const mode = axMode(fxLS.get(AX_KEY), matchMedia("(max-width:1100px)").matches);
  let sw = tb.querySelector(":scope > .ax-sw");
  if (!sw) { sw = document.createElement("div"); sw.className = "seg ax-sw"; sw.setAttribute("role", "group"); sw.setAttribute("aria-label", "طريقة العرض");
    sw.innerHTML = `<button type="button" data-axmode="simple">مبسّط</button><button type="button" data-axmode="full">تفصيلي</button>`; const c = tb.querySelector(":scope > .count"); if (c) c.before(sw); else tb.appendChild(sw); }
  sw.querySelectorAll("button").forEach(b => { const on = b.dataset.axmode === mode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
  V.classList.toggle("ax-simple", mode === "simple");
  const host = tbl && tbl.closest(".panel"); if (!host) return;
  let list = V.querySelector(":scope > .ax-list");
  if (mode !== "simple") { if (list) list.hidden = true; return; }
  if (!list) { list = document.createElement("div"); list.className = "ax-list"; host.before(list); }
  const rows = [...tbl.querySelectorAll("tbody tr[data-open^='act:']")].filter(tr => !tr.hidden && tr.style.display !== "none");
  const sig = rows.map(tr => tr.dataset.open + "|" + tr.textContent.length).join("\n");
  if (list._sig !== sig) { list._sig = sig; list.innerHTML = rows.map(axCard).join("") || `<div class="empty"><b>لا أنشطة مطابقة</b>غيّر التبويب أو أزل بعض الفلاتر.</div>`; }
  list.hidden = false; }
document.addEventListener("click", ev => { const f = ev.target.closest(".fx-btn"); if (f) { const v = S.view; FX.open[v] = !FX.open[v]; fxLS.set("fx282:" + v, FX.open[v] ? "1" : "0"); fxAll(); return; }
  const m = ev.target.closest("[data-axmode]"); if (m) { fxLS.set(AX_KEY, m.dataset.axmode); axLayout(); } });
/* لوحة المفاتيح لكل بطاقة بدور زر في أي صفحة: Enter أو المسافة = ضغطة */
document.addEventListener("keydown", ev => { if ((ev.key === "Enter" || ev.key === " ") && !ev.defaultPrevented && !ev.repeat && ev.target.matches?.(".ax-c,[role=button]:not(button)")) { ev.preventDefault(); ev.target.click(); } });
function fxRun(){ try { fxAll(); axLayout(); } catch (e) { logErr("fx282", e); } }
hookOn("afterRender", () => fxRun(), "add282:fx");
/* عند تغيّر محتوى الشاشة: مرة واحدة لكل إطار */
function onViewChange(fn){ let q = 0; const start = () => { const V = document.getElementById("view"); if (!V) return;
    new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; fn(); }); }).observe(V, { childList:true, subtree:true }); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start(); }
onViewChange(() => fxRun());
