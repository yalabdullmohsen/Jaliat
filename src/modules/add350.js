/* ================= v378: فصل حسابات المستخدمين وعرضها بوضوح (قرار يوسف 15/12/2026) =================
   • الموظف العادي لا يرى صفحة المستخدمين.
   • مدير القسم: حسابات قسمه فقط. المراقبة: حسابات الأقسام التابعة لها (اطلاع فقط، صفحة «الحسابات»).
   • مدير الإدارة: كل الأقسام، كل قسم في تبويب منفصل. يوسف (مدير النظام) وحده يرى أيضًا تبويب «كل الحسابات معًا».
   الفصل الحقيقي في القاعدة: سياسة profiles (dept_ok) ودالة profile_names (أسماء نطاقي فقط). ================= */
const AC350_NAMES = () => ({ ...Object.fromEntries((typeof DEPT_LIST !== "undefined" ? DEPT_LIST : []).map(([c, n]) => [c, n.replace(/^قسم /, "")])),
  com_m:"الجاليات (رجال)", com_w:"الجاليات (نساء)", daw_w:"التعريف بالإسلام (نساء)", daw_m:"التعريف بالإسلام (رجال)", all:"الإدارة العامة", ctl_com:"مراقبة الجاليات", ctl_ext:"مراقبة العلاقات الخارجية" });
const ac350Role = p => p.role === "admin" ? (p.dept === "all" ? (p.username === "yousef" ? "مدير النظام" : "مدير الإدارة") : "مدير القسم") : (ROLE_AR[p.role] || "—");
const ac350Sys = () => S.me?.username === "yousef" && S.admin;
const ac350Mon = () => !S.admin && !!S.me && (S.me.dept === "all" || String(S.me.dept || "").startsWith("ctl_"));
const ac350Scope = p => { const me = S.me?.dept || "com_m", c = p.dept || "com_m"; if (me === "all") return true; if (me === c) return true; return (typeof DP !== "undefined" ? DP.depts : []).some(d => d.code === c && d.parent === me); };
function ac350Body(ro){
  const N = AC350_NAMES(), L = (S.profiles || []).filter(p => !p._ext && ac350Scope(p));
  const secs = [...new Set(L.map(p => p.dept || "com_m"))].sort((a, b) => (a === "all" ? -1 : b === "all" ? 1 : (N[a] || a).localeCompare(N[b] || b, "ar")));
  const tab = S.f.acs && (S.f.acs === "*" ? ac350Sys() : secs.includes(S.f.acs)) ? S.f.acs : (secs.length > 1 ? secs.find(s => s === S.me?.dept) || secs.find(s => s !== "all") || secs[0] : secs[0]);
  const rows = tab === "*" ? L : L.filter(p => (p.dept || "com_m") === tab);
  const rc = { admin:"gold", editor:"ok", viewer:"" };
  const tabs = secs.length > 1 || ac350Sys() ? `<div class="seg ac350-tabs">${ac350Sys() ? `<button type="button" data-acs="*" class="${tab === "*" ? "on" : ""}">كل الحسابات <span class="num">${esc(L.length)}</span></button>` : ""}${secs.map(s => `<button type="button" data-acs="${esc(s)}" class="${tab === s ? "on" : ""}">${esc(N[s] || s)} <span class="num">${esc(L.filter(p => (p.dept || "com_m") === s).length)}</span></button>`).join("")}</div>` : "";
  const card = p => `<div class="ac350-c"${ro ? "" : ` data-user="${esc(p.id)}" role="button" tabindex="0"`}>
      <div class="ac350-h"><b>${esc(p.name || p.username || "—")}</b>${p.id === S.me.id ? ` <span class="chip">أنت</span>` : ""}<span class="chip ${esc(rc[p.role] || "")}">${esc(ac350Role(p))}</span></div>
      <div class="ac350-m"><span>${esc(p.title || "بلا مسمى")}</span>${tab === "*" ? `<span>${esc(N[p.dept] || p.dept || "")}</span>` : ""}<span dir="ltr">${esc(p.username || "")}</span></div>
      <div class="ac350-f">${p.active ? `<span class="chip ok">فعّال</span>` : `<span class="chip bad">موقوف</span>`}${S.online.includes(p.id) ? `<span class="chip ok">متصل الآن</span>` : ""}</div></div>`;
  return `${ro ? `<div class="check"><b>اطلاع فقط</b><span>تعرض لك حسابات الأقسام التابعة لك. الإضافة والتعديل لمدير القسم.</span></div>` : ""}${tabs}
    <div class="toolbar">${ro ? "" : `<button class="btn btn-primary" data-new="user"><svg width="16" height="16"><use href="#i-plus"/></svg>إضافة مستخدم</button>`}<span class="count">${arCount(rows.length, "مستخدم")}</span></div>
    <div class="ac350-g">${rows.map(card).join("") || `<div class="empty">لا توجد حسابات.</div>`}</div>`;
}
vUsers = function(){ return (typeof arPanel === "function" ? arPanel() : "") + ac350Body(false); };
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-acs]"); if (!t) return; S.f.acs = t.dataset.acs; render(); });
/* صفحة «الحسابات» للمراقبة (اطلاع فقط) */
TITLES.accts = "الحسابات";
function ac350Nav(){ if (!ac350Mon()) return; const nav = $("#nav"); if (!nav || nav.querySelector('[data-nav="accts"]')) return; const h = nav.querySelector('button[data-nav="home"]'); if (!h) return;
  h.insertAdjacentHTML("afterend", `<button data-nav="accts"><svg><use href="#i-users"/></svg><span>الحسابات</span></button>`); }
hookOn("afterRender:pre", function(){ ac350Nav(); }, "add350:nav");
const _render350 = render;
render = function(){ if (S.view !== "accts") return _render350.apply(this, arguments);
  if (!ac350Mon()) { S.view = "home"; return _render350.apply(this, arguments); }
  $("#title").textContent = TITLES.accts; $("#add-act").hidden = true; $("#view").innerHTML = ac350Body(true);
  if (typeof afterRender === "function") afterRender("accts"); };
