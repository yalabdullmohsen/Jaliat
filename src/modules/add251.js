/* ================= v251: نقلة بصرية ثالثة: رئيسية مركّزة بلا تكرار + رؤوس صفحات موحدة =================
   1) الرئيسية: «المزيد من الرئيسية» (v243) لم يعد مستودعًا للبطاقات القديمة. كل معلومة في مكان واحد:
      - «أولويات اليوم» (priorities) تُدمج بنودها الفريدة في عمود «تحتاج تدخلي»، والمكرر منها (المهام والطلبات والتعارضات والمواعيد) لا يُعاد.
        القائمة المرتبة كاملة تبقى متاحة بزر «كل الأولويات».
      - مواعيد الرادار خلال 7 أيام تُدمج في عمود «مواعيد قريبة»، فيُخفى عمود المواعيد المكرر من الإحاطة.
      - «ملخص اليوم» (المساعد) يصير سطرًا داخل «إحاطة اليوم»، و«الترحيب» و«لوحتي» يختصران في شريط «إنجازي هذا الشهر».
      - «الأيام السبعة» (المواعيد) تنتقل بعد الإحاطة، ثم الاختصارات، ثم «حالة القسم» للمدير (ومعها «تصريح ساري»)، و«أرقام القسم» لغير المدير.
      - العناصر القديمة المكررة تُحفظ مخفية في #view (لا حذف لأي وظيفة: أزرارها تبقى تعمل بالتفويض).
   2) رؤوس الصفحات الكبيرة: وصف موحد تحت عنوان الشريط العلوي (لا يتكرر العنوان)، وإخفاء المؤشرات المكررة في الرادار (أعداد التبويبات نفسها).
   لا طلبات شبكة جديدة، ولا وسم تنسيق حرفي؛ التنسيق في add251.css بالرموز من tokens.css. */
const H251 = { prio:[] };
/* بنود الأولويات التي يعرضها «ماذا عليّ اليوم» أو الإحاطة أصلًا (لا تُعاد) */
const H251_DUP = /تعارض|عليك موعدها|لم تفتحها|بلا تأكيد استلام|ينتظر ردك|يحتاج فيها|^اليوم:|تجاوز 5 أيام|بلا خطيب|موافقة تنتهي|تنتهي قريب|حجز|بياناته ناقصة|وتحتاج تصريح|من وثيقة/;
const h251Rank = x => x.k === "bad" ? 0 : x.k === "warn" ? 1 : 2;
function h251Prio(){ let P = []; try { P = typeof priorities === "function" ? priorities() : []; } catch (e) { P = []; }
  return (P || []).filter(p => p && p.act && p.k !== "ok" && !H251_DUP.test(String(p.t || ""))); }

const _wsActions251 = wsActions;
wsActions = function(){ const L = _wsActions251.apply(this, arguments);
  H251.prio = h251Prio();
  const extra = H251.prio.map((p, i) => ({ k:p.k === "bad" ? "bad" : p.k === "warn" ? "warn" : "gold", t:String(p.t || ""), s:String(p.s || ""), nx:"", open:"prio251:" + i, l:p.act.l || "فتح" }));
  return [...L, ...extra].map((x, i) => [x, i]).sort((a, b) => h251Rank(a[0]) - h251Rank(b[0]) || a[1] - b[1]).map(x => x[0]); };

/* مواعيد الرادار خلال 7 أيام في «مواعيد قريبة» (بالمفتاح الموحد alertKey: لا يتكرر ولا يظهر المؤجل) */
const _wsDates251 = wsDates;
wsDates = function(){ const L = _wsDates251.apply(this, arguments);
  try { if (typeof RD !== "object" || !RD.loaded || typeof rdKey !== "function") return L;
    const c = typeof akCtx === "function" ? akCtx() : {};
    (RD.list || []).filter(r => r.due && r.due >= TODAY && diffDays(TODAY, r.due) <= 7).forEach(r => {
      const k = typeof akKey === "function" ? akKey(r, "radar", c) : "";
      if (k && ((typeof WSK === "object" && WSK.seen.has(k)) || (typeof akMuted === "function" && akMuted(k)))) return;
      if (k && typeof WSK === "object") WSK.seen.add(k);
      L.push({ d:r.due, k:r.prio === "حرج" ? "bad" : "warn", t:String(r.title || ""), s:`${wsWhen(r.due)}${r.reason ? " · " + r.reason : ""}`, nx:String(r.action || ""), open:"rd251:" + rdKey(r), l:"معالجة", _ak:k }); });
    L.sort((a, b) => String(a.d).localeCompare(String(b.d))); } catch (e) { logErr("add251:34", e); }
  return L; };

/* «حالة القسم» للمدير: «تصريح ساري» (كان في «الأرقام» المكررة) */
const _wsDept251 = wsDept;
wsDept = function(){ const h = _wsDept251.apply(this, arguments); if (!h) return h;
  const n = (S.permits || []).filter(p => !p.revoked && (!p.until || p.until >= TODAY)).length;
  return h.replace(/(<div class="ws-kg">[\s\S]*?)(<\/div>)/, `$1<button type="button" class="ws-k" data-wsopen="permits"><b class="num">${n}</b><span>تصريح ساري</span></button>$2`); };

/* شريط «إنجازي هذا الشهر» (من «لوحتي» و«الترحيب») */
function h251Month(){ const W = typeof myWork === "function" ? myWork() : null; if (!W) return "";
  const tot = W.doneN + W.openN, pct = tot ? Math.round(W.doneN / tot * 100) : null;
  const pm = typeof canPermit === "function" && canPermit() && Array.isArray(W.permMine) ? W.permMine.length : null;
  const it = (v, l, go) => `<button type="button" class="ws-mi" data-wsopen="${go}"><b class="num">${esc(String(v))}</b><span>${esc(l)}</span></button>`;
  return `<div class="ws-mo" role="group" aria-label="إنجازي هذا الشهر">${it(pct == null ? "—" : pct + "%", "إنجاز الشهر", "tasks")}${it(W.doneN, "مهام أنجزتها هذا الشهر", "tasks")}${pm == null ? "" : it(pm, "تصاريح أصدرتها هذا الشهر", "permits")}</div>`; }

function home251(){
  const V = document.getElementById("view"); if (!V) return; const top = V.querySelector(":scope > .ws-top"); if (!top) return;
  const today = top.querySelector(":scope > .ws-today");
  let store = V.querySelector(":scope > .hm-store");
  if (!store) { store = document.createElement("div"); store.className = "hm-store"; store.hidden = true; store.setAttribute("aria-hidden", "true"); V.appendChild(store); }
  /* الإحاطة دائمًا بعد «ماذا عليّ اليوم» (كانت تسقط أسفل الرئيسية إذا رُسمت بعد تحميل الرادار) */
  const brief = V.querySelector(".rd-brief");
  const ai = V.querySelector(":scope .ai-card:not(.ask-card)");
  if (ai && brief) { ai.classList.add("ai251"); const bh = brief.querySelector(":scope > .rd-bh"); if (bh && bh.nextElementSibling !== ai) bh.after(ai); }
  brief?.querySelectorAll(".rd-side > .rd-col").forEach(c => { if (/^مواعيد قريبة/.test((c.querySelector(".rd-ch > span")?.textContent || "").trim())) c.hidden = true; });
  const H = V.querySelector(":scope > .home");
  const nf = V.querySelector(".nf-card");
  const week = H || top ? [...V.querySelectorAll(".panel")].find(p => /الأيام السبعة/.test(p.querySelector(".panel-h h3")?.textContent || "")) : null;
  const sc = top.querySelector(":scope > .ws-sc-p");
  let dept = top.querySelector(":scope > .ws-dept");
  const st = V.querySelector(".ht-stats");
  if (st && dept && !dept.classList.contains("ws251-st")) store.appendChild(st);
  else if (st && !dept) { dept = document.createElement("section"); dept.className = "panel ws-dept ws251-st"; dept.setAttribute("aria-label", "أرقام القسم");
    dept.innerHTML = `<div class="ws-h"><div><h3>أرقام القسم</h3><span class="ws-sum">صورة سريعة لما يجري في القسم الآن</span></div></div>`; dept.appendChild(st); }
  /* المكرر وظيفيًا يُحفظ مخفيًا: الترحيب والأولويات ولوحتي (بنودها الفريدة صارت في «ماذا عليّ اليوم») */
  V.querySelectorAll(":scope .hx, :scope .ht-duo").forEach(el => { if (el.parentElement !== store) store.appendChild(el); });
  if (ai && !brief && today && ai.parentElement !== top) today.after(ai);
  top.append(...[today, brief, !brief ? ai : null, nf, week, sc, dept].filter(Boolean));
  V.querySelector(":scope > details.hm")?.setAttribute("hidden", "");
  if (today && !today.querySelector(".ws-mo")) { const h = today.querySelector(":scope > .ws-h");
    h?.insertAdjacentHTML("afterend", h251Month());
    const all = h?.querySelector(":scope > .ws-all");
    if (all) { const box = document.createElement("div"); box.className = "ws-ha"; all.before(box); box.insertAdjacentHTML("beforeend", `<button type="button" class="btn btn-ghost ws-all" data-ws251prio>كل الأولويات</button>`); box.appendChild(all); } }
}
/* add243 يستدعي homeMore بعد الرسم وبعد 400 و1500 ملي ثانية: نفس الاستدعاءات تذهب للترتيب الجديد */
homeMore = function(){ try { home251(); } catch (e) { console.warn("home251", e); } };

/* تنفيذ إجراء بند أولوية بالسمات نفسها التي تستعملها «أولويات اليوم» (data-go/data-f، data-prio-open، data-tkfrom) */
function h251Act(p){ if (!p || !p.act) return; const a = p.act, b = document.createElement("button"); b.type = "button"; b.hidden = true;
  if (a.go) { b.dataset.go = a.go; if (a.f) b.dataset.f = JSON.stringify(a.f); } else if (a.open) b.dataset.prioOpen = a.open; else if (a.tkfrom) b.dataset.tkfrom = a.tkfrom; else return;
  document.body.appendChild(b); try { b.click(); } finally { b.parentNode && b.parentNode.removeChild(b); } }
document.addEventListener("click", ev => {
  const t = ev.target.closest('[data-wsopen^="prio251:"],[data-wsopen^="rd251:"],[data-ws251prio]'); if (!t) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  if (t.dataset.ws251prio !== undefined) { if (typeof prioPanel === "function") openDrawer("كل الأولويات", `<div class="prio251">${prioPanel()}</div>`, `<button type="button" class="btn btn-ghost" data-close>إغلاق</button>`); return; }
  const v = t.dataset.wsopen;
  if (v.startsWith("prio251:")) return h251Act(H251.prio[+v.slice(8)]);
  const k = v.slice(6), r = typeof pcRdFind === "function" ? pcRdFind(k) : null;
  if (r && typeof pcRdGo === "function") return pcRdGo(r);
  go("radar"); }, true);
/* أزرار داخل درج «كل الأولويات» تغلقه قبل الانتقال */
document.addEventListener("click", ev => { if (ev.target.closest("#drawer .prio251 [data-go]")) setTimeout(() => { if (!$("#drawer").hidden && $("#drawer .prio251")) closeDrawer(); }, 0); });

/* ================= رؤوس الصفحات الكبيرة: وصف موحد + إزالة المؤشر المكرر ================= */
const PGH251 = {
  txc:"كل معاملة في مكان واحد: كتب وثيقة والموافقات وطلبات المنسقين، بخطها الزمني وخطوتها التالية.",
  radar:"الحالات التي تحتاج تدخلًا من كل مصادر النظام، مرتبة بالأولوية والأثر والمهلة.",
  oblig:"ما يستحق على القسم بمواعيده: المتأخر، وما يحل هذا الأسبوع، وما يحل هذا الشهر.",
  p360:"ملف موحد لخطيب أو منسق أو جالية أو مسجد: بياناته وأنشطته ومعاملاته المرتبطة.",
  report:"التقرير الشهري لأنشطة القسم، جاهز للطباعة والحفظ بصيغة PDF أو Word.",
  stats:"مؤشرات الأنشطة والجاليات والمساجد بالأرقام، مع المقارنة بالشهر السابق.",
};
function pgHead251(v){ const V = document.getElementById("view"); if (!V) return;
  const d = PGH251[v]; if (d && !V.querySelector(":scope > .pg-h")) {
    const h = document.createElement("header"); h.className = "pg-h"; h.innerHTML = `<p class="pg-d">${esc(d)}</p>`;
    const bar = V.querySelector(":scope > .vg-bar"); if (bar) bar.after(h); else V.prepend(h); }
  /* الرادار: «مفتوحة» و«مؤجلة» هي أعداد تبويبي «النشطة» و«المؤجلة» نفسها، فلا تُكرر في المؤشرات */
  if (v === "radar") V.querySelectorAll(":scope > .rd2-ms > .rd2-m").forEach(m => { if (/^(مفتوحة|مؤجلة)$/.test((m.querySelector("span")?.textContent || "").trim())) m.hidden = true; });
  document.body.classList.toggle("pgh251", !!d || ["exec", "myinbox"].includes(v));
}
/* ARC-02: سجل hooks بدل الغلاف (_afterRender251) */
hookOn("afterRender:chain", function(v){ try { pgHead251(v); } catch (e) { console.warn("pgHead251", e); } }, "add251:ar1");
