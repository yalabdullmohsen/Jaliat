/* ===== v57: Watheqa letters sorted by who wrote them: our requests to the mosque administrations vs their replies (approval / refusal) ===== */
/* the database classifies every letter by its signer (trigger wq_classify): dir = out | in | internal, kind = طلب | صادر | موافقة | رفض | رد | وارد | داخلي */
/* B20: wqDir في add17 يقرأ dir وحده (الداخلي «داخلي» لا «وارد»، وبلا dir «غير محدد» لا تخمين من النص) */
const WQK = { "طلب":["طلب منّا", "out"], "صادر":["صادر منّا", "out"], "موافقة":["موافقة", "ok"], "رفض":["رفض", "bad"], "رد":["رد", "t1"], "وارد":["وارد", "t1"], "داخلي":["داخلي", ""] };
const WQK_TABS = [["", "الكل", null], ["req", "طلباتنا لإدارات المساجد", ["طلب"]], ["ok", "موافقات وصلتنا", ["موافقة"]], ["no", "رفض", ["رفض"]], ["rep", "ردود أخرى", ["رد"]]];
const wqWhoTo = w => wqClean(w.to_whom).replace(/^مدير\s+/, "").replace(/^[إا]دار[ةه]\s+/, "");
function wqDayHTML(base){
  const T = base.filter(w => wqDate(w) === TODAY), out = T.filter(w => w.kind === "طلب"), rep = T.filter(w => ["موافقة", "رفض", "رد"].includes(w.kind));
  const ok = rep.filter(w => w.kind === "موافقة").length, no = rep.filter(w => w.kind === "رفض").length;
  const row = w => `<button type="button" class="wqk-r" data-wq="${esc(w.id)}"><span class="chip ${WQK[w.kind]?.[1] || ""}">${WQK[w.kind]?.[0] || ""}</span><b>${esc(w.subj || "")}</b><span class="s">${w.dir === "out" ? "إلى " + esc(wqWhoTo(w)) : "من " + esc(wqFrom(w))} · <bdi dir="ltr">${esc(w.no || "")}</bdi></span></button>`;
  return `<div class="wqk-day"><div class="wqk-h"><b>اليوم في وثيقة</b><span>أرسلنا ${arCount(out.length, "طلب", { acc:1 })} لإدارات المساجد · وصلنا ${arCount(ok, "موافقة", { acc:1 })} و${no} رفض${rep.length - ok - no ? ` و${arCount(rep.length - ok - no, "رد", { acc:1, adj:"آخر" })}` : ""}</span></div>
    ${out.length + rep.length ? `<div class="wqk-l">${[...rep, ...out].map(row).join("")}</div>` : `<span class="s">لا جديد اليوم.</span>`}</div>`; }
const wqkNow = () => WQK_TABS.find(t => t[0] === (S.f.wqk || "")) || WQK_TABS[0];
function wqkPane(){ const base = S.wq.filter(wqIsJal), k = wqkNow(), cnt = t => t[2] ? base.filter(w => t[2].includes(w.kind)).length : base.length;
  return `<div class="wqk panel"><div class="panel-b">${wqDayHTML(base)}
    <div class="seg wqk-seg">${WQK_TABS.map(t => `<button type="button" class="${t === k ? "on" : ""}" data-wqk="${t[0]}">${t[1]} <span class="num">${cnt(t)}</span></button>`).join("")}</div></div></div>`; }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-wqk]"); if (!t) return; S.f.wqk = t.dataset.wqk; S.f.wqt = "all"; render(); });

