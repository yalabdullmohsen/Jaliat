/* ================= v224: لوحة القيادة التنفيذية للمدير ورئيس القسم =================
   المصدر الوحيد: exec_dashboard() في الخادم بصلاحيات المستدعي (RLS والأقسام)، أعداد مجمّعة على كل الصفوف ومعها مصدر كل رقم (الجدول والشرط).
   كل مؤشر زر ينقل إلى السجلات التي تكوّنه: go(view) مع فلتر الصفحة نفسها، أو الرادار مفلترًا بالنوع، أو مركز الصحة.
   تربط بالموجود ولا تكرره: الرادار (RD وradar_items) للاختناقات، المكافآت (SR/RH وfinance_gaps)، مركز الصحة (healthOpen).
   عبء العمل = عدد المهام المفتوحة لكل موظف فقط، بلا تقييم أداء ولا أي مقياس نقرات. إضافة مؤشر: مفتاح في الدالة + سطر في EX_GO + بطاقة في exSec. */
TITLES.exec = "لوحة القيادة";
/* v379: المراقبة ومدير الإدارة بصفة اطلاع يتابعون اللوحة بلا تعديل (is_observer في الخادم)؛ وصحة النظام للمدير فقط */
function isObserver(){ return S.me?.role === "viewer" && (S.me.dept === "all" || String(S.me.dept || "").startsWith("ctl_")); }
const exCan = () => !!S.admin || isObserver();
const EX = { d:null, busy:false, err:"", at:0, src:false };
async function exLoad(){ if (EX.busy) return; EX.busy = true;
  const { data, error } = await sb.rpc("exec_dashboard"); EX.busy = false; EX.at = Date.now();
  EX.err = error ? (error.code === "42501" ? "لوحة القيادة للمدير ورئيس القسم والمراقبة فقط" : "تعذّر تحميل لوحة القيادة الآن، وبقية الصفحات تعمل كالمعتاد") : "";
  if (!error) EX.d = data || {}; }
/* مرة كل 3 دقائق على الأكثر، نجح التحميل أو فشل (لا حلقة تحميل عند الخطأ) */
function exEnsure(){ if (EX.busy || (EX.at && Date.now() - EX.at < 18e4)) return; exLoad().then(() => { if (S.view === "exec" && $("#drawer").hidden) render(); }); }
const exN = k => +(EX.d?.[k]?.n ?? 0);
/* الانتقال: فلاتر الصفحات القائمة (S.f) أو حالة وحداتها (RD وSR وRH) */
const exRadar = k => () => { RD.fp = ""; RD.fk = k; RD.at = 0; go("radar"); };
const exActs = st => () => go("acts", { st, q:"", type:"", comm:"", gov:"", day:"" });
const exRew = tab => () => { SR.tab = tab; if (tab === "hist" && EX.d?.rw_last?.m && typeof RH !== "undefined") RH.m = EX.d.rw_last.m;
  if (tab === "grid" && EX.d?.fri_prev) { const [y, m] = EX.d.fri_prev.split("-").map(Number); SR.y = y; SR.m = m - 1; } go("rewards"); };
const EX_GO = {
  req_new:() => go("inbox", { rqt:"جديد" }), req_open:() => go("inbox", { rqt:"open" }), req_done:() => go("inbox", { rqt:"معتمد" }),
  req_rej:() => go("inbox", { rqt:"مرفوض" }), req_wait:() => go("inbox", { rqt:"بانتظار الموافقة" }), req_late:exRadar("coord_request"), portal_pending:() => go("portal"),
  task_open:() => go("tasks", { tkt:"team" }), task_late:exRadar("task_overdue"), task_mgr:exRadar("task_overdue"),
  ap_valid:() => go("docs", { aptab:"valid" }), ap_soon:() => go("docs", { aptab:"soon" }),
  pm_valid:() => go("permits", { ptab:"all" }), pm_soon:exRadar("permit_expiring"), pm_need:() => go("permits", { ptab:"need" }),
  act_up:exActs("قادم"), act_run:exActs("run"), act_soon:exActs("ينتهي قريباً"), act_ended:exActs("منتهٍ"), act_nodate:() => go("fix", { fxk:"date" }),
  comm_n:() => go("comms"), comm_live:() => go("comms"), coord_active:() => go("coords"), comm_norep:() => go("portal"), rep_unseen:() => go("portal"),
  fri_slots:() => go("fsched"), fri_next_ok:() => go("fsched"), fri_next_miss:exRadar("friday_no_khatib"), fri_prev_rec:exRew("grid"), fri_prev_miss:exRew("grid"),
  rw_last:exRew("hist"), rw_recon:exRew("hist"), rw_gaps:exRadar("finance_gap"),
  dq_total:() => go("fix", { fxk:"" }), dq_mosque:() => go("fix", { fxk:"mos" }), dq_lect:() => go("fix", { fxk:"lect" }), dq_time:() => go("fix", { fxk:"time" }), dq_days:() => go("fix", { fxk:"days" }),
  health_open:() => healthOpen(), health_crit:() => healthOpen(),
};
/* المصدر: اسم الجدول باتجاه لاتيني ثم الشرط، فلا يختلط النص العربي بالإنجليزي */
const exSrc = (src, cls = "") => { const s = String(src || ""), i = s.indexOf(": ");
  return `<span class="ex-src${cls}">${i > 0 ? `<code dir="ltr">${esc(s.slice(0, i))}</code> ${esc(s.slice(i + 2))}` : esc(s)}</span>`; };
/* بطاقة رقم: tone = bad/warn/ok/gold أو فارغ؛ النغمة تظهر فقط إن كان الرقم > 0 */
const exT = (k, label, tone, opt = {}) => { const m = EX.d?.[k] || {}, n = opt.v ?? m.n ?? 0, on = tone && +n > 0 ? " " + tone : "";
  return `<button type="button" class="ex-t${on}" data-exgo="${esc(k)}" aria-label="${esc(label)}: ${esc(String(n))}">
    <span class="ex-l">${esc(label)}</span><b class="ex-n num">${esc(String(n))}</b>${opt.sub ? `<span class="ex-sub">${esc(opt.sub)}</span>` : ""}${exSrc(m.src)}</button>`; };
const exSec = (cls, title, note, body) => `<section class="ex-sec ${cls}" aria-label="${esc(title)}"><header class="ex-h"><h3>${esc(title)}</h3>${note ? `<span class="ex-note">${note}</span>` : ""}</header>${body}</section>`;
/* شريط التوزيع: أجزاء متناسبة بلا أرقام مكررة */
const exBar = parts => { const tot = parts.reduce((s, p) => s + p[1], 0) || 1;
  return `<div class="ex-bar" role="img" aria-label="${esc(parts.map(p => `${p[0]} ${p[1]}`).join("، "))}">${parts.filter(p => p[1] > 0).map(p => `<i class="${p[2]}" style="width:${(p[1] / tot * 100).toFixed(2)}%" title="${esc(p[0])}: ${p[1]}"></i>`).join("")}</div>`; };
const exMeter = (a, b) => { const p = b ? Math.round(a / b * 100) : 0; return `<div class="ex-meter" role="img" aria-label="${p}%"><i style="width:${p}%"></i></div>`; };
const exMon = ym => ym ? monLabel(ym) : "—";

function vExec(){
  if (!exCan()) return `<div class="panel ex-empty">لوحة القيادة للمدير ورئيس القسم والمراقبة فقط</div>`;
  exEnsure();
  if (!EX.d && !EX.err) return `<div class="loading">جارٍ تجهيز لوحة القيادة…</div>`;
  if (!EX.d) return `<div class="panel ex-empty">${esc(EX.err)} <button type="button" class="btn btn-ghost" data-exref>إعادة المحاولة</button></div>`;
  const d = EX.d, at = new Date(d.at || Date.now()), t = kwClock(at);   /* COH-1: مصدر وقت الكويت الموحّد (add400) */
  /* v379: كل قسم يرى بطاقات عمله فقط: الخطب والمكافآت لقسم الرجال، والمنسقون والطلبات لا وجود لها في التعريف بالإسلام */
  const sec = typeof jlSec === "function" ? jlSec() : "com_m", noFri = sec !== "com_m", noCo = sec === "daw_w";
  const dpt = "قسم " + (JL_NAMES[d.dept] || JL_NAMES[sec]);
  const attn = ["req_late", "task_late", "pm_need", "pm_soon", "fri_next_miss", "rw_gaps", "rw_recon", "health_crit"].filter(k => exN(k) > 0 && !(noFri && /^(fri|rw)_/.test(k)) && !(noCo && k === "req_late") && !(k === "health_crit" && !S.admin)).length;
  const run = exN("act_run"), up = exN("act_up"), end = exN("act_ended"), nod = exN("act_nodate");
  const slots = exN("fri_slots"), nOk = exN("fri_next_ok"), pRec = exN("fri_prev_rec");
  const bn = (d.bottlenecks || []).slice(0, 6), maxB = Math.max(1, ...bn.map(b => b.n));
  const wl = (d.workload || []), maxW = Math.max(1, ...wl.map(w => w.open));
  const head = `<div class="ex-top">
      <div class="ex-ttl"><span class="ex-kick">${esc(dpt)}</span><span class="ex-sum">${attn ? `<b class="num">${attn}</b> ${attn === 1 ? "مؤشر يحتاج انتباهًا" : "مؤشرات تحتاج انتباهًا"}` : "لا مؤشرات تحتاج انتباهًا"} · آخر تحديث ${esc(t)}</span></div>
      <div class="ex-tools"><button type="button" class="btn btn-ghost" data-exsrc aria-pressed="${EX.src}">${EX.src ? "إخفاء المصادر" : "مصدر كل رقم"}</button><button type="button" class="btn btn-ghost" data-exref>تحديث</button></div></div>`;
  const reqs = exSec("ex-w6", "الطلبات والمعاملات", "طلبات المنسقين وطلبات البوابة", `<div class="ex-ts">
      ${exT("req_new", "طلبات جديدة", "gold")}${exT("req_open", "طلبات مفتوحة", "")}${exT("req_late", "متأخرة أكثر من 3 أيام", "bad")}${exT("req_done", "معتمدة", "ok")}${exT("req_rej", "مرفوضة", "")}
      ${exT("req_wait", "بانتظار الموافقة", "warn")}${exT("portal_pending", "طلبات البوابة المعلّقة", "warn")}</div>`);
  const perm = exSec(noCo ? "ex-w12" : "ex-w6", "الموافقات والتصاريح", "", `<div class="ex-ts">
      ${exT("ap_valid", "موافقات سارية", "")}${exT("ap_soon", "موافقات تنتهي خلال 14 يومًا", "warn")}${exT("pm_need", "أنشطة تنتظر تصريحًا", "bad")}
      ${exT("pm_valid", "تصاريح سارية", "")}${exT("pm_soon", "تصاريح تنتهي خلال 14 يومًا", "warn")}</div>`);
  const acts = exSec("ex-w12", "الأنشطة", "بالحالة الفعلية المشتقة من التواريخ والموافقة", `${exBar([["قادمة", up, "t1"], ["جارية", run - exN("act_soon"), "ok"], ["تنتهي قريبًا", exN("act_soon"), "warn"], ["منتهية", end, "mute"], ["بلا تاريخ", nod, "bad"]])}
      <div class="ex-ts ex-ts5">${exT("act_up", "قادمة", "")}${exT("act_run", "جارية", "")}${exT("act_soon", "تنتهي خلال 14 يومًا", "warn")}${exT("act_ended", "منتهية", "")}${exT("act_nodate", "بلا تاريخ", "bad")}</div>`);
  const comms = exSec("ex-w6", "الجاليات والمنسقون", "", `<div class="ex-ts">
      ${exT("comm_n", "الجاليات", "")}${exT("comm_live", "جاليات لها نشاط جارٍ", "")}${exT("coord_active", "منسقون نشطون", "")}
      ${exT("comm_norep", "جاليات بلا تقرير منذ 60 يومًا", "warn")}${exT("rep_unseen", "تقارير لم تُقرأ", "gold")}</div>`);
  const fri = exSec("ex-w6", "خطب الجمعة", "", `<div class="ex-fri">
      <div class="ex-fc"><div class="ex-fh"><span>الجمعة القادمة</span><b class="num">${esc(fmt(d.fri_next))}</b></div>${exMeter(nOk, slots)}
        <div class="ex-ts ex-ts2">${exT("fri_next_ok", "مساجد مغطاة", "ok", { sub:`من ${slots}` })}${exT("fri_next_miss", "بلا خطيب", "bad")}</div></div>
      <div class="ex-fc"><div class="ex-fh"><span>الجمعة الماضية</span><b class="num">${esc(fmt(d.fri_prev))}</b></div>${exMeter(pRec, slots)}
        <div class="ex-ts ex-ts2">${exT("fri_prev_rec", "خطب مسجّلة", "ok", { sub:`من ${slots}` })}${exT("fri_prev_miss", "لم تُسجّل", "warn")}</div></div></div>`);
  const rw = d.rw_last || {};
  const rew = exSec("ex-w6", "المكافآت", "", `<div class="ex-ts">
      ${exT("rw_last", "آخر شهر معتمد", "", { v:rw.m ? exMon(rw.m) : "لا اعتماد بعد", sub:rw.m ? `النسخة ${rw.v || 1} · ${arCount(rw.n || 0, "خطيب")}` : (d.rw_hist?.m ? `آخر كشف في السجل: ${exMon(d.rw_hist.m)}` : "") })}
      ${exT("rw_recon", "فروق المطابقة", "warn")}${exT("rw_gaps", "أشهر غائبة (فجوات)", "bad")}</div>`);
  const dq = exSec("ex-w6", "جودة البيانات", "الأنشطة الجارية الناقصة", `<div class="ex-ts">
      ${exT("dq_total", "أنشطة ناقصة", "warn")}${exT("dq_mosque", "بلا مسجد", "warn")}${exT("dq_lect", "بلا محاضر", "warn")}${exT("dq_time", "بلا وقت", "warn")}${exT("dq_days", "بلا أيام", "warn")}</div>`);
  const bot = exSec("ex-w6", "الاختناقات", "أكثر حالات الرادار عددًا وأقدمها", bn.length ? `<div class="ex-rows">${bn.map(b => `<button type="button" class="ex-r" data-exrd="${esc(b.kind)}">
      <span class="ex-rl">${esc(RD_K[b.kind] || b.kind)}${b.crit ? ` <span class="chip bad">${b.crit} حرجة</span>` : ""}</span>
      <span class="ex-rb"><i style="width:${(b.n / maxB * 100).toFixed(1)}%"></i></span><b class="num">${b.n}</b><span class="ex-ro">${b.oldest ? "منذ " + esc(fmt(b.oldest)) : ""}</span></button>`).join("")}</div>
      ${exSrc(d.bottlenecks_src, " ex-srcb")}` : `<div class="ex-none">لا اختناقات الآن ✓</div>`);
  const tk = `<div class="ex-ts ex-ts3">${exT("task_open", "مهام مفتوحة", "")}${exT("task_late", "متأخرة", "bad")}${exT("task_mgr", "تنتظر المدير", "gold")}</div>`;
  const work = exSec("ex-w6", "المهام وتوزيع عبء العمل", "المهام المفتوحة لكل موظف (عدد فقط)", tk + (wl.length ? `<div class="ex-rows">${wl.map(w => `<button type="button" class="ex-r" data-exgo="task_open">
      <span class="ex-rl">${esc(whoName(w.uid))}</span><span class="ex-rb"><i style="width:${(w.open / maxW * 100).toFixed(1)}%"></i></span><b class="num">${w.open}</b><span class="ex-ro">${w.late ? `<span class="chip bad">${w.late} متأخرة</span>` : ""}</span></button>`).join("")}</div>
      ${exSrc(d.workload_src, " ex-srcb")}` : `<div class="ex-none">لا مهام مفتوحة على الفريق</div>`));
  const hl = !S.admin ? "" : exSec("ex-w12 ex-hl", "صحة النظام", "", `<div class="ex-ts ex-ts2">${exT("health_open", "أحداث مفتوحة", "warn")}${exT("health_crit", "أحداث حرجة", "bad")}</div>`);
  const cards = [noCo ? "" : reqs, perm, acts, noFri ? "" : fri, noCo ? "" : comms, bot, work, noFri ? "" : rew, dq, hl];
  return `<div class="ex${EX.src ? " ex-show-src" : ""}">${head}<div class="ex-grid">` + cards.join("") + `</div>
    <p class="ex-foot">كل رقم يُحسب في الخادم على كل السجلات وفق صلاحياتك وقسمك الحالي، واضغط أي رقم لفتح السجلات التي تكوّنه.</p></div>`; }

const _render220 = render;
render = function(){ if (S.view !== "exec") return _render220.apply(this, arguments);
  $("#title").textContent = TITLES.exec; const aa = $("#add-act"); if (aa) aa.hidden = true; $("#view").innerHTML = vExec(); if (typeof afterRender === "function") afterRender("exec"); };
/* مدخل القائمة للمدير بعد «الرئيسية» مباشرة، ولوحة الأوامر، ورابط من صفحة الإحصائيات */
/* ARC-02: سجل hooks بدل الغلاف (_afterRender220) */
hookOn("afterRender:chain", function(v){ const nav = $("#nav"); if (!nav || !exCan()) return;
  let b = nav.querySelector('[data-nav="exec"]');
  if (!b) { nav.querySelector('button[data-nav="home"]')?.insertAdjacentHTML("afterend", `<button data-nav="exec"><svg><use href="#i-chart"/></svg><span>لوحة القيادة</span></button>`); b = nav.querySelector('[data-nav="exec"]'); }
  b?.setAttribute("aria-current", v === "exec" ? "page" : "false"); }, "add220:ar1");
const _vStats220 = vStats;
vStats = function(){ const h = _vStats220(); return exCan() ? `<div class="panel ex-link"><span>لوحة القيادة التنفيذية: مؤشرات القسم كلها في صفحة واحدة، وكل رقم يفتح سجلاته.</span><button type="button" class="btn btn-primary" data-go="exec">فتح لوحة القيادة</button></div>` + h : h; };
hookOn("palAll", A0 => { const A = A0; if (exCan()) A.unshift({ g:"الصفحات", t:"لوحة القيادة التنفيذية", s:"مؤشرات القسم للمدير", ic:"i-chart", run:() => go("exec"), txt:"لوحة القيادة التنفيذية مؤشرات المدير رئيس القسم ملخص اداء احصاءات" }); return A; }, "add220:_palAll220");
document.addEventListener("click", ev => { const t = ev.target.closest("[data-exgo],[data-exrd],[data-exref],[data-exsrc]"); if (!t) return; ev.preventDefault();
  if (t.dataset.exgo !== undefined) { const f = EX_GO[t.dataset.exgo]; return f && f(); }
  if (t.dataset.exrd !== undefined) return exRadar(t.dataset.exrd)();
  if (t.dataset.exsrc !== undefined) { EX.src = !EX.src; return render(); }
  EX.at = 0; exLoad().then(render); });
