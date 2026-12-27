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
const hfLS = { get(k){ try { return localStorage.getItem("hf281:" + k) === "1"; } catch (e) { return false; } }, set(k, v){ try { localStorage.setItem("hf281:" + k, v ? "1" : "0"); } catch (e) { /* التخزين المحلي غير متاح: الطي يعمل بلا حفظ */ } } };
function hfData(){ let T = [], A = [], D = [];
  /* v244 يمنع تكرار البند في الرسم الواحد (WSK.seen): نحسب على مجموعة مؤقتة ثم نعيد حالته كما كانت */
  const W = typeof WSK === "object" ? WSK : null, keep = W && [W.seen, W.muted]; if (W) { W.seen = new Set(); W.muted = 0; }
  try { T = wsTasks(); } catch (e) { logErr("hf281.tasks", e); } try { A = wsActions(); } catch (e) { logErr("hf281.actions", e); } try { D = wsDates(); } catch (e) { logErr("hf281.dates", e); }
  if (W) { W.seen = keep[0]; W.muted = keep[1]; }
  if (S.canWrite && wqSyncInfo().auto) D = [{ k:"warn", t:"مزامنة وثيقة اليومية تنتظر دخولك", s:"وثيقة", nx:"ادخل وثيقة على هذا الجهاز، وتكتمل وحدها خلال دقيقة", l:"فتح وثيقة", ext:WATHEQA }, ...D];
  return { T, A, D, ...hfTop(T, A, D) }; }
function hfTile(n, label, ic, open, k){ return `<button type="button" class="hf-t${k ? " " + k : ""}" data-hfopen="${esc(open)}"><span class="hf-ti">${ei(ic)}</span><b class="num">${esc(n)}</b><span>${esc(label)}</span></button>`; }
/* الاختصار يتبع شارته: يتغير العدد لحظة وصول الإشعار أو تغير الصندوق، لا عند الرسم التالي */
function hfTileSet(open, n, k){ const t = document.querySelector(`.hf-t[data-hfopen="${open}"]`); if (!t) return; t.querySelector("b").textContent = n; t.classList.toggle(k, String(n) !== "0"); }
function hfRow(x, i){ const k = hfKind(x);
  return `<li class="hf-i" data-st-edge data-st-k="${k}"><div class="hf-x"><span class="hf-m">${stBadge(k)}<span class="hf-s">${esc(x.s || "")}</span></span><b>${esc(x.t)}</b>${x.nx ? `<span class="hf-nx">${esc(x.nx)}</span>` : ""}</div>
    <button type="button" class="btn${i === 0 ? " btn-primary" : ""} hf-go" ${x.ext ? `data-ext="${esc(x.ext)}"` : `data-wsopen="${esc(x.open)}"`}>${esc(x.l || "فتح")}</button></li>`; }
function hfHtml(){ if (!S.me) return "";
  const d = hfData(), first = (S.me.name || S.me.username || "").trim().split(" ")[0];
  const run = (S.E || []).filter(typeof RUN === "function" ? RUN : e => e.live).length;
  const myT = (S.tasks || []).filter(t => t.assignee === S.me.id && typeof TK_OPEN !== "undefined" && TK_OPEN.includes(t.status)).length;
  const bell = bellText(ntfUnread()), inbox = ibCount();
  const line = d.need ? `${arCount(d.need, HF_N)} ${arAgree(d.need, "يحتاج", "يحتاجان", "تحتاج")} تدخلك الآن${d.urgent ? `، منها <b class="hf-u">${esc(d.urgent)} عاجل</b>` : ""}` : d.total ? "لا شيء عاجل، وأمامك مواعيد قريبة" : "لا شيء ينتظرك الآن";
  const tiles = hfTile(myT, "مهامي", "list", "tasks", d.T.some(x => x.k === "bad") ? "bad" : "") + hfTile(inbox, "معاملات تنتظرني", "hand", "myinbox", inbox ? "warn" : "") + hfTile(run, "أنشطة جارية", "cal", "acts") + hfTile(bell, "إشعارات", "bell", "#bell", bell !== "0" ? "gold" : "");
  return `<section class="hf" aria-label="الآن">
    <header class="hf-h"><div><small>${esc(hfHello(new Date().getHours()))}${first ? `، ${esc(first)}` : ""}</small><h2>${line}</h2></div></header>
    <div class="hf-ts">${tiles}</div>
    <div class="hf-now panel"><div class="hf-nh"><h3>يحتاج تدخلي الآن</h3>${d.total > d.top.length ? `<button type="button" class="btn btn-ghost sm" data-hfall>عرض الكل (${d.total})</button>` : ""}</div>
      ${d.top.length ? `<ul class="hf-l">${d.top.map(hfRow).join("")}</ul>` : `<div class="empty"><b>لا شيء ينتظرك</b>أنجزت كل ما عليك. المواعيد القادمة في الأيام السبعة أدناه.</div>`}</div>
  </section>`; }
/* قسم مطوي: عنوان وملخص (نص مهروب من القسم نفسه) قصير يفتحان ما بعدهما، وحالته محفوظة على الجهاز */
const hfFold = (key, title, sum, h, cls = "") => !h ? "" : `<button type="button" class="hf-fold${cls}" data-hf="${key}" aria-expanded="${hfLS.get(key)}"><b>${title}</b><small>${sum}</small></button>${h}`;
const hfText = (h, re) => (h.match(re)?.[1] || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
/* الرئيسية كلها في قالب واحد بترتيبها النهائي: لا طبقة تعيد ترتيبها بعد الرسم. «ماذا عليّ اليوم» تُرسم قبل الإحاطة لأن الإحاطة لا تعيد ما ظهر فيها (WSK.seen) */
function vHome(){ WSK.seen = new Set(); WSK.muted = 0; AK.at = 0;
  const now = part(hfHtml), today = part(wsToday), brief = part(rdBrief), dept = part(wsDept), wq = part(wqSyncCard), flags = (dept.match(/class="ws-k (?:bad|warn)"/g) || []).length, setup = part(pushCard);
  return part(circTop) + now + `<div class="ws-top">${part(homeWeek)}${part(wsShortcuts)}${hfFold("mine", "كل ما عليّ", hfText(today, /class="ws-sum">([\s\S]*?)<\/span><\/div>/), today)}${hfFold("brief", "إحاطة اليوم", hfText(brief, /class="rd-sum">([\s\S]*?)<\/span>/), brief)}${part(nfCard)}${hfFold("dept", "حالة القسم", flags ? arCount(flags, HF_FLAG) : "كل المؤشرات سليمة", dept)}</div>`
    + hfFold("wq", "وثيقة", hfText(wq, /class="wqsy [^"]*">([\s\S]*?)<\/span>/), wq)
    + hfFold("rest", "المزيد", "الرؤى، التوزيع حسب النوع، المتصلون، آخر التعديلات", `<div class="home ht">${setup ? `<div class="ht-setup">${setup}</div>` : ""}${part(homeGrid)}</div>`, " hf-rest"); }
document.addEventListener("click", ev => { const f = ev.target.closest(".hf-fold"); if (f) { const o = f.getAttribute("aria-expanded") !== "true"; f.setAttribute("aria-expanded", String(o)); hfLS.set(f.dataset.hf, o); return; }
  const t = ev.target.closest("[data-hfopen],[data-hfall]"); if (!t) return; ev.preventDefault();
  if (t.dataset.hfall !== undefined) { const b = document.querySelector('.hf-fold[data-hf="mine"]'); if (b) { b.setAttribute("aria-expanded", "true"); hfLS.set("mine", true); b.scrollIntoView({ block:"start", behavior:"smooth" }); } return; }
  const v = t.dataset.hfopen; if (v === "#bell") { const b = document.getElementById("bell"); if (b) { ev.stopPropagation(); b.click(); } return; }
  go(v); });
