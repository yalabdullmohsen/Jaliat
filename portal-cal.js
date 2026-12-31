/* JL-PORTAL-CAL (طلب يوسف 2026-11-30): «التقويم» في بوابة الجاليات بتبويباته الثلاثة كما في إنجاز: الشهر، والأسبوع، والخريطة.
   مكانه: تبويب داخل «أنشطتي» (القائمة | التقويم)، لأن الشريط بلغ حده (5 أزرار). الرابط العميق: #calendar و#calendar/week و#calendar/map.
   البيانات: أنشطة جالية الحساب فقط (portal_me_calendar، وقبل تطبيقها من portal_me)، والشبكة والخريطة من brand/cal-core.js المشترك مع إنجاز.
   الضغط على نشاط أو على نقطة في الخريطة يفتح نافذة النشاط نفسها التي تفتح من «أنشطتي» (#activity/<id> في portal-nav.js).
   المنطق الصرف في PC (يُختبر في tools/tests/portal-cal.test.js). */
const PC = {
  iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); },
  /* نشاط موحّد من portal_me_calendar أو من portal_me (بلا محافظة، والبداية من starts) */
  norm(a, starts) { const days = Array.isArray(a.days) ? a.days.map(Number).filter(n => n >= 0 && n <= 6) : [];
    return { id: a.id, type: a.type || "درس ديني", title: a.title || "", mosque: a.mosque || "", area: a.area || "", gov: a.gov || "", lect: a.lect || "", time: a.time || "", doc: a.doc || "",
      days, daily: !!a.daily, start: String(a.start || (starts && starts[a.id]) || "").slice(0, 10), end: String(a.end || "").slice(0, 10),
      live: !["ملغى", "مكتمل", "مؤجل"].includes(a.status || ""), status: a.status || "", exec: a.exec || null, grp: PC.grp(a) }; },
  /* v223 JL-ACT-VIEWS: مجموعة العرض من الحالة المشتقة، الجدول نفسه في الخادم (act_group) والنظام (actGroup في add219.js).
     الخادم يرسل grp؛ وقبل تحديثه تُشتق من status، ثم من التواريخ. */
  GRP: { now: ["جارٍ", "ينتهي قريباً", "بلا تاريخ"], next: ["قادم"], past: ["منتهٍ", "مكتمل"], off: ["ملغى", "مؤجل"] },
  grp(a, today) { if (a && ["now", "next", "past", "off"].includes(a.grp)) return a.grp; const st = (a && a.status) || "";
    for (const k of ["now", "next", "past", "off"]) if (PC.GRP[k].includes(st)) return k;
    const t = today || PC.iso(new Date()), e = String((a && a.end) || "").slice(0, 10), s = String((a && a.start) || "").slice(0, 10);
    return e && e < t ? "past" : s && s > t ? "next" : "now"; },
  onDay(e, d) { const s = PC.iso(d); return e.live && (!e.start || e.start <= s) && (!e.end || e.end >= s) && (e.daily || e.days.includes(d.getDay())); },
  dayList(E, d) { return (E || []).filter(e => PC.onDay(e, d)); },
  /* الخريطة: نقطة لكل مسجد بأنشطته الجارية، ولونها بمحافظته (بلا محافظة = لون الهوية) */
  points(E, K, today) { const by = {}; for (const e of (E || [])) { if (!e.live || (e.end && e.end < today) || !e.mosque) continue; (by[e.mosque] = by[e.mosque] || { m: { name: e.mosque, area: e.area, gov: e.gov, id: e.mosque }, L: [] }).L.push(e); }
    const out = [], miss = []; for (const g of Object.values(by)) { const p = K.areaXY(g.m); if (p) out.push({ ...g, p, color: K.GOV_C[g.m.gov] || "#0F5440" }); else miss.push(g); } return { pts: out, miss }; },
};
if (typeof module !== "undefined") module.exports = PC;

if (typeof window !== "undefined" && typeof vActs === "function" && typeof KWMAP !== "undefined") (function () {
  const C = { E: null, full: false, y: null, m: null, sel: null, wo: 0, map: null };
  document.addEventListener("pc:who", () => { C.E = null; C.full = false; });
  const today = () => PC.iso(new Date());
  const DN = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"], WK = [6, 0, 1, 2, 3, 4, 5];
  function load() { if (C.E) return C.E; C.E = (I.acts || []).map(a => PC.norm(a, I.starts));
    rpc("portal_me_calendar", { p_s: S_ }).then(j => { if (j && j.ok) { C.E = (j.acts || []).map(a => PC.norm(a)); C.full = true; staleOk("cal"); if (tab === "acts" && sub.acts === "cal") again(); } else staleSet("cal", j && j.msg, () => { C.E = null; }); }).catch(x => staleSet("cal", x, () => { C.E = null; })); return C.E; }
  function again() { const y = scrollY; draw(); scrollTo(0, y); }
  const fmtD = d => d.toLocaleDateString(LOC(), { weekday: "long", day: "numeric", month: "long" });
  /* «e» دالة الهروب في البوابة، فالنشاط هنا x */
  /* المنتهي يبقى في يومه الأصلي باهتًا بشارة «منتهٍ»، وتأكيد التنفيذ من مصدر حقيقي فقط */
  const exX = x => x.grp !== "past" ? "" : '<span class="pill ' + (x.exec && x.exec.n ? '">' + e(_t("نُفّذ، {0} مرة مؤكدة", x.exec.n)) : 'mu pc-nx">' + e(_t("لم يُؤكد التنفيذ"))) + '</span>';
  const rowX = x => '<div class="row apd' + (x.grp === "past" ? " pc-past" : "") + '" data-actd="' + e(x.id) + '"><div class="tx"><b role="button" tabindex="0">' + e(_t(x.type)) + ' · ' + e(x.mosque || "") + '</b><span class="sub">' + [x.time ? _t(x.time) : "", x.lect].filter(Boolean).map(v => e(v)).join(" · ") + '</span>' +
    (x.grp === "past" ? '<span class="pc-tags"><span class="pill no">' + e(_t("منتهٍ")) + '</span>' + exX(x) + '</span>' : '') + '</div>' +
    (x.gov ? '<span class="pc-gov" style="--c:' + (KWMAP.GOV_C[x.gov] || "#0F5440") + '">' + e(_t(x.gov)) + '</span>' : '') + '</div>';
  function vMonth(E) { const t = new Date(); if (C.y === null) { C.y = t.getFullYear(); C.m = t.getMonth(); C.sel = today(); }
    const cells = KWMAP.monthCells(C.y, C.m), first = new Date(C.y, C.m, 1), sel = new Date(C.sel + "T00:00"), L = PC.dayList(E, sel);
    return '<div class="pc-bar"><button type="button" class="btn ghost sm" data-pcm="-1" aria-label="' + e(_t("الشهر السابق")) + '">‹</button><b>' + e(first.toLocaleDateString(LOC(), { month: "long", year: "numeric" })) + '</b><button type="button" class="btn ghost sm" data-pcm="1" aria-label="' + e(_t("الشهر التالي")) + '">›</button><button type="button" class="btn ghost sm" data-pcm="0">' + _t("اليوم") + '</button></div>' +
      '<div class="card pc-month" role="group">' + WK.map(d => '<div class="pc-hd" aria-hidden="true">' + _t(DN[d]) + '</div>').join("") + cells.map(d => { const s = PC.iso(d), DL = PC.dayList(E, d), n = DL.length, p = DL.filter(x => x.grp === "past").length;
        return '<button type="button" aria-pressed="' + (s === C.sel) + '" class="pc-d' + (d.getMonth() !== C.m ? " out" : "") + (s === today() ? " today" : "") + (s === C.sel ? " sel" : "") + (n && p === n ? " pc-dend" : "") + '" data-pcday="' + s + '" aria-label="' + e(fmtD(d)) + (n ? " · " + _t("{0} نشاط", n) : "") + (p ? " · " + _t("{0} منتهٍ", p) : "") + '"><b>' + d.getDate() + '</b>' + (n ? '<i>' + '<s class="e"></s>'.repeat(Math.min(p, 4)) + '<s></s>'.repeat(Math.max(0, Math.min(n, 4) - Math.min(p, 4))) + '</i><small>' + n + '</small>' : '') + '</button>'; }).join("") + '</div>' +
      '<h2 class="sec-h">' + e(fmtD(sel)) + ' <span class="sub">(' + L.length + ')</span></h2>' + (L.length ? '<div class="card list">' + L.map(rowX).join("") + '</div>' : '<div class="card empty">' + _t("لا أنشطة في هذا اليوم.") + '</div>'); }
  function vWeek(E) { const s = KWMAP.weekStartSun(new Date(), C.wo), D = [...Array(7)].map((_, i) => { const d = new Date(s); d.setDate(s.getDate() + i); return d; }), tot = D.reduce((n, d) => n + PC.dayList(E, d).length, 0);
    return '<div class="pc-bar"><button type="button" class="btn ghost sm" data-pcw="-1" aria-label="' + e(_t("الأسبوع السابق")) + '">‹</button><b>' + e(D[0].toLocaleDateString(LOC(), { day: "numeric", month: "long" })) + ' – ' + e(D[6].toLocaleDateString(LOC(), { day: "numeric", month: "long" })) + '</b><button type="button" class="btn ghost sm" data-pcw="1" aria-label="' + e(_t("الأسبوع التالي")) + '">›</button><button type="button" class="btn ghost sm" data-pcw="0">' + _t("هذا الأسبوع") + '</button><span class="sub">' + _t("{0} موعد", tot) + '</span></div>' +
      D.map(d => { const L = PC.dayList(E, d); return '<h2 class="sec-h' + (PC.iso(d) === today() ? ' pc-now' : '') + '">' + e(fmtD(d)) + ' <span class="sub">(' + L.length + ')</span></h2>' + (L.length ? '<div class="card list">' + L.map(rowX).join("") + '</div>' : '<div class="card empty pc-e">' + _t("لا أنشطة") + '</div>'); }).join(""); }
  function vMap(E) { const P = PC.points(E, KWMAP, today()), G = [...new Set(P.pts.map(x => x.m.gov).filter(Boolean))];
    setTimeout(() => KWMAP.loadMap(mapDraw), 30);
    return '<div class="card pc-map"><div id="pc-map" role="region" aria-label="' + e(_t("خريطة الأنشطة")) + '"></div></div><div class="pc-leg">' + G.map(g => '<span><i style="background:' + KWMAP.GOV_C[g] + '"></i>' + e(_t(g)) + '</span>').join("") + '</div>' +
      '<p class="note">' + _t("مواقع تقريبية حسب المنطقة: {0} مسجد", P.pts.length) + (P.miss.length ? ' · ' + _t("{0} مسجد بلا منطقة معروفة", P.miss.length) : '') + '</p>' +
      (P.pts.length ? '<div class="card list">' + P.pts.map(x => '<div class="row"><div class="tx"><b><i class="pc-dot" style="background:' + x.color + '"></i>' + e(x.m.name) + '</b><span class="sub">' + e([x.m.area, x.m.gov && x.m.gov.trim() !== String(x.m.area || "").trim() && _t(x.m.gov)].filter(Boolean).join("\u060C ")) + '</span></div><span class="pill mu">' + x.L.length + '</span></div>').join("") + '</div>' : ''); }
  function mapDraw() { const el = $("pc-map"); if (!el || !window.L) return; if (C.map) { C.map.remove(); C.map = null; }
    const P = PC.points(C.E, KWMAP, today()); C.map = L.map(el, { zoomControl: true, attributionControl: true }).setView([29.25, 47.95], 9);
    /* v264: خريطة الكويت المحلية المتجهة والبحث المحلي من القاعدة المشتركة (brand/cal-core.js) */
    KWMAP.base(C.map, { t: _t }); const items = [];
    P.pts.forEach(x => { items.push({ t: x.m.name, s: [x.m.area, x.m.gov && x.m.gov.trim() !== String(x.m.area || "").trim() && _t(x.m.gov)].filter(Boolean).join("\u060C "), p: x.p }); const mk = L.circleMarker(x.p, { radius: Math.min(16, 7 + x.L.length * 1.5), color: "#fff", weight: 1.5, fillColor: x.color, fillOpacity: .9 }).addTo(C.map);
      if (x.L.length === 1) mk.on("click", () => { location.hash = "#activity/" + encodeURIComponent(x.L[0].id); });
      else mk.bindPopup('<div dir="rtl" class="pc-pop"><b>' + e(x.m.name) + '</b>' + x.L.map(a => '<button type="button" class="link" data-rt="activity/' + e(a.id) + '">' + e(_t(a.type)) + (a.time ? ' · ' + e(_t(a.time)) : '') + '</button>').join("") + '</div>'); });
    KWMAP.search(C.map, items, { t: _t });
    if (P.pts.length) C.map.fitBounds(P.pts.map(x => x.p), { padding: [30, 30], maxZoom: 12 }); }

  function vCal() { const E = load(), v = sub.calv || "month";
    return '<div class="seg pc-v" role="tablist">' + [["month", "الشهر"], ["week", "الأسبوع"], ["map", "الخريطة"]].map(([k, t]) => '<button type="button" role="tab" aria-selected="' + (v === k) + '" data-rt="calendar' + (k === "month" ? "" : "/" + k) + '" class="' + (v === k ? "on" : "") + '">' + _t(t) + '</button>').join("") + '</div>' +
      (v === "week" ? vWeek(E) : v === "map" ? vMap(E) : vMonth(E)); }
  const _vActs = vActs;
  vActs = function () { const c = sub.acts === "cal"; if (!c && C.map) { C.map.remove(); C.map = null; }
    const top = '<div class="seg pc-top" role="tablist">' + [["acts", "القائمة"], ["calendar", "التقويم"]].map(([k, t]) => '<button type="button" role="tab" aria-selected="' + ((k === "calendar") === c) + '" data-rt="' + k + '" class="' + ((k === "calendar") === c ? "on" : "") + '">' + _t(t) + '</button>').join("") + '</div>';
    if (!c) return top + _vActs();
    return '<div class="hello"><h1>' + (SH() ? _t("أنشطتي") : _t("أنشطة الجالية")) + '</h1><p>' + _t("التقويم") + '</p></div>' + top + vCal(); };
  document.addEventListener("click", ev => { const b = ev.target.closest("[data-pcm],[data-pcw],[data-pcday]"); if (!b) return; const D = b.dataset;
    if (D.pcday) { C.sel = D.pcday; const d = new Date(D.pcday + "T00:00"); if (d.getMonth() !== C.m) { C.y = d.getFullYear(); C.m = d.getMonth(); } return again(); }
    if (D.pcm !== undefined) { if (D.pcm === "0") { const t = new Date(); C.y = t.getFullYear(); C.m = t.getMonth(); C.sel = today(); } else { const d = new Date(C.y, C.m + +D.pcm, 1); C.y = d.getFullYear(); C.m = d.getMonth(); } return again(); }
    if (D.pcw !== undefined) { C.wo = D.pcw === "0" ? 0 : C.wo + +D.pcw; return again(); } });
})();
