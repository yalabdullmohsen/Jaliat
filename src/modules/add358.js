/* ================= v387 (طلبات يوسف 16/12/2026) =================
   1) الكتب الإدارية لا تُعرض في أي مكان (وثيقة، البحث، المساعد): تبقى كتب الجاليات وما يرتبط بها من ردود فقط. لا حذف من القاعدة.
   2) التصاريح حسب الدرس: تبويب «حسب الجالية والمنسق» (العنوان هو الدرس لا رقم التصريح، الساري ظاهر وما قبله تحته)،
      و«تحتاج تصريح» لكل الموظفين مع ما ينقص كل درس، وزر «إرفاق تصريح» لتصريح جاهز من خارج النظام (PDF أو صورة، حتى 6 أشهر). */
function wqKeepJal(L){ const keep = new Set(), nos = new Set(), ids = new Set(); for (const w of L) if (wqIsJal(w) || docBy[w.no]) { keep.add(w.id); ids.add(w.id); if (w.no) nos.add(String(w.no)); }
  for (const w of L) if (keep.has(w.id)) for (const r of w.refs || []) nos.add(String(r));
  return L.filter(w => keep.has(w.id) || (w.parent && ids.has(w.parent)) || (w.no && nos.has(String(w.no).split("-").slice(0, 2).join("-"))) || (w.refs || []).some(r => nos.has(String(r)))); }
{ const _l = loadWq; loadWq = async function(){ await _l.apply(this, arguments); S.wq = wqKeepJal(S.wq || []); }; }
hookOn("boot9", () => { S.wq = wqKeepJal(S.wq || []); }, "add358:wq");

/* ---------- ما ينقص الدرس قبل إصدار تصريحه ---------- */
function permitMiss(e){ const m = []; if (!String(e.lect || "").trim()) m.push("اسم المحاضر"); if (!e.mosque && !e.mosRaw) m.push("المسجد"); if (!e.daily && !(e.days || []).length) m.push("اليوم"); if (!String(e.time || "").trim()) m.push("الوقت");
  if (!coFor(e.comm).length) m.push("منسق الجالية"); return m; }
const pmMissHtml = e => { const m = permitMiss(e); return m.length ? `<span class="chip bad pl-miss">ينقصه: ${esc(m.join("، "))}</span>` : ""; };
/* لا إصدار والدرس ناقص أو غامض: يفتح النشاط لإكماله */
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-pact]"); if (!t) return; const e = S.byId?.get(t.dataset.pact), m = e ? permitMiss(e).filter(x => x !== "منسق الجالية") : []; if (!m.length) return;
  ev.preventDefault(); ev.stopImmediatePropagation(); toast(`أكمل أولًا: ${m.join("، ")}`); openLink("act:" + e.id); }, true);

/* ---------- إرفاق تصريح جاهز ---------- */
function pmAttachBtn(e){ return S.canWrite ? `<button type="button" class="btn btn-ghost" data-pmat="${esc(e.id)}">إرفاق تصريح</button>` : ""; }
const PMAT_T = { "application/pdf":"pdf", "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp" };
function pmAttachForm(id){ const e = S.byId?.get(id); if (!e) return; const from = docBy[e.doc]?.start && docBy[e.doc].start > TODAY ? docBy[e.doc].start : TODAY; let to = addDays(addMonths(from, 6), -1); const de = docBy[e.doc]?.end; if (de && de > from && de < to) to = de;
  S.form = { kind:"pmat", id };
  openDrawer("إرفاق تصريح جاهز", `<div class="check"><b>${esc([e.type || "درس ديني", e.lect].filter(Boolean).join(" · "))}</b><span>${esc([e.mosName, e.area || e.gov, daysText(e), e.time].filter(x => x && x !== "—").join(" · "))}</span></div>`
    + fld("pa-f", "ملف التصريح", `<input class="f" type="file" id="pa-f" accept="application/pdf,image/jpeg,image/png,image/webp">`, "PDF أو صورة حتى 10 ميغابايت")
    + fld("pa-n", "رقم التصريح (اختياري)", `<input class="f num" id="pa-n" dir="ltr" autocomplete="off">`)
    + `<div class="g2">` + fld("pa-s", "ساري من", `<input class="f" type="date" id="pa-s" value="${esc(from)}">`) + fld("pa-e", "حتى", `<input class="f" type="date" id="pa-e" value="${esc(to)}">`, "لا يتجاوز 6 أشهر") + `</div>`,
    `<button class="btn btn-primary" data-pmatgo>إرفاق وإظهاره للمنسق</button><button class="btn btn-ghost" data-close>إلغاء</button>`); }
async function pmAttachSave(t){ const f = $("#pa-f")?.files?.[0], s = $("#pa-s")?.value, u = $("#pa-e")?.value, id = S.form?.id, ext = PMAT_T[f?.type]; if (!f) return toast("اختر ملف التصريح"); if (!ext) return toast("المسموح PDF أو صورة"); if (f.size > 10485760) return toast("حجم الملف أكبر من 10 ميغابايت");
  if (!s || !u || u < s) return toast("اكتب تاريخ البداية والنهاية"); if (u > addMonths(s, 6)) return toast("مدة التصريح لا تتجاوز 6 أشهر"); t.disabled = true; const bad = (e, x) => { t.disabled = false; toast(/[؀-ۿ]/.test(e?.message || "") ? e.message : x); };
  const path = `permits/${String(id).replace(/[^A-Za-z0-9_-]/g, "")}/${crypto.randomUUID()}.${ext}`, B = sb.storage.from("requests"), up = await B.upload(path, f, { contentType:f.type }); if (up.error) return bad(up.error, "تعذّر رفع الملف، حاول مرة أخرى");
  const secs = Math.max(3600, Math.round((new Date(u + "T23:59:59+03:00") - Date.now()) / 1000)), sg = await B.createSignedUrl(path, secs); if (sg.error || !sg.data?.signedUrl) return bad(sg.error, "تعذّر تجهيز رابط الملف، حاول مرة أخرى");
  const { data, error } = await sb.rpc("permit_attach", { p_act:id, p_path:path, p_no:$("#pa-n")?.value.trim() || "", p_from:s, p_until:u, p_url:sg.data.signedUrl }); if (error) return bad(error, "تعذّر حفظ التصريح، حاول مرة أخرى");
  S.permits = [data, ...S.permits.filter(x => x.id !== data.id)]; closeDrawer(); render(); toast("✓ أُرفق التصريح ويظهر الآن عند المنسق"); }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-pmat],[data-pmatgo],[data-pmfile]"); if (!t || t.disabled) return; const D = t.dataset; if (D.pmat) return pmAttachForm(D.pmat); if (D.pmatgo !== undefined) return void pmAttachSave(t);
  void openPermitAttachment(t, D.pmfile);
});
async function openPermitAttachment(button, path){
  // Open during the actual tap; Safari can block a new tab opened after awaiting the URL.
  let tab = null;
  try { tab = window.open("about:blank", "_blank"); if (tab) tab.opener = null; } catch (_) { /* فتح تبويب غير مسموح: يظهر رابط بديل داخل النافذة نفسها. */ if (tab && !tab.closed) tab.close(); tab = null; }
  button.disabled = true;
  const previous = button.textContent;
  button.textContent = "جارٍ فتح الملف…";
  try {
    const { data, error } = await sb.storage.from("requests").createSignedUrl(path, 600);
    if (error || !data?.signedUrl) throw new Error("attachment unavailable");
    const url = new URL(data.signedUrl);
    if (url.protocol !== "https:") throw new Error("invalid attachment URL");
    if (tab && !tab.closed) { tab.location.replace(url.href); return; }
    if (!button.isConnected) return;
    const link = document.createElement("a");
    link.className = "btn btn-primary permit-view-btn";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.href = url.href;
    link.textContent = "افتح ملف التصريح الآن";
    button.replaceWith(link);
    link.focus();
  } catch (_) {
    if (tab && !tab.closed) tab.close();
    toast("تعذّر فتح الملف. حاول مرة أخرى.");
  } finally {
    button.disabled = false;
    button.textContent = previous;
  }
}
/* التصريح المرفق: يُعرض ملفه نفسه، لا ورقة تصريح من النظام */
{ const _pv = permitView; permitView = async function(id){ const p = (S.permits || []).find(x => x.id === id); if (!p?.data?.ext_path) return _pv(id); const d = p.data, st = pStatus(p); S.form = { kind:"permitv", id };
  openDrawer("تصريح مرفق", `<div class="check ${st[1] === "ok" ? "ok" : "warn"}"><b>${esc(arStatus(st[0]) + " حتى " + fmt(p.until))}</b><span>${esc("رقم التصريح " + p.no)}</span></div><dl class="pl-dl">${[["المحاضر", d.sheikh], ["المسجد", d.mosque], ["الوقت", d.time], ["أرفقه", pname(p.issued_by)], ["تاريخ الإرفاق", fmtTime(p.issued_at)]].filter(x => x[1]).map(x => `<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join("")}</dl>`,
    `<button type="button" class="btn btn-primary permit-view-btn" data-pmfile="${esc(d.ext_path)}">عرض ملف التصريح</button>${S.admin && !p.revoked ? `<button class="btn btn-ghost bad-t" data-prevoke="${esc(p.id)}">إلغاء التصريح</button>` : ""}<button class="btn btn-ghost" data-close>إغلاق</button>`); }; }

/* ---------- قائمة الدروس وتصاريحها ---------- */
const plMosOf = p => String(p.data?.mosque || "").split("،").map(x => x.trim());
function plLessons(){ const M = new Map(), put = (k, v) => { if (!M.has(k)) M.set(k, { k, P:[], ...v }); return M.get(k); };
  for (const p of S.permits || []) { const e = S.byId?.get(p.act_id), d = p.data || {}, m = plMosOf(p), tp = e?.title || d.topic || "", type = e?.type || d.kind || "درس ديني";
    put(p.act_id || [d.sheikh, m[0]].join("|"), { e, type, title:tp && tp !== type && tp !== "درس ديني" ? tp : "", lect:e?.lect || d.sheikh || "", mos:e?.mosName ? lt339Mos(e.mosName) : m[0], area:e?.area || m[1] || "", when:[e && daysText(e) !== "—" ? daysText(e) : "", e?.time || d.time].filter(Boolean).join(" · "), comm:e?.comm || d.comm || "" }).P.push(p); }
  for (const x of permitNeeds()) { const e = x.e, o = put(e.id, { e, type:e.type || "درس ديني", title:e.title && e.title !== e.type && e.title !== "درس ديني" ? e.title : "", lect:e.lect || "", mos:lt339Mos(e.mosName || e.mosRaw), area:e.area || e.gov || "", when:[daysText(e) !== "—" ? daysText(e) : "", e.time].filter(Boolean).join(" · "), comm:e.comm || "" }); o.need = x.ap?.date || TODAY; }
  for (const l of M.values()) { l.P.sort((a, b) => (pStatus(b)[0] === "ساري") - (pStatus(a)[0] === "ساري") || String(b.until).localeCompare(String(a.until))); const c = l.P[0], s = c ? pStatus(c)[0] : ""; l.st = l.need ? "need" : s === "ساري" ? (c.until <= addDays(TODAY, WARN_DAYS) ? "soon" : "ok") : "off"; l.fresh = l.need || (s === "ساري" && String(c.issued_at || "").slice(0, 10) >= addDays(TODAY, -14)) ? (l.need || c.issued_at.slice(0, 10)) : ""; }
  return [...M.values()]; }
const PL_F = [["", "الكل"], ["need", "تحتاج تصريح"], ["ok", "سارية"], ["soon", "تنتهي خلال 14 يومًا"], ["off", "منتهية وملغاة"]];
const plPermit = (p, old) => { const s = pStatus(p); return `<div class="pl-p${old ? " old" : ""}"><span class="chip ${esc(s[1])}">${esc(arStatus(s[0]))}</span><bdi dir="ltr" class="num">${esc(p.no)}</bdi><span class="s">${esc("حتى " + fmt(p.until))}</span>${permitOpenButton(p)}</div>`; };
const plRow = l => { const old = l.need ? l.P : l.P.slice(1); return `<article class="pl-i"><div class="pl-h"><b>${esc([l.type, l.title].filter(Boolean).join(" · "))}</b>${l.fresh && !l.need ? `<span class="chip gold">جديد</span>` : ""}</div><span>${esc(l.lect || "المحاضر غير مسجل")}</span><span class="s">${esc([l.mos, l.area].filter(Boolean).join("، "))}</span>${l.when ? `<span class="s">${esc(l.when)}</span>` : ""}
`
    + (l.need ? `<div class="pl-n"><span class="chip warn">تمت الموافقة، التصريح قيد الإصدار</span>` + pmMissHtml(l.e) + `</div><div class="pl-a">` + (canPermit() ? `<button type="button" class="btn btn-primary" data-pact="${esc(l.e.id)}">إصدار تصريح</button>` : "") + pmAttachBtn(l.e) + `</div>` : plPermit(l.P[0]))
    + `${old.length ? `<details class="pl-o"><summary>${esc(`تصاريح سابقة (${old.length})`)}</summary>${old.map(p => plPermit(p, 1)).join("")}</details>` : ""}` + (!l.need && l.e && l.st !== "ok" ? `<div class="pl-a">` + pmAttachBtn(l.e) + `</div>` : "") + `</article>`; };
function vLessons(only){ const all = plLessons(), q = nkey(S.f.plq || ""), f = only || S.f.plf || "", hit = l => !q || qhas([l.type, l.title, l.lect, l.mos, l.area, l.comm, l.when, ...l.P.map(p => p.no)].join(" "), q), L = all.filter(l => (!f || l.st === f) && hit(l)), G = new Map();
  for (const l of L) { const parts = String(l.comm || "").split(/\s+[-–]\s+/), c = parts[0] || "بلا جالية محددة", k = parts.slice(1).join(" - ") || "المنسق غير محدد"; if (!G.has(c)) G.set(c, new Map()); if (!G.get(c).has(k)) G.get(c).set(k, []); G.get(c).get(k).push(l); }
  const rank = { need:0, soon:2, ok:2, off:3 }, ord = l => l.need ? 0 : l.fresh ? 1 : rank[l.st], C = k => all.filter(l => !k || l.st === k).length;
  const bar = `<div class="toolbar pl-bar"><div class="search"><svg><use href="#i-search"/></svg><input class="f" id="plq" type="search" placeholder="ابحث بالدرس أو المحاضر أو المسجد أو المنسق أو رقم التصريح" value="${esc(S.f.plq || "")}"></div>${only ? "" : `<div class="seg">${PL_F.map(x => `<button type="button" class="${f === x[0] ? "on" : ""}" data-plf="${esc(x[0])}">${esc(x[1])} <span class="num">${esc(String(C(x[0])))}</span></button>`).join("")}</div>`}</div>`;
  const n = L.length; return bar + ([...G].sort((a, b) => a[0].localeCompare(b[0], "ar")).map(([c, K]) => `<section class="panel pl-g"><div class="panel-h"><h3>${esc(c)}</h3><span class="chip">${esc(String([...K.values()].reduce((s, x) => s + x.length, 0)))}</span></div>${[...K].map(([k, A]) => `<details class="pl-k"${q || f || n <= 24 || A.some(l => l.need) ? " open" : ""}><summary><b>${esc(k)}</b><span class="s">${esc(arCount(A.length, "درس"))}</span>${A.some(l => l.need) ? `<span class="chip warn">${esc(`${A.filter(l => l.need).length} تحتاج تصريح`)}</span>` : ""}</summary><div class="pl-gr">${A.sort((x, y) => ord(x) - ord(y) || (x.fresh || y.fresh ? String(y.fresh).localeCompare(String(x.fresh)) : 0) || String(x.mos).localeCompare(String(y.mos), "ar")).map(plRow).join("")}</div></details>`).join("")}</section>`).join("") || `<div class="empty">${f === "need" ? "كل الموافقات صدرت تصاريحها ✓" : "لا نتائج مطابقة"}</div>`); }
{ const _v = vPermits; vPermits = function(){ const can = canPermit(), need = permitNeeds().length, tab = S.f.ptab || (can ? "" : need ? "need" : "by");
  const btn = (k, l, n) => `<button type="button" role="tab" aria-selected="${tab === k}" class="pt-tab${tab === k ? " on" : ""}" data-ptab="${k}">${esc(l)}<span class="chip">${esc(String(n))}</span></button>`;
  if (!can) { const h = tab === "by" ? vLessons() : tab === "need" ? vLessons("need") : _v(); return `<div class="pt-bar"><div class="pt-tabs" role="tablist">` + btn("need", "موافقات تحتاج تصريح", need) + btn("by", "حسب الجالية والمنسق", plLessons().length) + btn("all", "كل التصاريح", S.permits.length) + `</div></div>` + h; }
  let h = _v(); const i = h.indexOf('data-ptab="done"'); if (i > 0) { const j = h.lastIndexOf("<button", i); h = h.slice(0, j) + btn("by", "حسب الجالية والمنسق", plLessons().length) + h.slice(j); }
  if (tab !== "by") return h; const a = h.indexOf('<div class="pt-bar">'), b = h.indexOf('<div class="panel pt-p">', a); return (b > 0 ? h.slice(a, b) : "") + vLessons(); }; }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-plf]"); if (!t) return; S.f.plf = t.dataset.plf; render(); });
document.addEventListener("input", ev => { if (ev.target.id !== "plq") return; S.f.plq = ev.target.value; clearTimeout(window.__plqT); window.__plqT = setTimeout(() => { render(); const e = $("#plq"); if (e) { e.focus(); e.setSelectionRange(e.value.length, e.value.length); } }, 250); });
