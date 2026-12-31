/* JL-PORTAL-NAV (طلب يوسف 2026-11-29): التنقل في بوابة الجاليات.
   - «التصاريح» تبويب بجانب «أنشطتي» (portal_me_permits، وإن لم تُطبَّق بعد فمن تصاريح portal_me)، مع تنبيه ما يقترب انتهاؤه وتفاصيل كل تصريح.
   - الشريط 5 أزرار بحد أقصى: «حسابي» انتقل إلى الصورة الرمزية أعلى الصفحة. على الحاسوب يصير الشريط تنقلًا علويًا.
   - روابط عميقة: #permits و#acts و#activity/<id> و#approval/<no> و#permit/<id>؛ تُفتح بعد الدخول إن لم يكن مسجّلًا، وتعمل مع زر الرجوع (hashchange)
     ومن الإشعارات (رسالة من sw.js).
   - بحث سريع في أعلى البوابة: نشاط أو موافقة أو تصريح برقمه أو اسمه، مع تطبيع عربي (الهمزات، التاء المربوطة، الألف المقصورة، التشكيل، الأرقام).
   المنطق الصرف في PN (يُختبر في tools/tests/portal-nav.test.js). */
/* نسخة من المطابق في src/base/index.html، والاختبار search-words يقارنهما. v841 (طلب يوسف 31/12/2026: «خل البحث متساهل»): إن لم تطابق الكلمة حرفيًا تُقبل بالحروف المتشابهة (ض/ظ، ذ/د، ث/ت، ص/س، ط/ت، ق/ك، ح/ه)،
   وبفرق حرفين في الكلمة الطويلة، والاسم المكتوب بالإنجليزية يجد العربي وعكسه. وفي بحث من 3 كلمات فأكثر تُسامح كلمة واحدة. الأرقام حرفية */
const QH_F = { 'ظ':'ض', 'ذ':'د', 'ث':'ت', 'ط':'ت', 'ص':'س', 'ق':'ك', 'ح':'ه' }, QH_L = { a:'', e:'', i:'', o:'', u:'', y:'', b:'ب', p:'ب', c:'ك', k:'ك', q:'ك', d:'د', f:'ف', v:'ف', g:'ج', j:'ج', h:'ه', l:'ل', m:'م', n:'ن', r:'ر', s:'س', t:'ت', w:'و', x:'كس', z:'ز' };
const qhFold = w => w.replace(/[ظذثطصقح]/g, c => QH_F[c]), qhIsLat = w => /^[a-z]+$/.test(w);
/* هيكل الكلمة: حروفها الساكنة بلا مد ولا تكرار، وأولها محفوظ فلا يجلب «أحمد» «حامد» */
const qhBone = w => { const lat = qhIsLat(w), t = lat ? w.replace(/sh|ch/g, 'ش').replace(/th/g, 'ت').replace(/kh/g, 'خ').replace(/gh/g, 'غ').replace(/dh/g, 'د').replace(/^[aeiou]/, 'ا').replace(/^y/, 'ي').replace(/[a-z]/g, c => QH_L[c]) : qhFold(w);
  return (t[0] === 'ع' ? 'ا' : t[0] || '') + t.slice(1).replace(lat ? /[ا]/g : /[اويعء]/g, '').replace(lat ? /(?!^)و/g : /$^/, '').replace(/ه$/, '').replace(/(.)\1+/g, '$1'); };
const qhD = (a, b, m) => { if (Math.abs(a.length - b.length) > m) return false; let p = Array.from({ length:b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length] <= m; };
const qhNear = (T, w) => { if (w.length < 3 || /\d/.test(w)) return false; const f = qhFold(w), b = qhBone(w), lat = qhIsLat(w);
  return T.some(t => { if (t.length < 3 || /\d/.test(t)) return false; const g = qhFold(t); return g.startsWith(f) || (w.length > 5 && g[0] === f[0] && qhD(g, f, 2)) || (b.length >= (lat !== qhIsLat(t) ? 3 : 4) && qhBone(t) === b); }); };
const PN = {
  MAX_TABS: 5,
  TABS: [["home", "الرئيسية"], ["new", "طلب جديد"], ["acts", "أنشطتي"], ["permits", "التصاريح"], ["msg", "المراسلات"]],
  SH_TABS: ["home", "acts", "permits"],
  tabsFor(sh) { const L = sh ? PN.TABS.filter(t => PN.SH_TABS.includes(t[0])) : PN.TABS; return L.slice(0, PN.MAX_TABS); },
  norm(s) { return String(s ?? "").replace(/[ً-ٰٟـ]/g, "").replace(/[أإآٱ]/g, "\u0627").replace(/ة/g, "\u0647").replace(/ى/g, "\u064A").replace(/ؤ/g, "\u0648").replace(/ئ/g, "\u064A")
    .replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 0x6F0).toLowerCase().replace(/[\s ]+/g, " ").trim(); },
  /* كل كلمات البحث في النص بأي ترتيب، بلا اعتبار للهمزات والمسافات و«ال»، ويُسامح حرف واحد في الكلمة */
  match(q, hay, exact, every) { const H = PN.norm(hay), Hd = H.replace(/[-\s]/g, ""), W = PN.norm(q).replace(/^(?:\+|00)\s*965[\s-]*(?=\d)/, "").replace(/(\d{4})\s*[-–/]\s*(?=\d{4})/g, "$1 ").split(" ").filter(Boolean), al = x => x.length > 4 && x.startsWith('ال') ? x.slice(2) : x;
    const miss = W.filter(w => { const b = al(w); return !(H.includes(b) || Hd.includes(w.replace(/-/g, "")) || (b.length > 3 && !/\d/.test(b) && H.split(" ").some(x => x.replace(/^ال/, '')[0] === b[0] && PN.near(al(x), b)))); });
    if (!miss.length) return true; if (exact || miss.some(w => /\d/.test(w))) return false;
    const T = H.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(al), left = miss.filter(w => !qhNear(T, al(w))).length; return !left || (!every && W.length > 2 && left === 1); },
  /* حرف واحد زائد أو ناقص أو مختلف */
  near(a, b) { if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y; },
  /* المطابق وحده، وإن لم يوجد فالقريب */
  search(q, D, n = 20) { const A = PN.search1(q, D, n, true); return A.length ? A : PN.search1(q, D, n, false); },
  search1(q, D, n, ex) { if (PN.norm(q).length < 2) return []; const out = [], nq = PN.norm(q).replace(/[-\s]/g, "");
    const add = (kind, id, no, title, sub, hay, every) => { if (!PN.match(q, [no, title, sub, hay].join(" "), ex, every)) return; out.push({ kind, id, no, title, sub, exact: PN.norm(no).replace(/[-\s]/g, "") === nq }); };
    for (const a of (D.acts || [])) add("activity", a.id, "", [a.type, a.title].filter(Boolean).join(" · "), [a.mosque, a.lect].filter(Boolean).join(" · "), [a.id, a.area, a.doc].join(" "));
    /* JL-BOOKS 06/12/2026 (طلب يوسف): لا كتب ولا موافقات في بحث المنسق، الأنشطة والتصاريح فقط */
    for (const p of (D.permits || [])) add("permit", p.id, p.no, p.kind || "", [p.place || p.mosque, p.sheikh].filter(Boolean).join(" · "), p.topic || "");
    /* v385: الطلبات برقمها (30 أو ط-30) أو موضوعها */
    for (const r of (D.requests || [])) {
      const no = 'ط-' + r.no, title = r.kind || "", sub = r.subj || "";
      const rows = (Array.isArray(r.activity_context) ? r.activity_context : []).filter(x => x && typeof x === "object");
      const label = x => [x.mosque, x.lecturer, x.title].filter(Boolean).join(" · ");
      const hit = rows.find(x => label(x) && PN.match(q, [no, title, sub, label(x), r.no].join(" "), ex, true));
      add("request", r.no, no, title, [sub, hit ? label(hit) : ""].filter(Boolean).join(" · "), String(r.no), true);   /* كل الكلمات من صف واحد: لا خلط بين دروس الطلب */
      const l = out[out.length - 1];
      if (l && l.kind === "request" && l.id === r.no && nq.replace(/^ط/, "") === String(r.no)) l.exact = true;
    }
    return out.sort((a, b) => b.exact - a.exact).slice(0, n); },
  /* الروابط: #<tab> أو #activity/<id> أو #approval/<no> أو #permit/<id>؛ غيرها (ومنها #s= للجلسة) = null */
  parse(h) { h = String(h || "").replace(/^#/, ""); if (!h) return { tab: "home" }; if (/^(s|r)=/.test(h)) return null;
    const [k, ...rest] = h.split("/"), id = rest.length ? decodeURIComponent(rest.join("/")) : "";
    if (k === "acts" && !id) return { tab: "acts", sub: "list" };
    if (k === "calendar") return ["", "month", "week", "map"].includes(id) ? { tab: "acts", sub: "cal", view: id || "month" } : null;
    if (k === "msg" && id === "circ") return { tab: "msg", sub: "circ" };
    if (["home", "new", "permits", "msg", "me", "notices"].includes(k) && !id) return { tab: k };
    if (k === "n" && /^[0-9a-f-]{36}$/.test(id)) return { tab: "notices", kind: "notice", id };
    if (k === "approvals" && !id) return { tab: "acts", sub: "list" }; /* JL-BOOKS: صفحة الموافقات أُلغيت */
    if (k === "activity" && id) return { tab: "acts", kind: "activity", id };
    if (k === "permit" && id) return { tab: "permits", kind: "permit", id };
    if (k === "renew" && id) return { tab: "home", kind: "renew", id };
    if (k === "approval" && id) return { tab: "acts", sub: "list" }; /* JL-BOOKS: لا عرض للكتاب */
    return null; },
  href(kind, id) { return "#" + kind + (id != null && id !== "" ? "/" + encodeURIComponent(id) : ""); },
  KINDS: { "درس ديني": "تصريح إلقاء درس", "دورة علمية": "تصريح دورة علمية", "محاضرة دينية": "تصريح محاضرة" },
  kindTitle(k) { k = k || "درس ديني"; return /(^|\s)حلق/.test(k) ? "تصريح حلقة" : PN.KINDS[k] || "تصريح " + k; },
  days(until, today) { const a = new Date(String(until).slice(0, 10) + "T00:00"), b = new Date(String(today).slice(0, 10) + "T00:00"); return Math.round((a - b) / 864e5); },
  /* الحالة من الخادم إن وُجدت، وإلا من تاريخ الانتهاء؛ «قريب» = ساري وينتهي خلال 14 يومًا */
  pstate(p, today) { const st = p.status || (p.revoked ? "ملغى" : String(p.until) < today ? "منتهٍ" : "ساري"), d = PN.days(p.until, today); return { st, d, soon: st === "ساري" && d >= 0 && d <= 14 }; },
};
if (typeof module !== "undefined") module.exports = PN;

if (typeof window !== "undefined" && typeof draw === "function") (function () {
  const V = { pm: null, pmFull: false, ap: {}, pend: null, sup: 0, opening: 0, pushed: false };
  document.addEventListener("pc:who", () => { V.pm = V.pmPend = null; V.pmFull = false; V.ap = {}; });
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const PIC = { permits: '<path d="M7 3h10a2 2 0 012 2v16l-7-3-7 3V5a2 2 0 012-2z"/><path d="M9 9l2 2 4-4"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    act: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>', ap: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 14l2 2 4-4"/>', bell: '<path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 004 0"/>' };
  const svg = n => '<svg viewBox="0 0 24 24" aria-hidden="true" class="pn-ic">' + PIC[n] + '</svg>';
  IC.permits = PIC.permits; TABS.splice(0, TABS.length, ...PN.TABS);

  /* ===== التنقل: 5 أزرار بحد أقصى، و«حسابي» في الصورة الرمزية ===== */
  nav = function () { const L = PN.tabsFor(SH());
    $("tabs").innerHTML = '<div class="tabs-in" style="grid-template-columns:repeat(' + L.length + ',1fr)">' + L.map(([k, t]) => '<button type="button" data-tab="' + k + '" class="' + (tab === k ? "on" : "") + '"' + (tab === k ? ' aria-current="page"' : '') + '><svg viewBox="0 0 24 24">' + IC[k] + '</svg>' + _t(t) + '</button>').join("") + '</div>';
    const av = $("av"); if (av) { av.setAttribute("aria-label", _t("حسابي")); av.title = _t("حسابي"); av.classList.toggle("on", tab === "me"); }
    if (!$("pn-s")) { const b = document.createElement("button"); b.type = "button"; b.id = "pn-s"; b.className = "pn-s"; b.setAttribute("data-pnsearch", ""); b.innerHTML = svg("search") + '<span></span>';
      const lg = $("lgb"); if (lg && lg.parentNode) lg.parentNode.insertBefore(b, lg); }
    const ps = $("pn-s"); ps.setAttribute("aria-label", _t("بحث")); ps.querySelector("span").textContent = _t("ابحث برقم أو اسم"); ps.hidden = !S_; };
  const _vMe = vMe; vMe = function () { return tab === "permits" ? vPermits() : _vMe(); };

  /* ===== التصاريح ===== */
  const pmFallback = () => (I.permits || []).map(p => { const a = (I.acts || []).find(x => x.id === p.act); return { id: p.id, no: p.no, act: p.act, kind: (a && a.type) || "درس ديني", place: p.mosque, topic: p.topic, sheikh: p.sheikh, date: p.date, time: p.time, until: p.until }; });
  function pmLoad() { if (V.pm) return; V.pm = pmFallback(); rpc("portal_me_permits", { p_s: S_ }).then(j => { if (j && j.ok) { V.pm = j.permits || []; V.pmPend = j.pending || []; V.pmFull = true; staleOk("permits"); if (tab === "permits" || tab === "home") redraw(); const c = PN.parse(location.hash); if (c && c.kind === "renew" && $("sh")) openDetail(c); } else staleSet("permits", j && j.msg, () => { V.pm = null; }); }).catch(x => staleSet("permits", x, () => { V.pm = null; })); }
  /* v753: التصريح يظهر فور صدوره والبوابة مفتوحة: عند وصول الإشعار، وعند الرجوع إليها، وكل دقيقتين وهي ظاهرة. لا يُعاد الرسم إلا بتصريح تغيّر */
  let pmAt = Date.now(), pmT = 0; const pmLater = () => { clearTimeout(pmT); pmT = setTimeout(() => pmFresh(true), 3000); };
  function pmFresh(now) { if (!S_ || !I || !V.pmFull || document.hidden || (!now && Date.now() - pmAt < 110000)) return; if ($("sh")) return pmLater();   /* نافذة مفتوحة: يُطبَّق بعد إغلاقها */
    pmAt = Date.now(); const s = S_, key = L => (L || []).map(p => p.id + p.until).sort().join();
    rpc("portal_me_permits", { p_s: s }).then(j => { if (!j || !j.ok || s !== S_ || key(j.permits) === key(V.pm)) return; if ($("sh")) return pmLater(); V.pm = j.permits || []; V.pmPend = j.pending || []; if (["home", "permits"].includes(tab) && !V.inner) redraw(); }).catch(() => { /* المحاولة التالية بعد دقيقتين */ }); }
  setInterval(pmFresh, 120000); document.addEventListener("visibilitychange", () => pmFresh());
  /* v402: ما انتهى لا يُعرض، ولو كان في نسخة محفوظة أو بقيت الصفحة مفتوحة بعد منتصف الليل */
  const pmList = () => { pmLoad(); const T = today(); return (V.pm || []).filter(p => !p.until || String(p.until) >= T); };
  window.pmIssued = pmList;   // الرئيسية: «صدر التصريح» لما صدر حديثًا
  const docOf = id => { const a = (I.acts || []).find(x => x.id === id); return a ? a.doc : ""; };
  const pmPill = s => s.st === "ساري" ? (s.soon ? '<span class="pill w">' + _t("ينتهي قريبًا") + '</span>' : '<span class="pill">' + _t("ساري") + '</span>') : s.st === "ملغى" ? '<span class="pill no">' + _t("ملغى") + '</span>' : '<span class="pill mu">' + _t("منتهٍ") + '</span>';
  function soonCard(L) { const S = L.filter(p => PN.pstate(p, today()).soon); if (!S.length) return "";
    return '<div class="card note-card pn-soon" role="status">' + svg("bell") + '<div class="tx"><b>' + _t("تصاريح تنتهي خلال 14 يومًا: {0}", S.length) + '</b><span>' + S.slice(0, 3).map(p => '<bdi dir="ltr">' + e(p.no) + '</bdi> · ' + fd(p.until)).join("\u060C ") + '</span></div><button type="button" class="btn ghost sm" data-rt="permits">' + _t("عرض") + '</button></div>'; }
  /* v387: التصاريح حسب الدرس: الجديد أولًا (ومنه «تمت الموافقة، التصريح قيد الإصدار»)، ثم السارية حسب المسجد. المنتهي والملغى لا يُعرضان (أمر يوسف 16/12/2026) */
  const plMos = p => { const x = String(p.place || "").split("\u060C").map(t => t.trim()).filter(Boolean); return { mos: x[0] || "", area: x[1] || "" }; };
  const plTopic = (k, t) => { t = String(t || "").trim(); return t && t !== String(k || "").trim() && !["درس ديني", "درس", "محاضرة"].includes(t) ? t : ""; };
  function plList() { const M = new Map(), T = today(), st = p => PN.pstate(p, T).st;
    pmList().forEach(p => { const m = plMos(p), k = p.act ? p.act + (p.own ? "|" + p.id : "") : [p.sheikh, m.mos, p.kind].join("|");   /* own: موعد التصريح غير موعد نشاطه، فبطاقته وحدها */
      if (!M.has(k)) M.set(k, { k, type: p.kind || "درس ديني", title: plTopic(p.kind, p.topic), lect: p.sheikh, mos: m.mos, area: m.area, days: p.days, daily: p.daily, time: p.time, P: [] }); M.get(k).P.push(p); });
    (V.pmPend || []).forEach(a => { const k = a.act || a.k, o = M.get(k) || { k, P: [] }; M.set(k, { ...o, type: a.type, title: plTopic(a.type, a.title), lect: a.lect, mos: a.mosque ? (/^(مسجد|جامع|مسرح|قاعة)/.test(a.mosque) ? a.mosque : "مسجد " + a.mosque) : "", area: a.area || "", days: a.days, daily: a.daily, time: a.time, pend: a.since || T }); });
    const L = [...M.values()]; L.forEach(l => { l.P.sort((a, b) => (st(b) === "ساري") - (st(a) === "ساري") || String(b.until).localeCompare(String(a.until))); const c = l.P[0]; l.live = !!c && st(c) === "ساري"; l.fresh = l.pend || (l.live && c.issued && PN.days(T, c.issued) <= 14 && PN.days(T, c.issued) >= -1 ? c.issued : ""); });
    return L; }
  /* ملف أرفقه القسم: رابط موقّع من التخزين نفسه ينتهي بانتهاء التصريح */
  const plUrl = p => p.ext && /^https:\/\/nybuospfwbbtejvjivhd\.supabase\.co\/storage\//.test(p.url || "") ? p.url : "";
  /* 22/12: ملف التصريح المحفوظ على الخادم (دالة permit-pdf): رابط خمس دقائق لصاحب التصريح وحده؛ وقبل اكتمال الملف تُفتح صفحة التصريح */
  const ppBtn = (p, c) => '<button type="button" class="btn ghost' + c + '" data-ppdf="' + e(p.id) + '" aria-label="' + e(_t("ملف التصريح")) + ' PDF">PDF</button>';
  document.addEventListener("click", async ev => { const b = ev.target.closest && ev.target.closest("[data-ppdf]"); if (!b || b.disabled) return; const p = pmList().find(x => String(x.id) === b.dataset.ppdf); if (!p) return; b.disabled = true;
    try { const r = await fetch(FN.replace("portal-upload", "permit-pdf"), { method: "POST", headers: { "Content-Type": "application/json", apikey: K, Authorization: "Bearer " + K }, body: JSON.stringify({ s: S_, id: p.id }) }), j = await r.json();
      if (j.ok && String(j.url).startsWith(FN.split("/functions/")[0] + "/storage/v1/object/sign/permits/")) location.href = j.url; else if (j.why === "pending") location.href = "verify.html#" + encodeURIComponent(p.id + "." + p.code); else throw new Error("no"); }
    catch (_) { say(_t("تعذّر الاتصال، أعد المحاولة")); } finally { b.disabled = false; } });
  const plFile = p => p.ext ? (plUrl(p) ? '<a class="btn p sm" target="_blank" rel="noopener noreferrer" href="' + e(plUrl(p)) + '">' + _t("عرض التصريح") + '</a>' : '') : p.code ? '<span class="pl-f"><a class="btn p sm" target="_blank" rel="noopener" href="verify.html#' + encodeURIComponent(p.id + "." + p.code) + '">' + _t("عرض التصريح") + '</a>' + ppBtn(p, " sm") + '</span>' : '<button type="button" class="btn p sm" data-pmd="' + e(p.id) + '">' + _t("عرض التصريح") + '</button>';
  const plPm = p => { const s = PN.pstate(p, today()); return '<div class="pl-pm"><div class="tx"><span>' + _t("التصريح {0}", '<bdi dir="ltr">' + e(p.no || "") + '</bdi>') + '</span><span class="sub">' + (s.st === "ساري" ? _t("ينتهي في {0}", fd(p.until)) : _t("حتى {0}", fd(p.until))) + '</span></div>' + pmPill(s) + plFile(p) + '</div>'; };
  const plCard = l => { const when = [daysTxt(l), l.time ? _t(l.time) : ""].filter(Boolean).join(" · ");
    return '<article class="card pl-c' + (l.pend ? ' wait' : l.live ? '' : ' off') + '"><h3>' + e(_t(l.type || "درس ديني")) + (l.title ? ' · <bdi>' + e(l.title) + '</bdi>' : '') + '</h3><dl class="pl-d">' +
      (l.lect && (!SH() || / \/ |،/.test(l.lect)) ? '<div><dt>' + _t("المحاضر") + '</dt><dd><bdi>' + e(l.lect) + '</bdi></dd></div>' : '') + '<div><dt>' + _t("المسجد") + '</dt><dd><bdi>' + e([l.mos, l.area].filter(Boolean).join("\u060C ") || "—") + '</bdi></dd></div>' + (when ? '<div><dt>' + _t("الموعد") + '</dt><dd>' + e(when) + '</dd></div>' : '') + '</dl>' +
      (l.pend ? '<div class="pl-w" role="status"><b>' + _t("تمت الموافقة، التصريح قيد الإصدار") + '</b><span>' + _t("يظهر هنا مع ملفه فور صدوره.") + '</span></div>' : '') + l.P.map(plPm).join("") + (l.rn !== false && l.P[0] && l.P[0].act ? rnBox(docOf(l.P[0].act), 1) : '') +
      '</article>'; };
  function vPermits() { const L = plList(), news = L.filter(l => l.fresh).sort((a, b) => !!b.pend - !!a.pend || String(b.fresh).localeCompare(String(a.fresh))), now = L.filter(l => !l.fresh && l.live), G = new Map();
    now.sort((a, b) => String(a.mos).localeCompare(String(b.mos), "ar") || String(a.P[0].until).localeCompare(String(b.P[0].until))).forEach(l => { const k = [l.mos, l.area].filter(Boolean).join("\u060C ") || "—"; if (!G.has(k)) G.set(k, []); G.get(k).push(l); });
    const h2 = (t, n) => '<h2 class="sec-h">' + _t(t) + ' <span class="sub">(' + n + ')</span></h2>';
    return '<div class="hello"><h1>' + _t("التصاريح") + '</h1><p>' + (SH() ? _t("تصاريح دروسك السارية") : _t("كل درس وتصريحه الساري")) + '</p></div>' + soonCard(pmList()) + (L.length ?
      (news.length ? h2("الجديدة", news.length) + '<div class="pl-l">' + news.map(plCard).join("") + '</div>' : '') +
      (now.length ? h2("السارية حسب المسجد", now.length) + [...G].map(([m, A]) => '<h3 class="pl-m"><bdi>' + e(m) + '</bdi>' + (A.length > 1 ? ' <span class="sub">(' + A.length + ')</span>' : '') + '</h3><div class="pl-l">' + A.map(plCard).join("") + '</div>').join("") : '') : '<div class="card empty">' + _t("لا توجد تصاريح سارية الآن.") + '</div>'); }
  /* ===== التفاصيل في النافذة الواحدة (sheet) ===== */
  const fld = (l, v, full) => '<div class="sh-f' + (full ? ' full' : '') + '"><span>' + l + '</span><b>' + (v || "—") + '</b></div>';
  const lnk = (kind, id, t) => '<button type="button" class="link" data-rt="' + e(kind + "/" + id) + '">' + t + '</button>';
  function permitSheet(id) { const p = pmList().find(x => String(x.id) === String(id)); if (!p) return sheet(_t("التصريح"), '<p class="note">' + _t("التصريح غير موجود ضمن تصاريح الجالية.") + '</p>');
    const s = PN.pstate(p, today()), dd = Array.isArray(p.days) && p.days.length ? p.days.map(d => typeof d === "number" ? _t(DAYS[d] || "") : _t(String(d))).join(SEP()) : "";
    sheet(e(_t(PN.kindTitle(p.kind))) + ' <bdi dir="ltr">' + e(p.no || "") + '</bdi>', (p.ext ? (plUrl(p) ? '<a class="btn p" style="margin-bottom:12px" target="_blank" rel="noopener noreferrer" href="' + e(plUrl(p)) + '">' + _t("ملف التصريح") + '</a>' : '') : p.code ? '<a class="btn p" style="margin-bottom:12px" target="_blank" rel="noopener" href="verify.html#' + encodeURIComponent(p.id + "." + p.code) + '">' + _t("ملف التصريح") + '</a> ' + ppBtn(p, "") : '') + '<div class="sh-g">' + fld(_t("رقم التصريح"), '<bdi dir="ltr">' + e(p.no || "") + '</bdi>') + fld(_t("الحالة"), pmPill(s)) +
      fld(_t("النوع"), e(_t(p.kind || "درس ديني"))) + fld(_t("المكان"), e(p.place || "")) + (p.topic ? fld(_t("الموضوع"), e(p.topic), 1) : '') + (p.sheikh ? fld(_t("المحاضر"), e(p.sheikh)) : '') + (p.lang ? fld(_t("اللغة"), e(p.lang)) : '') +
      (p.date && (String(p.date) === String(p.until) || !/^(كل|أول|ثاني|ثالث|رابع|آخر)\s|^يوميًا/.test(String(p.time || "").trim())) ? fld(_t("التاريخ"), fd(p.date)) : '') + (dd ? fld(_t("الأيام"), dd) : '') + (p.time ? fld(_t("الوقت"), e(_t(p.time))) : '') + (p.dur ? fld(_t("المدة"), e(p.dur)) : '') + (p.issued ? fld(_t("تاريخ الإصدار"), fd(p.issued)) : '') +
      fld(_t("تاريخ الانتهاء"), fd(p.until) + (s.st === "ساري" ? ' · ' + _t("بعد {0} يومًا", s.d) : '')) + '</div>' + (p.act ? rnBox(docOf(p.act)) : '') +
      (p.act ? '<div class="pn-links">' + (p.act && (I.acts || []).some(a => a.id === p.act) ? lnk("activity", p.act, _t("النشاط المرتبط")) : '') + '</div>' : '')); }
  function actSheet(id) { const a = (I.acts || []).concat(I.acts_off || []).find(x => String(x.id) === String(id)); if (!a) return sheet(_t("النشاط"), '<p class="note">' + _t("النشاط غير موجود ضمن أنشطة الجالية.") + '</p>');
    const P = pmList().filter(p => p.act === a.id).sort((x, y) => String(y.until).localeCompare(String(x.until)));
    sheet(e(_t(a.type || "درس ديني")) + ' · ' + e(a.mosque || ""), '<div class="sh-g">' + fld(_t("النوع"), e(_t(a.type || "درس ديني"))) + fld(_t("الحالة"), e(_t(a.status || (a.end && a.end < today() ? "منتهٍ" : "ساري")))) +
      /* v223: انتهاء الموعد ليس دليل تنفيذ؛ التأكيد من الخادم (exec) وحده */
      ((a.grp || (a.end && a.end < today() ? "past" : "")) === "past" ? fld(_t("تأكيد التنفيذ"), a.exec && a.exec.n ? e(_t("نُفّذ، {0} مرة مؤكدة", a.exec.n)) : e(_t("لم يُؤكد التنفيذ"))) : "") +
      fld(_t("المسجد"), e(a.mosque || "") + (a.area ? ' · ' + e(a.area) : ''), 1) + fld(_t("الأيام"), e(daysTxt(a) || "")) + fld(_t("الوقت"), e(_t(a.time || ""))) + (a.lect ? fld(_t("المحاضر"), e(a.lect), 1) : '') +
      fld(_t("الموافقة"), a.doc ? '<bdi dir="ltr">' + e(a.doc) + '</bdi>' : _t("لا توجد موافقة مسجّلة")) + fld(_t("حتى"), a.end ? fd(a.end) : "") + '</div>' + (a.doc ? rnBox(a.doc) : '') +
      '<div class="pn-links">' + P.slice(0, 3).map(p => lnk("permit", p.id, _t("التصريح {0}", '<bdi dir="ltr">' + e(p.no) + '</bdi>'))).join("") + '</div>'); }
  /* الموافقة: نافذة #54 (من portal_me) ثم الجهة ونص الكتاب والكتب المرتبطة من portal_me_approval؛ والموافقة المنتهية أو غير المعروضة من الخادم وحده */
  function apSheet(no) { const has = (I.approvals || []).some(a => String(a.no) === String(no));
    if (has) apDetails(no); else sheet(_t("الموافقة {0}", '<bdi dir="ltr">' + e(no) + '</bdi>'), '<div class="spin">' + _t("جارٍ التحميل…") + '</div>');
    const fill = j => { const b = document.querySelector("#sh .sh-b"); if (!b || ($("sh").dataset.ap || no) !== no) return; $("sh").dataset.ap = no; b.querySelectorAll(".spin,.pn-apx").forEach(x => x.remove());
      if (!j) { if (!has) b.innerHTML = '<p class="note">' + _t("تعذّر تحميل تفاصيل الموافقة.") + '</p>'; return; }
      const x = document.createElement("div"); x.className = "pn-apx";
      x.innerHTML = (has ? '' : '<div class="sh-g">' + fld(_t("رقم الكتاب"), '<bdi dir="ltr">' + e(j.no) + '</bdi>') + fld(_t("الحالة"), e(_t(j.status || ""))) + fld(_t("الموضوع"), e(j.subj || ""), 1) + fld(_t("من"), fd(j.start)) + fld(_t("إلى"), fd(j.end)) + '</div>') +
        '<div class="sh-g">' + fld(_t("الجهة"), e(j.from || "")) + fld(_t("تاريخ الكتاب"), e(j.date || "")) + (j.to ? fld(_t("إلى الجهة"), e(j.to), 1) : '') + '</div>' +
        (j.body ? '<div class="pn-body"><b>' + _t("نص الكتاب") + '</b><p>' + e(j.body).replace(/\n/g, "<br>") + '</p></div>' : '') +
        '<div class="pn-body"><b>' + _t("المرفقات والكتب المرتبطة") + '</b>' + ((j.related || []).length ? '<p>' + j.related.map(r => '<bdi dir="ltr">' + e(r) + '</bdi>').join("\u060C ") + '</p>' : '<p class="note">' + _t("لا مرفقات محفوظة لهذا الكتاب في النظام.") + '</p>') + '</div>';
      b.appendChild(x); };
    if (V.ap[no]) return fill(V.ap[no]);
    rpc("portal_me_approval", { p_s: S_, p_no: no }).then(j => { if (j && j.ok) V.ap[no] = j; fill(j && j.ok ? j : null); }).catch(() => fill(null)); }
  /* v401 (طلب يوسف 16/12/2026): «تجديد الموافقة» يُفتح من أي مكان: أين وصل الطلب، وتصريح كل درس فيها للعرض والتنزيل */
  function renewSheet(no) { const a = PR_.find(no), doc = String(no), A = (a && a.acts && a.acts.length ? a.acts : (I.acts || []).concat(I.acts_off || []).filter(x => String(x.doc) === doc)), end = a && (a.due ? a.rend || a.end : a.end);
    const say = !a ? _t("انتهت هذه الموافقة أو لم تعد ضمن أنشطتكم.") : PR_.renewed(a) ? _t("جُدِّدت، والتصاريح الجديدة أدناه.") : a.answer === "لا" ? _t("اخترتم عدم تجديدها، وتبقى سارية حتى {0}.", fd(end)) : a.due === false ? _t("التصاريح الحالية سارية حتى {0}. طلب التجديد مسجّل لدى القسم، ويبدأ العمل عليه قبل انتهائها بأسبوعين.", fd(end)) : _t("طلب التجديد لدى القسم، وجارٍ عمل اللازم. تنتهي في {0}.", fd(end));
    sheet(_t("تجديد الموافقة {0}", '<bdi dir="ltr">' + e(doc) + '</bdi>'), '<p class="rn-s">' + say + '</p>' + (a && !a.answer ? rnBox(doc) : '') + (A.length ? '<h3 class="sec-h">' + _t("الدروس وتصاريحها") + ' <span class="sub">(' + A.length + ')</span></h3><div class="pl-l">' + A.map(x => { const P = pmList().filter(p => p.act === x.id || (x.pno && p.no === x.pno)).sort((p, q) => String(q.until).localeCompare(String(p.until)))[0];
      return plCard({ type: x.type, title: plTopic(x.type, x.title), lect: x.lect, mos: x.mosque ? (/^(مسجد|جامع)/.test(x.mosque) ? x.mosque : "مسجد " + x.mosque) : "", area: x.area || "", days: x.days, daily: x.daily, time: x.time, live: true, rn: false, P: P ? [P] : [] }) .replace("</article>", P ? "</article>" : '<p class="note">' + _t("لا تصريح لهذا الدرس بعد.") + '</p></article>'); }).join("") + '</div>' : '')); V.rnw = doc; }
  /* عرض ملف التصريح مباشرة من أي شاشة */
  function fileOpen(id) { const p = pmList().find(x => String(x.id) === String(id)); if (p && p.code) return pvOpen(_t("التصريح"), "verify.html#" + encodeURIComponent(p.id + "." + p.code)); go("#permit/" + encodeURIComponent(id)); }
  function openDetail(r) { V.opening = 1; try { r.kind === "approval" ? apSheet(r.id) : r.kind === "permit" ? permitSheet(r.id) : r.kind === "renew" ? renewSheet(r.id) : r.kind === "notice" ? void ntOpen(r.id) : actSheet(r.id); } finally { V.opening = 0; } }

  /* ===== الروابط والرجوع ===== */
  const go = h => { if (location.hash === h) return route(); V.pushed = true; location.hash = h; };
  const _cs = closeSheet;
  closeSheet = function () { const had = !!$("sh"); _cs(); if (!had || V.opening) return; const r = PN.parse(location.hash);
    if (r && r.kind) { if (V.pushed) { V.pushed = false; history.back(); } else history.replaceState(null, "", tab === "home" ? location.pathname : "#" + tab); } };
  /* الطلبات للمنسق ونائبه وحدهما، والخادم يرفضها من الخطيب */
  const own = r => r.tab === "new" && SH() ? { tab:"home" } : r;
  function route() { let r = PN.parse(location.hash); if (!r) return; r = own(r);
    if (!S_ || !I) { V.pend = r; V.pendH = location.hash; try { sessionStorage.setItem("pc-route", location.hash); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } return; }
    if (r.view) sub.calv = r.view;
    if (r.tab && (r.tab !== tab || (r.sub && sub[r.tab] !== r.sub) || r.view)) { tab = r.tab; if (r.sub) sub[r.tab] = r.sub; V.sup = 1; try { draw(); } finally { V.sup = 0; } }
    if (r.tab==="msg"&&r.sub==="circ"&&typeof pcShow==="function") void pcShow(true);
    if (r.kind) openDetail(r); else if ($("sh")) { V.pushed = false; _cs(); } }
  addEventListener("hashchange", route);
  { const r0 = PN.parse(location.hash); let s0 = null; try { s0 = sessionStorage.getItem("pc-route"); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ }
    V.pend = r0 && (r0.kind || r0.tab !== "home") ? r0 : s0 ? PN.parse(s0) : null; V.pendH = V.pend ? (r0 && V.pend === r0 ? location.hash : s0) : ""; }
  const _draw = draw;
  draw = function (x) { if (V.pend && S_ && I && !x) { const r = own(V.pend); V.pend = null; try { sessionStorage.removeItem("pc-route"); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ }
      if (r.tab) { tab = r.tab; if (r.sub) sub[r.tab] = r.sub; if (r.view) sub.calv = r.view; } const out = _draw.apply(this, arguments); history.replaceState(null, "", V.pendH || (r.tab === "home" ? location.pathname : "#" + r.tab)); V.pendH = "";
      if (r.kind) setTimeout(() => openDetail(r), 0); return out; }
    const out = _draw.apply(this, arguments);
    if (!V.sup && S_ && I && !x) { const cur = PN.parse(location.hash); if (cur && !cur.kind && (cur.tab || "home") !== tab) history.pushState(null, "", tab === "home" ? location.pathname : "#" + tab); }
    return out; };
  /* v401 (طلب يوسف 16/12/2026): خانة رجوع واحدة في أعلى الصفحة لكل شاشة داخلية، وزر رجوع الجوال يعمل مثلها.
     التصريح والشهادة يُفتحان داخل البوابة (pvOpen) بدل نافذة جديدة بلا رجوع كانت تُلزم بإغلاق التطبيق. */
  const BK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg><span>', st = k => !!(history.state && history.state[k]);
  const bkShow = on => { const b = $("bk"); if (!b) return; b.hidden = !on; b.innerHTML = BK + e(_t("رجوع")) + '</span>'; document.querySelector(".bar-in").classList.toggle("has-bk", on); };
  const inner = () => { V.inner = false; const y = V.y || 0; V.sup = 1; try { draw(); } finally { V.sup = 0; } scrollTo(0, y); };
  { const d0 = draw; draw = function (x) { const was = V.inner, y = scrollY, end = /class="card ok-box"/.test(String(x || "").slice(0, 80)); if (x && !was) V.y = y; V.inner = !!x;
      const out = d0.apply(this, arguments); if (x) { if (!st("pi")) history.pushState({ pi: 1 }, "", location.href); } else if (st("pi")) history.replaceState(null, "", location.href);
      bkShow(x ? !end : tab === "me"); return out; };
    const l0 = login; login = function () { V.inner = false; bkShow(false); return l0.apply(this, arguments); }; }
  const pvClose = () => { const o = $("pv"); if (!o) return false; o.remove(); document.body.classList.remove("pv-on"); if (V.pvF && V.pvF.isConnected) V.pvF.focus(); return true; };
  window.pvOpen = function (title, url, doc) { pvClose(); V.pvF = document.activeElement; const o = document.createElement("div"); o.id = "pv"; o.className = "pv"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", title);
    o.innerHTML = '<div class="pv-b"><button type="button" class="bk" data-pvx>' + BK + e(_t("رجوع")) + '</span></button><b>' + e(title) + '</b></div><iframe allow="web-share" title="' + e(title) + '"></iframe>';
    const f = o.querySelector("iframe"); if (doc) f.srcdoc = doc; else f.src = url; document.body.appendChild(o); document.body.classList.add("pv-on"); history.pushState({ pv: 1 }, "", location.href); o.querySelector("[data-pvx]").focus(); };
  addEventListener("popstate", () => { if (!st("pv") && pvClose()) return; if (V.inner && !st("pi")) inner(); });
  document.addEventListener("click", ev => { const a = ev.target.closest && ev.target.closest('a[href^="verify.html#"]'); if (a && !ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); return pvOpen(_t("التصريح"), a.getAttribute("href")); }
    { const f = ev.target.closest("[data-pmf]"); if (f) { ev.preventDefault(); ev.stopPropagation(); return fileOpen(f.dataset.pmf); } }
    if (ev.target.closest("[data-pvx]")) return st("pv") ? history.back() : pvClose();
    if (ev.target.closest("#bk")) { if (V.inner) return st("pi") ? history.back() : inner(); tab = "home"; draw(); } });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && $("pv")) { ev.stopImmediatePropagation(); st("pv") ? history.back() : pvClose(); } }, true);
  function redraw() { if (V.inner) return; const y = scrollY; V.sup = 1; try { draw(); } finally { V.sup = 0; } scrollTo(0, y); }
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", ev => { const d = ev.data || {}; if (d.type === "fresh") return pmFresh(true); if (d.type === "open" && /#/.test(d.link || "")) { const h = "#" + String(d.link).split("#")[1]; if (h !== location.hash) location.hash = h; else route(); } });

  /* ===== البحث السريع ===== */
  const kindName = k => k === "activity" ? _t("نشاط") : k === "approval" ? _t("موافقة") : k === "request" ? _t("طلب") : _t("تصريح");
  function searchSheet() { sheet(_t("بحث"), '<input id="pn-q" type="search" autocomplete="off" enterkeyhint="search" placeholder="' + e(_t("رقم الطلب أو التصريح، أو اسم المسجد أو المحاضر")) + '" aria-label="' + e(_t("بحث")) + '"><div id="pn-r" class="pn-r" role="listbox"></div><p class="note">' + _t("يبحث في الطلبات والأنشطة والتصاريح.") + '</p>');
    const q = $("pn-q"); q.focus(); q.addEventListener("input", () => { const R = PN.search(q.value, { acts: I.acts, approvals: I.approvals, permits: pmList(), requests: I.requests });
      $("pn-r").innerHTML = PN.norm(q.value).length < 2 ? '' : R.length ? R.map(r => '<button type="button" role="option" class="pn-ri" data-rt="' + e(r.kind + "/" + r.id) + '">' + svg(r.kind === "activity" ? "act" : r.kind === "approval" ? "ap" : "permits") + '<span><b>' + kindName(r.kind) + (r.no ? ' <bdi dir="ltr">' + e(r.no) + '</bdi>' : '') + '</b><small>' + e([r.title, r.sub].filter(Boolean).join(" · ")) + '</small></span></button>').join("") : '<p class="empty">' + _t("لا نتائج.") + '</p>'; });
    q.addEventListener("keydown", ev => { if (ev.key === "Enter") { const f = $("pn-r").querySelector("[data-rt]"); if (f) f.click(); } }); }

  /* ===== الضغط ولوحة المفاتيح: يسبق معالج #54 لتمر الموافقة عبر الرابط (فيعمل الرجوع) ===== */
  const target = el => el.closest("[data-rt],[data-apd],[data-pmd],[data-actd],[data-goto],[data-pnsearch]");
  const act = t => { const D = t.dataset;
    if (D.pnsearch !== undefined) return searchSheet();
    if (D.rt) { const [k, ...r] = D.rt.split("/"); if (k === "request") { document.querySelector(".sh-x,[data-shx]")?.click(); return openJourney(r[0]); } return go(r.length ? PN.href(k, r.join("/")) : "#" + k); }
    if (D.goto) return go("#" + D.goto);
    /* (14/12/2026) بند موافقة في «ما ينتظرك»: يفتح تفاصيلها وكل أنشطتها (النوع والمسجد والأيام والوقت والمحاضر) قبل قرار التجديد؛ بلا نص الكتاب (JL-BOOKS) */
    if (D.apd) return apDetails(D.apd);
    if (D.pmd) return go(PN.href("permit", D.pmd)); if (D.actd) return go(PN.href("activity", D.actd)); };
  document.addEventListener("click", ev => { const t = target(ev.target); if (!t) return; const inner = ev.target.closest("button,a,select,input,textarea");
    if (inner && inner !== t) return; ev.stopPropagation(); ev.preventDefault(); act(t); }, true);
  document.addEventListener("keydown", ev => { if (ev.key !== "Enter" && ev.key !== " ") return; const t = ev.target.closest && target(ev.target); if (!t || (ev.target !== t && !ev.target.matches("[role=button]")) || /^(BUTTON|A)$/.test(t.tagName)) return; ev.stopPropagation(); ev.preventDefault(); act(t); }, true);

  /* الرئيسية: تنبيه التصاريح القريبة، وبطاقتا العدد تفتحان صفحتيهما */
  const _vHome = vHome;
  vHome = function () { let h = _vHome(); if (SH()) return h;
    h = h.replace(/<div class="stat">(<b>\d+<\/b><span>نشاط مسجّل<\/span>)/, '<div class="stat apd" data-goto="acts" role="button" tabindex="0">$1').replace(/<div class="stat">(<b>\d+<\/b><span>تصريح ساري<\/span>)/, '<div class="stat apd" data-goto="permits" role="button" tabindex="0">$1');
    const s = soonCard(pmList()); return s ? h.replace('<div id="home-x">', s + '<div id="home-x">') : h; };
})();
