/* ===== v54: khatib record · weekly topic in languages · lesson sampling · lessons map · certificates · sermons monthly report ===== */
Object.assign(TITLES, { lmap:"خريطة الدروس" });
S.rreqs = []; S.awards = [];
async function rrLoad(){ const [a, b] = await Promise.all([sb.from("rec_requests").select("*").order("created_at", { ascending:false }).limit(200), sb.from("awards").select("*").order("created_at", { ascending:false }).limit(200)]); S.rreqs = a.data || S.rreqs || []; S.awards = b.data || S.awards || []; }
hookOn("boot9", bootLate(() => { rrLoad().then(() => { if ($("#drawer").hidden && ["sermrec", "coordeval"].includes(S.view)) render(); }); }), "add44:_boot9s54");
const SERM = () => S.srecs.filter(r => (r.kind || "sermon") === "sermon");
const ym0 = () => TODAY.slice(0, 7);

/* ---------- (1) khatib record ---------- */
function khRecord(){ const by = {};
  SERM().forEach(r => { const k = (r.khatib || "—") + "|" + r.comm; const x = by[k] = by[k] || { name:r.khatib || "—", comm:r.comm, n:0, sc:[], off:0, offRecent:0, last:"" }; x.n++; if (r.adherence_score != null) x.sc.push(r.adherence_score);
    if (r.adherence && r.adherence !== "ملتزم") { x.off++; if ((r.fri || r.created_at.slice(0, 10)) >= addDays(TODAY, -60)) x.offRecent++; } x.last = [x.last, r.fri || r.created_at.slice(0, 10)].sort().pop(); });
  return Object.values(by).map(x => ({ ...x, avg:x.sc.length ? Math.round(x.sc.reduce((a, b) => a + b, 0) / x.sc.length) : null })).sort((a, b) => b.offRecent - a.offRecent || (a.avg ?? 101) - (b.avg ?? 101)); }
const khWarned = () => khRecord().filter(x => x.offRecent >= 2);
function vKhRecord(){ const L = khRecord();
  return L.length ? `<div class="pv-list">${L.map(x => `<div class="pv-r"><div class="pv-n"><b>${esc(x.name)}</b><span>${esc(x.comm)} · ${arCount(x.n, "خطبة")} · آخرها ${fmt(x.last)}</span></div>
    <span class="chip ${x.avg == null ? "" : x.avg >= 75 ? "ok" : x.avg >= 50 ? "warn" : "bad"}">${x.avg == null ? "بلا مقارنة" : x.avg + "% التزام"}</span>${x.offRecent >= 2 ? `<span class="chip bad">خرج ${arCount(x.offRecent, "مرة", { acc:1 })} خلال شهرين</span>` : x.off ? `<span class="chip warn">خرج ${x.off}</span>` : ""}
    ${S.canWrite && x.avg != null && x.avg >= 85 && x.n >= 2 ? `<div class="pv-b"><button type="button" class="btn btn-ghost" data-awmk="khatib|${esc(x.comm)}|${esc(x.name)}|التزامه بموضوع خطبة الجمعة بنسبة ${x.avg}%">شهادة شكر</button></div>` : ""}</div>`).join("")}</div>
    <p class="s" style="margin:8px 4px">يظهر تنبيه في صفحة المكافآت لكل خطيب خرج عن الموضوع مرتين أو أكثر خلال شهرين، قبل صرف مكافأته.</p>` : `<div class="empty">يظهر سجل كل خطيب بعد وصول خطبه ومقارنتها بالموضوع المعتمد.</div>`; }
hookOn("vRewards", h => { const W = khWarned(); if (!W.length || SR.tab === "iban" || SR.tab === "review") return h;
  return `<div class="check"><b>تنبيه قبل صرف المكافآت: ${arCount(W.length, "خطيب")} خرج عن موضوع الخطبة أكثر من مرة</b><span>${W.map(x => `${esc(x.name)} (${esc(x.comm)}، ${arCount(x.offRecent, "مرة")})`).join("، ")}</span><button type="button" class="btn" data-go="sermrec" data-srtab-go="kh">عرض سجل الخطباء</button></div>` + h; }, "add44:vRewards");

/* v384 (طلب يوسف 16/12/2026): حُذف «إرسال طلب تسجيل» وتبويباته؛ تبويبات الصفحة في add70 */
/* ---------- (2)(3) the week's topic: upcoming Friday + translations status ---------- */
function nextFri(){ const d = kwNow();   /* v252: يوم الكويت لا ساعة الجهاز */ d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7)); return isoOf(d); }

/* ---------- (5) lessons map ---------- */
const { GOV_C, areaXY } = KWMAP; /* JL-PORTAL-CAL: نُقلت إلى brand/cal-core.js المشترك مع البوابة */
let LMAP = null;
function vLmap(){ const comms = [...new Set(S.E.map(e => e.comm).filter(Boolean))].sort();
  return `<div class="toolbar"><select class="f" id="lm-c" style="max-width:320px"><option value="">كل الجاليات</option>${comms.map(c => `<option${S.f.lmc === c ? " selected" : ""}>${esc(c)}</option>`).join("")}</select><span class="s">مواقع تقريبية حسب المنطقة · ${Object.entries(GOV_C).map(([g, c]) => `<span class="lm-k"><i class="lm-dot" style="background:${c}"></i>${g}</span>`).join(" ")}</span></div><div id="lmap" class="lmap"></div><div id="lm-s" class="s" style="margin:8px 4px"></div>`; }
function lmapDraw0(){ const el = $("#lmap"); if (!el || !window.L) return; if (LMAP) { LMAP.remove(); LMAP = null; }
  LMAP = L.map(el, { zoomControl:true, attributionControl:true }).setView([29.25, 47.95], 10);
  /* v258: أُوقف تحميل صور الخريطة الخارجية بقرار المالك (10/12/2026). v264: خريطة الكويت محلية متجهة (KWMAP.base في brand/cal-core.js، بيانات vendor/kuwait-map) بلا أي اتصال خارجي */
  KWMAP.base(LMAP); const items = [];
  const live = S.E.filter(e => !["ملغى", "مكتمل"].includes(e.status) && (!S.f.lmc || e.comm === S.f.lmc)), by = {};
  live.forEach(e => { const m = e.mos || mosBy?.[e.mosque]; if (!m) return; (by[m.id || m.name] = by[m.id || m.name] || { m, L:[] }).L.push(e); });
  let n = 0, miss = 0;
  Object.values(by).forEach(({ m, L:ls }) => { const p = areaXY(m); if (!p) { miss++; return; } n++;
    const mk = L.circleMarker(p, { radius:Math.min(16, 6 + ls.length * 1.5), color:"#fff", weight:1.5, fillColor:GOV_C[m.gov] || "#17654D", fillOpacity:.85 }).addTo(LMAP)
      .bindPopup(`<div dir="rtl" style="font-family:inherit;min-width:200px"><b>${esc(m.name)}</b><br><span class="km-m">${esc(m.area || "")}، ${esc(m.gov || "")}</span><hr class="km-hr">${ls.slice(0, 8).map(e => `<div style="margin:3px 0"><b>${esc(e.comm || "")}</b> · ${esc(e.type || "درس")}<br><span class="km-m">${esc(daysText(e))} ${esc(e.time || "")}${e.lect ? " · " + esc(e.lect) : ""}</span></div>`).join("")}${ls.length > 8 ? `<div class="km-m">و${ls.length - 8} أخرى</div>` : ""}</div>`);
    items.push({ t:m.name, s:[m.area, m.gov].filter(Boolean).join("، "), p, mk }); });
  KWMAP.search(LMAP, items);
  const s = $("#lm-s"); if (s) s.textContent = `${arCount(live.length, "نشاط", { adj:"جارٍ" })} في ${arCount(n, "مسجد", { acc:1 })}${miss ? `، و${arCount(miss, "مسجد")} بلا منطقة معروفة` : ""}.`; }
function lmapLoad(){ KWMAP.loadMap(lmapDraw); }
/* ARC-02: سجل hooks بدل الغلاف (_afterRender54) */
hookOn("afterRender:chain", function(v){ if (S.view === "lmap") setTimeout(lmapLoad, 30); else if (LMAP) { LMAP.remove(); LMAP = null; } }, "add44:ar1");

/* ---------- (6) certificates of appreciation ---------- */
function certHTML(a){ const mName = new Date(a.month + "-01T00:00").toLocaleDateString("ar-KW-u-nu-latn", { month:"long", year:"numeric" });
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>شهادة شكر</title><link rel="stylesheet" href="${location.origin}/brand/tokens.css"><sty`+`le>@page{size:A4 landscape;margin:0}body{margin:0;font-family:Cairo,Tahoma,sans-serif;background:#F6F5F0}
  .c{width:297mm;height:210mm;box-sizing:border-box;padding:18mm;display:grid;place-items:center}.f{width:100%;height:100%;box-sizing:border-box;border:2px solid #A47E35;outline:8px solid #17654D;outline-offset:6px;background:#fff;display:grid;align-content:center;justify-items:center;gap:14px;text-align:center;padding:20mm}
  .o{color:#5F6B65;font-size:15px;line-height:1.9}.t{font-size:44px;font-weight:700;color:#17654D;margin:6px 0}.p{font-size:30px;font-weight:700;color:#14201B}.r{font-size:18px;color:#14201B;max-width:190mm;line-height:2}.m{color:#A47E35;font-weight:600}.s{margin-top:18px;color:#5F6B65;font-size:15px}</sty`+`le></head>
  <body><div class="c"><div class="f"><div class="o">وزارة الشؤون الإسلامية<br>إدارة العلاقات الخارجية · ${esc(secName())}</div><div class="t">شهادة شكر وتقدير</div><div class="o">يتقدّم ${esc(secName())} بخالص الشكر والتقدير إلى</div><div class="p">${esc(a.person)}</div><div class="o">${a.kind === "khatib" ? "خطيب" : "منسق"} ${esc(a.comm)}</div><div class="r">${esc(a.reason || "")}</div><div class="m">${mName}</div><div class="s">${esc(secName())}</div></div></div><scr`+`ipt>onload=()=>setTimeout(()=>print(),400)</scr`+`ipt></body></html>`; }
function certOpen(a){ const w = window.open("", "_blank"); if (!w) return toast("اسمح بالنوافذ المنبثقة"); w.document.write(certHTML(a)); w.document.close(); }

/* ---------- (7) monthly sermons report ---------- */
/* الشهر كاملًا من القاعدة: قائمة الصفحة محدودة بأحدث 300 تسجيل، و79 مسجدًا تتجاوزها في شهر واحد */
const RSM = { k:"", rows:null, err:false, busy:false, at:0 };
async function rsmLoad(ym){ const k = aprScope() + "|" + ym, same = RSM.k === k; if (same && (RSM.busy || Date.now() - RSM.at < 6e4)) return;
  if (!same) Object.assign(RSM, { k, rows:null, err:false }); RSM.busy = true;
  const r = await sbAll("sermon_recs", { select:"id,fri,khatib,comm,kind,adherence,adherence_score,adherence_note,flags,proof", filter:q => q.eq("kind", "sermon").eq("dept", jlSec()).neq("comm", "__test__").gte("fri", ym + "-01").lt("fri", addDays(ym + "-28", 7).slice(0, 7) + "-01") }).catch(error => ({ error }));
  if (RSM.k !== k) return; const n = RSM.rows?.length; RSM.busy = false; RSM.at = Date.now(); RSM.err = !!r.error || r.complete === false; RSM.rows = RSM.err ? null : r.data.filter(x => !x.proof?.withdrawn);
  if (RSM.rows?.length !== n || RSM.err) if (S.view === "report" && $("#drawer").hidden) render(); }
function sermMonth(L){ const sc = L.filter(r => r.adherence_score != null).map(r => r.adherence_score);
  return { L, n:L.length, comms:new Set(L.map(r => r.comm)).size, avg:sc.length ? Math.round(sc.reduce((a, b) => a + b, 0) / sc.length) : null, off:L.filter(r => r.adherence && r.adherence !== "ملتزم"), flags:L.filter(r => r.flags && !/لا ملاحظات/.test(r.flags)) }; }

/* ---------- events ---------- */
document.addEventListener("click", async ev => { const t = ev.target.closest("[data-srtab],[data-srtab-go],[data-awmk],[data-awprint]"); if (!t) return; const D = t.dataset;
  if (D.srtab) { S.f.srtab = D.srtab; return render(); }
  if (D.awmk) { const [kind, comm, person, reason] = D.awmk.split("|"); const { data, error } = await sb.from("awards").insert({ month:ym0(), kind, comm, person, reason, created_by:S.me?.id }).select().single(); if (error) return writeFail(error); await rrLoad(); render(); toast("صدرت الشهادة ووصلت للمنسق في البوابة"); return certOpen(data); }
  if (D.awprint) { const a = S.awards.find(x => x.id === D.awprint); if (a) certOpen(a); } });
document.addEventListener("click", ev => { const t = ev.target.closest("[data-srtab-go]"); if (t) S.f.srtab = t.dataset.srtabGo; }, true);
document.addEventListener("change", ev => { if (ev.target.id === "lm-c") { S.f.lmc = ev.target.value; lmapDraw(); } });
hookOn("priorities", P0 => { const P = P0, W = khWarned(); if (W.length) P.push({ w:72, k:"bad", t:`${arCount(W.length, "خطيب")} خرج عن موضوع الخطبة أكثر من مرة`, s:W.slice(0, 2).map(x => x.name).join(" · "), act:{ go:"sermrec", l:"السجل" } }); return P.sort((a, b) => b.w - a.w); }, "add44:_prio54");
/* تغيير شهر التقرير (add29) يعيد رسم ما فوقه أيضًا، فلا تبقى أرقام الشهر السابق */
document.addEventListener("change", ev => { if (ev.target.id === "rp-m") render(); });
document.addEventListener("click", ev => { const t = ev.target.closest?.("[data-rsmgo]"); if (!t) return; t.disabled = true; RSM.at = 0; void rsmLoad(S.repMonth); });
/* خطب الشهر أعلى التقرير الشهري (vReport) */
function repSermBox(){ const ym = S.repMonth || ym0(); if (!jlFri()) return ""; void rsmLoad(ym);
  if (!RSM.rows) return RSM.err ? `<div class="check warn"><b>تعذّر تحميل خطب الشهر كاملة</b><span>لا يُعرض عدد من قراءة ناقصة.</span><button type="button" class="btn" data-rsmgo>إعادة المحاولة</button></div>` : `<div class="loading">جارٍ حساب خطب الشهر…</div>`;
  const x = sermMonth(RSM.rows); if (!x.n) return "";
  return `<div class="panel ms"><div class="panel-h"><h3>تقرير الخطب للشهر</h3></div><div class="wq-tiles pv-t"><div class="wq-tile ok"><b>${x.n}</b><span>خطبة مسجّلة</span><small>${arCount(x.comms, "جالية")}</small></div><div class="wq-tile"><b>${x.avg ?? "—"}${x.avg != null ? "%" : ""}</b><span>متوسط الالتزام بالموضوع</span></div><div class="wq-tile${x.off.length ? " bad" : ""}"><b>${x.off.length}</b><span>خرجت عن الموضوع</span></div><div class="wq-tile${x.flags.length ? " warn" : ""}"><b>${x.flags.length}</b><span>فيها ملاحظات</span></div></div>
    ${x.off.length ? `<div class="pv-list">${x.off.map(r => `<div class="pv-r"><div class="pv-n"><b>${esc(r.khatib || "")} · ${esc(r.comm)}</b><span>${fmt(r.fri)} · ${esc(r.adherence)}${r.adherence_score != null ? " " + r.adherence_score + "%" : ""}</span>${r.adherence_note ? `<span class="s">${esc(r.adherence_note)}</span>` : ""}</div></div>`).join("")}</div>` : ""}</div>`; }
