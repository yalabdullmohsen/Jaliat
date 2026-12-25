/* ================= v281: الرئيسية المركّزة =================
   تجيب أعلى الصفحة عن أربعة أسئلة: ماذا عندي الآن، ما الأهم، ما الإجراء التالي، وأين أضغط.
   1) «الآن»: تحية وسطر واحد بعدد ما يحتاج التدخل، وأربعة اختصارات بأعدادها (المهام، المعاملات، الأنشطة، الإشعارات).
   2) «يحتاج تدخلي الآن»: أهم خمسة بنود فقط من مصادر الرئيسية نفسها (wsTasks وwsActions وwsDates) مرتبة بالأولوية،
      لكل بند حالته الموحّدة (v280) وخطوته التالية وزر واحد.
   3) الأيام السبعة والاختصارات تبقى ظاهرة، وبقية الأقسام (كل ما عليّ، إحاطة اليوم، حالة القسم، وثيقة، المزيد) تُطوى بعنوان وملخص قصير
      وتُفتح بضغطة، وحالتها محفوظة على الجهاز. لا حذف ولا نقل خارج الحاويات الأصلية، ولا طلبات شبكة جديدة. */
/*HF-PURE*/
const HF_MAX = 5;
const hfRank = x => x.k === "bad" ? 0 : x.k === "warn" ? 1 : x.k === "gold" ? 2 : 3;
const hfKind = x => x.k === "bad" ? "urgent" : x.k === "warn" ? "action" : "soon";
/* أهم البنود: الأعلى أولوية أولًا، وعند التساوي المهام ثم المعاملات ثم المواعيد، وبلا تكرار للبند نفسه */
function hfTop(T, A, D, max){ const seen = new Set(), out = [];
  [[T, 0], [A, 1], [D, 2]].forEach(([L, src]) => (L || []).forEach((x, i) => { if (!x || !x.t) return; const key = x.open || x.t; if (seen.has(key)) return; seen.add(key); out.push({ x, r:hfRank(x), src, i }); }));
  out.sort((a, b) => a.r - b.r || a.src - b.src || a.i - b.i);
  return { top:out.slice(0, max == null ? HF_MAX : max).map(o => o.x), total:out.length, urgent:out.filter(o => o.r === 0).length, need:out.filter(o => o.r <= 1).length }; }
const hfHello = h => h < 12 ? "صباح الخير" : h < 17 ? "طاب يومك" : "مساء الخير";
/*HF-PURE-END*/
const HF_N = { one:"أمر واحد", two:"أمران", few:"أمور", many:"أمرًا", f:false };
const HF_FLAG = { one:"مؤشر واحد يحتاج انتباهًا", two:"مؤشران يحتاجان انتباهًا", few:"مؤشرات تحتاج انتباهًا", many:"مؤشرًا يحتاج انتباهًا", f:false };
const HF_FOLDS = [   /* [المفتاح، محدِّد القسم، العنوان] بترتيب الظهور */
  ["mine", ".ws-top > .ws-today", "كل ما عليّ"],
  ["brief", ".ws-top > .rd-brief", "إحاطة اليوم"],
  ["dept", ".ws-top > .ws-dept", "حالة القسم"],
  ["wq", ":scope > .wqsy-card", "وثيقة"]];
const hfLS = { get(k){ try { return localStorage.getItem("hf281:" + k) === "1"; } catch (e) { return false; } }, set(k, v){ try { localStorage.setItem("hf281:" + k, v ? "1" : "0"); } catch (e) { /* التخزين المحلي غير متاح: الطي يعمل بلا حفظ */ } } };
function hfData(){ let T = [], A = [], D = [];
  /* v244 يمنع تكرار البند في الرسم الواحد (WSK.seen): نحسب على مجموعة مؤقتة ثم نعيد حالته كما كانت */
  const W = typeof WSK === "object" ? WSK : null, keep = W && [W.seen, W.muted]; if (W) { W.seen = new Set(); W.muted = 0; }
  try { T = wsTasks(); } catch (e) { logErr("hf281.tasks", e); } try { A = wsActions(); } catch (e) { logErr("hf281.actions", e); } try { D = wsDates(); } catch (e) { logErr("hf281.dates", e); }
  if (W) { W.seen = keep[0]; W.muted = keep[1]; }
  if (S.canWrite && wqSyncInfo().auto) D = [{ k:"warn", t:"مزامنة وثيقة اليومية تنتظر دخولك", s:"وثيقة", nx:"ادخل وثيقة على هذا الجهاز، وتكتمل وحدها خلال دقيقة", l:"فتح وثيقة", ext:WATHEQA }, ...D];
  return { T, A, D, ...hfTop(T, A, D) }; }
function hfTile(n, label, ic, open, k){ return `<button type="button" class="hf-t${k ? " " + k : ""}" data-hfopen="${esc(open)}"><span class="hf-ti">${ei(ic)}</span><b class="num">${esc(n)}</b><span>${esc(label)}</span></button>`; }
function hfRow(x, i){ const k = hfKind(x);
  return `<li class="hf-i" data-st-edge data-st-k="${k}"><div class="hf-x"><span class="hf-m">${stBadge(k)}<span class="hf-s">${esc(x.s || "")}</span></span><b>${esc(x.t)}</b>${x.nx ? `<span class="hf-nx">${esc(x.nx)}</span>` : ""}</div>
    <button type="button" class="btn${i === 0 ? " btn-primary" : ""} hf-go" ${x.ext ? `data-ext="${esc(x.ext)}"` : `data-wsopen="${esc(x.open)}"`}>${esc(x.l || "فتح")}</button></li>`; }
function hfHtml(){ if (!S.me) return "";
  const d = hfData(), first = (S.me.name || S.me.username || "").trim().split(" ")[0];
  const run = (S.E || []).filter(typeof RUN === "function" ? RUN : e => e.live).length;
  const myT = (S.tasks || []).filter(t => t.assignee === S.me.id && typeof TK_OPEN !== "undefined" && TK_OPEN.includes(t.status)).length;
  const bell = (document.querySelector("#bell .bn")?.textContent || "").trim() || "0";
  const line = d.need ? `${arCount(d.need, HF_N)} ${arAgree(d.need, "يحتاج", "يحتاجان", "تحتاج")} تدخلك الآن${d.urgent ? `، منها <b class="hf-u">${esc(d.urgent)} عاجل</b>` : ""}` : d.total ? "لا شيء عاجل، وأمامك مواعيد قريبة" : "لا شيء ينتظرك الآن";
  const tiles = hfTile(myT, "مهامي", "list", "tasks", d.T.some(x => x.k === "bad") ? "bad" : "") + hfTile(d.A.length, "معاملات تنتظرني", "hand", typeof TITLES !== "undefined" && TITLES.myinbox ? "myinbox" : "inbox", d.A.length ? "warn" : "") + hfTile(run, "أنشطة جارية", "cal", "acts") + hfTile(bell, "إشعارات", "bell", "#bell", bell !== "0" ? "gold" : "");
  return `<section class="hf" aria-label="الآن">
    <header class="hf-h"><div><small>${esc(hfHello(new Date().getHours()))}${first ? `، ${esc(first)}` : ""}</small><h2>${line}</h2></div></header>
    <div class="hf-ts">${tiles}</div>
    <div class="hf-now panel"><div class="hf-nh"><h3>يحتاج تدخلي الآن</h3>${d.total > d.top.length ? `<button type="button" class="btn btn-ghost sm" data-hfall>عرض الكل (${d.total})</button>` : ""}</div>
      ${d.top.length ? `<ul class="hf-l">${d.top.map(hfRow).join("")}</ul>` : `<div class="empty"><b>لا شيء ينتظرك</b>أنجزت كل ما عليك. المواعيد القادمة في الأيام السبعة أدناه.</div>`}</div>
  </section>`; }
hookOn("vHome", h => hfHtml() + h, "add281:vHome");

function hfSum(key, el){ const t = s => (el.querySelector(s)?.textContent || "").replace(/\s+/g, " ").trim();
  if (key === "mine") return t(".ws-sum"); if (key === "brief") return t(".rd-sum");
  if (key === "dept") { const n = el.querySelectorAll(".ws-k.bad, .ws-k.warn").length; return n ? arCount(n, HF_FLAG) : "كل المؤشرات سليمة"; }
  if (key === "wq") return t(".wqsy"); return ""; }
function hfFoldBtn(key, title){ const b = document.createElement("button"); b.type = "button"; b.className = "hf-fold"; b.dataset.hf = key;
  b.setAttribute("aria-expanded", String(hfLS.get(key))); b.innerHTML = `<b>${esc(title)}</b><small></small>`; return b; }
function hfLayout(){ const V = document.getElementById("view"); if (!V || document.body.dataset.view !== "home" || !V.querySelector(":scope > .hf")) return;
  const W = V.querySelector(":scope > .ws-top");
  if (W) { /* الظاهر أولًا: الأيام السبعة ثم الاختصارات */
    const wk = [...W.children].find(c => c.matches(".panel") && c.querySelector(".week")), sc = W.querySelector(":scope > .ws-sc-p");
    if (wk && W.firstElementChild !== wk) W.prepend(wk); if (wk) wk.classList.add("hf-week");
    if (sc && wk && wk.nextElementSibling !== sc) wk.after(sc); }
  for (const [key, sel, title] of HF_FOLDS) { const el = sel.startsWith(":scope") ? V.querySelector(sel) : V.querySelector(":scope > " + sel); if (!el) continue;
    let b = el.previousElementSibling; if (!b || !b.matches(`.hf-fold[data-hf="${key}"]`)) { el.parentNode.querySelectorAll(`:scope > .hf-fold[data-hf="${key}"]`).forEach(x => x.remove()); b = hfFoldBtn(key, title); el.before(b); }
    const sm = b.querySelector("small"), tx = hfSum(key, el); if (sm.textContent !== tx) sm.textContent = tx; }
  /* «المزيد»: بقية الرئيسية القديمة كما هي تحت عنوان واحد */
  const rest = V.querySelector(":scope > .home"), more = V.querySelector(":scope > details.hm");
  const firstRest = [more, rest].filter(Boolean).sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1)[0];
  if (firstRest) { let b = V.querySelector(':scope > .hf-fold[data-hf="rest"]'); if (!b) { b = hfFoldBtn("rest", "المزيد"); b.classList.add("hf-rest"); b.querySelector("small").textContent = "الرؤى، التوزيع حسب النوع، المتصلون، آخر التعديلات"; }
    if (firstRest.previousElementSibling !== b) firstRest.before(b); } }
document.addEventListener("click", ev => { const f = ev.target.closest(".hf-fold"); if (f) { const o = f.getAttribute("aria-expanded") !== "true"; f.setAttribute("aria-expanded", String(o)); hfLS.set(f.dataset.hf, o); return; }
  const t = ev.target.closest("[data-hfopen],[data-hfall]"); if (!t) return; ev.preventDefault();
  if (t.dataset.hfall !== undefined) { const b = document.querySelector('.hf-fold[data-hf="mine"]'); if (b) { b.setAttribute("aria-expanded", "true"); hfLS.set("mine", true); b.scrollIntoView({ block:"start", behavior:"smooth" }); } return; }
  const v = t.dataset.hfopen; if (v === "#bell") { const b = document.getElementById("bell"); if (b) { ev.stopPropagation(); b.click(); } return; }
  go(v); });
/* بعض أقسام الرئيسية تُرسم أو تُنقل بعد اكتمال التحميل: مراقبة خفيفة تعيد الترتيب (الدالة لا تغيّر شيئًا إن كان مرتبًا) */
(function(){ let q = 0; const run = () => { q = 0; try { hfLayout(); } catch (e) { logErr("hf281.layout", e); } };
  const start = () => { const V = document.getElementById("view"); if (!V) return; new MutationObserver(() => { if (document.body.dataset.view === "home" && !q) q = requestAnimationFrame(run); }).observe(V, { childList:true, subtree:true }); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start(); })();
hookOn("afterRender", v => { if (v === "home") hfLayout(); }, "add281:hfLayout");
