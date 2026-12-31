/* JL-PORTAL-HOME (v239، المسار J): تجربة المنسق في «بوابة إنجاز».
   1) «ما ينتظرك» أعلى الرئيسية: موافقات تقترب نهايتها ولم يُردّ عليها (تجديد / لا مباشرة)، وطلبات ردّ عليها القسم وهي مفتوحة،
      ورسائل جديدة من القسم (ردود الاستفسارات غير المقروءة على هذا الجهاز)، وتصاريح تنتهي خلال 14 يومًا. يحل محل قسم
      «أنشطة تقترب نهاية موافقتها» وتنبيه التصاريح حتى لا يتكرر شيء.
   2) «طلب جديد» بخطوات أقل: نسخ نشاط سابق للجالية بلمسة، واقتراح أسماء المحاضرين السابقين، ومسودة تُحفظ تلقائيًا
      على الجهاز (localStorage داخل try/catch) وتُستعاد بعد إغلاق الصفحة وتُمسح بعد الإرسال الناجح، وتحقق فوري تحت كل حقل.
   3) رحلة الطلب: المرحلة الحالية مفتوحة بتفاصيلها تلقائيًا.
   البيانات كلها من portal_me الحالية (لا دوال خادم جديدة). المنطق الصرف في PH_ ويُختبر في tools/tests/portal-home.test.js. */
const PH_ = {
  FINAL: ["معتمد", "مرفوض", "مكتمل", "ملغى"],
  days(d, today) { return Math.round((new Date(String(d).slice(0, 10) + "T00:00") - new Date(today + "T00:00")) / 864e5); },
  /* ما ينتظر المنسق: [{k, ...}] الأهم أولًا، وwait = عدد ما يحتاج منه إجراء */
  todo(I, today, seen, pm) {
    const S = new Set(seen || []), out = [];
    /* 22/12: تصريح صدر حديثًا ولم يُفتح بعد على هذا الجهاز: أول ما يراه المنسق */
    const N = (pm || []).filter(p => { const d = p.issued ? PH_.days(p.issued, today) : -99; return d <= 0 && d >= -5 && !S.has("p:" + p.id); });
    if (N.length) out.push({ k: "pnew", N });
    (I.approvals || []).forEach(a => { if (a.due === false || (typeof apNone === "function" && apNone(a))) return; /* v391: التصريح ساري، أو نشاط أُقيم وانتهى */ const d = PH_.days(a.due && a.rend || a.end, today); if (d <= 14 && d >= -90 && (a.answer !== "لا" || a.clash || a.mine === false || a.decided)) out.push({ k: a.answer ? "ans" : "renew", d, a }); });
    (I.requests || []).forEach(q => {
      if (q.kind === "استفسار") { if (q.reply && !S.has(String(q.no))) out.push({ k: "msg", q }); return; }
      if (q.reply && !q.done && !PH_.FINAL.includes(q.status)) out.push({ k: "reply", q });
    });
    (I.permits || []).forEach(p => { const d = PH_.days(p.until, today); if (d >= 0 && d <= 14) out.push({ k: "permit", d, p }); });
    const R = { pnew: -1, renew: 0, reply: 1, msg: 2, permit: 3, ans: 4 };
    out.sort((x, y) => R[x.k] - R[y.k] || (x.d ?? 0) - (y.d ?? 0));
    return { items: out, wait: out.filter(x => !["ans", "pnew"].includes(x.k)).length };
  },
  /* ما صدر خلال 30 يومًا ولم يره هذا الحساب بعد (portal_me_permit_seen)، الأحدث أولًا */
  news(pm, today, seen) { const S = new Set(seen || []);
    return (pm || []).filter(p => { const d = p.issued ? PH_.days(p.issued, today) : -99; return d <= 0 && d >= -30 && !S.has(p.id); }).sort((x, y) => String(y.issued).localeCompare(String(x.issued))); },
  /* نشاطات سابقة للجالية تصلح قالبًا: فريدة بالنوع والمسجد والوقت والمحاضر */
  recent(I, types, times) {
    const m = new Map();
    for (const a of [...(I.acts || []), ...(I.acts_off || [])]) {
      if (!a || !a.mosque) continue; const k = [a.type, a.mosque, a.time, a.lect].join("|"); if (m.has(k)) continue;
      m.set(k, { type: types.includes(a.type) ? a.type : types[0], mosRaw: a.mosque, title: a.title || "", time: times.includes(a.time) ? a.time : "", lect: a.lect || "", days: Array.isArray(a.days) ? a.days.filter(x => x >= 0 && x <= 6) : [] });
      if (m.size >= 8) break;
    }
    return [...m.values()];
  },
  lects(I) { return [...new Set([...(I.acts || []), ...(I.acts_off || [])].flatMap(a => String(a && a.lect || "").split(/\s+\/\s+/).map(x => x.trim())).filter(Boolean))].slice(0, 40); },
  /* أخطاء نشاط واحد: [[المفتاح، الرسالة]] بالترتيب نفسه لتحقق الإرسال في portal.html */
  check(a, hasPdf, unreg, q = { t: 1, te: "اكتب عنوان الدرس", s: 1, se: "اكتب نبذة مختصرة عن الدرس" }, now = new Date(Date.now() + 108e5).toISOString().slice(0, 10)) {
    const r = [], s = k => String(a[k] || "").trim();
    if (!s("mosRaw")) r.push(["mosRaw", "اكتب اسم المسجد"]);
    if (!hasPdf) {
      if (q.t && !s("title")) r.push(["title", q.te]);
      if (q.s && !s("summary")) r.push(["summary", q.se]);
      if (!(a.days || []).length) r.push(["days", "اختر يومًا واحدًا على الأقل"]);
      if (!a.time) r.push(["time", "اختر الوقت"]);
      if (!a.lectOk) r.push(["lectOk", q.qe || "اختر هل المحاضر معتمد من الوزارة"]);
    }
    if (typeof jumBad === "function" && jumBad(a)) r.push(["days", JUM_ONLY]);
    const n = unreg ? 2 : (q.d || []).length;   /* عدد حقول التاريخ الظاهرة: لا يُفحص تاريخ لا يراه المنسق */
    if (n === 2) { if (!a.start && (unreg || a.end)) r.push(["start", unreg ? "اكتب تاريخ بداية النشاط" : "اكتب تاريخ بداية الدورة"]); else if (a.end && a.end < a.start) r.push(["end", "تاريخ النهاية قبل البداية"]); }
    if (n === 1 && a.start) { if (a.start < now) r.push(["start", "هذا التاريخ مضى"]); else if ((a.days || []).join() !== String(new Date(a.start + "T12:00:00").getDay())) r.push(["days", "اليوم لا يطابق تاريخ المحاضرة"]); }
    return r;
  },
  /* المسودة: ما يستحق الحفظ فقط، وفارغة = null */
  pack(st) {
    const acts = (st.acts || []).map(a => { const o = {}; for (const k of ["type", "gov", "mosRaw", "area", "title", "summary", "days", "time", "lect", "lectOk", "people", "docNo", "start", "end"]) if (a[k] != null && a[k] !== "" && !(Array.isArray(a[k]) && !a[k].length)) o[k] = a[k]; return o; });
    const has = acts.some(a => Object.keys(a).some(k => k !== "type")) || (st.org || "").trim() || (st.nt || "").trim();
    return has ? { v: 1, at: st.at || new Date().toISOString(), kind: st.kind, ref: st.ref || "", org: st.org || "", nt: st.nt || "", acts: acts.length ? acts : [{}] } : null;
  },
  key(I) { let h = 0; const s = (I && I.comm || "") + "|" + (I && I.me && I.me.name || ""); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return "draft-" + (h >>> 0).toString(36); },
};
if (typeof module !== "undefined") module.exports = PH_;

if (typeof window !== "undefined" && typeof vHome === "function") (function () {
  const today = () => iso(new Date());
  const seen = () => { try { return JSON.parse(LS.g("seen") || "[]"); } catch (_) { return []; } };
  document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-jr],[data-pseen]"); if (!b) return;
    const L = seen(), K = b.dataset.jr ? [b.dataset.jr] : b.dataset.pseen.split(",").map(x => "p:" + x); LS.s("seen", JSON.stringify([...new Set([...L, ...K])].slice(-300))); }, true);

  /* ===== عند الدخول: «تمت الموافقة وصدر التصريح» (طلب يوسف 27/12/2026) =====
     لمن لم يفعّل الإشعارات: نافذة بما صدر له ولم يره. تُسجَّل الرؤية لحسابه عند إغلاقها أو فتح «التصاريح»، فلا تعود ولو دخل من جهاز آخر. */
  let NW = { s: "", seen: null };
  const nwList = () => NW.seen && NW.s === S_ && typeof pmIssued === "function" ? PH_.news(pmIssued(), today(), NW.seen) : [];
  function nwMark(L) { if (!L.length) return; NW.seen = NW.seen.concat(L); rpc("portal_me_permit_seen", { p_s: S_, p_ids: L }).catch(() => { /* تعود في الدخول القادم */ }); }
  function nwShow() {
    if (!S_ || !I || SH()) return;
    if (NW.s !== S_) { const s = S_; NW = { s, seen: null }; rpc("portal_me_permit_seen", { p_s: s, p_ids: [] }).then(j => { if (j && j.ok && NW.s === s) { NW.seen = j.seen || []; nwShow(); } }).catch(() => { /* تبقى بطاقة الرئيسية */ }); return; }
    if (tab === "permits") return nwMark(nwList().map(p => p.id));
    if (tab !== "home" || TGON || !LS.g("tg1") || $("sh") || $("pv") || $("lg-sh")) return;
    const N = nwList(), off = N.length && pushCard(); if (!N.length) return;
    NW.at = N.map(p => p.id); sheet(_t("✓ تمت الموافقة وصدر التصريح"), '<div id="ph-nw" class="ph-nw"><p>' + _t("صدرت تصاريح أنشطتكم التالية، وتجدونها مع ملفاتها في «التصاريح».") + '</p>' + N.slice(0, 3).map(p => '<div class="sh-a"><b><bdi>' + e(p.place || p.topic || "") + '</bdi></b><span><bdi>' + e(p.sheikh || "") + '</bdi></span><span><bdi dir="ltr">' + e(p.no) + '</bdi> · ' + _t("حتى {0}", fd(p.until)) + '</span></div>').join("") +
      (N.length > 3 ? '<p class="sub">' + _t("وتصاريح أخرى: {0}", N.length - 3) + '</p>' : "") + '<button type="button" class="btn p" data-shx data-rt="permits">' + _t("عرض التصاريح") + '</button>' +
      '<div class="ph-how"><b>' + _t("كيف تتابع تصاريحك؟") + '</b><ol><li>' + _t("افتح «التصاريح» من قائمة البوابة.") + '</li><li>' + _t("اضغط التصريح لعرضه أو تنزيل ملفه.") + '</li><li>' + _t("كل تصريح جديد يظهر لك هنا عند دخولك.") + '</li></ol></div>' +
      (/data-pushon/.test(off) ? '<button type="button" class="btn ghost" data-nwpush>' + _t("فعّل التنبيهات ليصلك التصريح فور صدوره") + '</button>' : off) + '</div>'); }
  { const d0 = draw; draw = function (x) { const out = d0.apply(this, arguments); if (!x) nwShow(); return out; };
    const c0 = closeSheet; closeSheet = function () { if ($("ph-nw")) nwMark(NW.at || []);   /* ما عُرض فيها وحده: ما وصل وهي مفتوحة يظهر بعدها */
      return c0.apply(this, arguments); }; }
  document.addEventListener("click", async ev => { const b = ev.target.closest && ev.target.closest("[data-nwpush]"); if (!b) { if (nwList().length) setTimeout(nwShow, 400); return; }   /* بعد الجولة التعريفية أو إغلاق نافذة أخرى */ await pushOn(b); if (LS.g("push") === "1") b.remove(); });

  /* ===== 1) ما ينتظرك ===== */
  const DOT = { pnew: "i", renew: "w", reply: "w", msg: "i", permit: "w", ans: "" };
  const where = a => e([...new Set(apActs(a).map(x => x.mosque).filter(Boolean))].join(SEP()) || _t("موافقة نشاط"));
  function row(x) {
    let t = "", s = "", act = "";
    if (x.k === "pnew") { const N = x.N, p = N[0], one = N.length === 1;
      return '<div class="ph-r ph-pnew"><span class="ph-dot i" aria-hidden="true"></span><div class="tx"><b>' + _t("✓ تمت الموافقة وصدر التصريح") + '</b><span class="sub">' + (one ? '<bdi dir="ltr">' + e(p.no) + '</bdi> · <bdi>' + e(p.place || "") + '</bdi> · ' + _t("حتى {0}", fd(p.until)) : _t("{0} تصريح", N.length) + " · <bdi>" + e([...new Set(N.map(y => y.sheikh).filter(Boolean))].slice(0, 3).join("\u060C ")) + "</bdi>") + '</span></div><div class="ph-act"><button type="button" class="btn p sm" data-pseen="' + e(N.map(y => y.id).join(",")) + '" data-rt="' + (one ? "permit/" + e(p.id) : "permits") + '">' + _t("عرض التصريح") + '</button></div></div>'; }
    if (x.k === "renew" || x.k === "ans") { const a = x.a; t = where(a); s = (x.d < 0 ? _t("انتهت في {0}", fd(apEnd(a))) : _t("تنتهي في {0}", fd(apEnd(a))) + " · " + _t("بعد {0} يومًا", x.d)); s += '<button type="button" class="ph-det" data-apd="' + e(a.no) + '">' + _t("التفاصيل") + ' ›</button>';
      act = x.k === "ans" ? rnState(a)
        : '<button type="button" class="btn p sm" data-ra="نعم" data-no="' + e(a.no) + '">' + _t("تجديد") + '</button><button type="button" class="btn ghost sm" data-ra="لا" data-no="' + e(a.no) + '">' + _t("لا") + '</button>'; }
    else if (x.k === "reply" || x.k === "msg") { const q = x.q; t = x.k === "msg" ? _t("رسالة جديدة من القسم") : _t("ردّ القسم على طلبك"); s = _t("طلب رقم {0}", rqn(q.no)) + " · <bdi>" + e(q.subj || "") + "</bdi>";
      act = '<button type="button" class="btn ' + (x.k === "msg" ? "s" : "p") + ' sm" data-jr="' + e(q.no) + '">' + (x.k === "msg" ? _t("قراءة") : (reqHasJourney(q) ? _t("متابعة الطلب") : _t("التفاصيل"))) + '</button>'; }
    else { const p = x.p; t = _t("التصريح {0}", '<bdi dir="ltr">' + e(p.no) + '</bdi>'); s = e(p.mosque || "") + " · " + _t("حتى {0}", fd(p.until)); act = '<button type="button" class="btn ghost sm" data-pmd="' + e(p.id) + '">' + _t("عرض") + '</button>'; }
    /* (طلب يوسف 14/12/2026) بند الموافقة التي تحتاج تجديدًا يُضغط فيفتح تفاصيلها وأنشطتها (نافذة apDetails نفسها) */
    const ap = (x.k === "renew" || x.k === "ans") && x.a && x.a.no ? ' apd" data-apd="' + e(x.a.no) + '" title="' + e(_t("عرض الأنشطة")) : "";
    return '<div class="ph-r ph-' + x.k + ap + '"><span class="ph-dot ' + DOT[x.k] + '" aria-hidden="true"></span><div class="tx"><b' + (ap ? ' role="button" tabindex="0"' : "") + '>' + t + '</b><span class="sub">' + s + '</span>' + (x.k === "reply" ? reqContext(x.q) + reqReply(x.q) : "") + '</div><div class="ph-act">' + act + '</div></div>';
  }
  function chips(L) {
    const n = k => L.filter(x => x.k === k).length, C = [["renew", "{0} موافقة تحتاج ردك"], ["reply", "{0} طلب فيه ردّ من القسم"], ["msg", "{0} رسالة جديدة"], ["permit", "{0} تصريح ينتهي قريبًا"]];
    return C.filter(([k]) => n(k)).map(([k, t]) => '<span class="ph-chip ' + k + '">' + _t(t, n(k)) + '</span>').join("");
  }
  function todoCard() {
    const T = PH_.todo(I, today(), seen(), typeof pmIssued === "function" ? pmIssued() : []), L = T.items;
    if (!L.length) return '<div class="card ph-todo ph-calm"><span class="ph-ok" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><div class="tx"><b>' + _t("لا شيء ينتظرك الآن") + '</b><span class="sub">' + _t("طلباتك تُتابع لدى القسم، ويظهر هنا كل ما يحتاج ردك.") + '</span></div></div>';
    return '<section class="card ph-todo" aria-labelledby="ph-h"><div class="ph-hd"><h2 id="ph-h">' + _t("ما ينتظرك") + '</h2>' + (T.wait ? '<span class="ph-n">' + T.wait + '</span>' : '') + '</div>' + (T.wait ? '<div class="ph-chips">' + chips(L) + '</div>' : '') +
      '<div class="ph-list">' + L.slice(0, 8).map(row).join("") + '</div>' + (L.some(x => x.k === "renew") ? '<p class="note ph-foot">' + _t("عند اختيار «تجديد» يُعِدّ القسم كتاب التجديد ويرسله لإدارة المساجد.") + '</p>' : '') + '</section>';
  }
  /* ===== (14/12/2026) خدمات البوابة: كل المعاملات في مكان واحد، بضغطة تفتح المعاملة نفسها ===== */
  function svcCard() {
    const S = SH() ? [["msg", "serm", "", "تسجيل خطبة أو درس"], ["permits", "", "", "تصاريحي"], ["acts", "", "", "أنشطتي"], ["me", "", "", "تحديث بياناتي"]].filter(Boolean) : [["new", "", "جديد", "نشاط جديد"], rnAny() ? ["new", "", "تجديد", "تجديد موافقة"] : null, NOFRI() ? null : ["new", "", "استبدال", "استبدال خطيب"], ["new", "", "نشاط غير مسجل", "تسجيل نشاط غير مسجل"], ["new", "", "قاعة", "حجز قاعة"],
      ["acts", "", "#mos", "مساجدي"], ["acts", "", "", "تعديل أو إيقاف نشاط"], NOFRI() ? null : ["msg", "serm", "", "تسجيل خطبة أو درس"], ["me", "acc", "#rl", "رابط تسجيل للخطيب"], ["msg", "ask", "", "مراسلة القسم"], ["me", "", "", "تحديث بياناتي"]].filter(Boolean);
    return '<section class="card ph-svc" aria-labelledby="ph-svc-h"><div class="ph-hd"><h2 id="ph-svc-h">' + _t("خدمات البوابة") + '</h2></div><div class="ph-svc-g">' +
      S.map(([tb, sb, k, t]) => '<button type="button" class="ph-svc-b" data-tab="' + tb + '"' + (sb ? ' data-sub="' + sb + '"' : '') + (k === "#rl" ? ' data-rlgo="1"' : k === "#mos" ? ' data-mosgo="1"' : k ? ' data-svk="' + e(k) + '"' : '') + '>' + _t(t) + '</button>').join("") + (standalone ? "" : '<button type="button" class="ph-svc-b" data-inst>' + _t("تثبيت البوابة كتطبيق") + '</button>') + '</div></section>';
  }
  /* ===== v409: تثبيت البوابة تطبيقًا مستقلًا: أندرويد بضغطة، وآيفون بخطوات سفاري (أبل لا تسمح بالتثبيت من الزر) ===== */
  let INST = null;
  addEventListener("beforeinstallprompt", ev => { ev.preventDefault(); INST = ev; }); addEventListener("appinstalled", () => { INST = null; LS.s("inst", "1"); document.querySelectorAll(".ph-inst").forEach(x => x.remove()); });
  const instT = () => _t("ثبّت البوابة على جوالك وفعّل الإشعارات");
  /* v806: الإشعارات للخطيب أيضًا (كانت البطاقة مخفية عنه، ولم يفعّلها أحد من 47). وحيث يعمل الإشعار بلا تثبيت (أندرويد والحاسوب) تظهر بطاقته أولًا،
     والتثبيت باقٍ في «خدمات البوابة». آيفون لا يقبل الإشعار إلا بعد الإضافة إلى الشاشة الرئيسية، فيرى بطاقة التثبيت */
  const instCard = () => standalone || LS.g("inst") === "1" || (!iOS && /data-pushon/.test(pushCard())) ? !pushCard() ? "" : '<div style="margin-bottom:14px">' + pushCard() + '</div>' : '<div class="card note-card ph-inst"><img src="brand/bawaba-192.png" alt="" width="40" height="40"><div class="tx"><b>' + instT() + '</b><span>' + _t("أيقونة على شاشة جوالك تفتح البوابة مباشرة.") + '</span></div><button type="button" class="btn p sm" data-inst>' + _t("تثبيت") + '</button><button type="button" class="ph-ix" data-instx aria-label="' + e(_t("إغلاق")) + '">×</button></div>';
  document.addEventListener("click", async ev => { const c = ev.target.closest && ev.target.closest("[data-inst],[data-instx]"); if (!c) return;
    if (c.dataset.instx !== undefined) { LS.s("inst", "1"); return c.closest(".ph-inst").remove(); }
    if (INST) { const p = INST; INST = null; await p.prompt(); return; }
    const H = iOS ? HLP_I : /Android/.test(navigator.userAgent) ? HLP_A : HLP_I + HLP_A;
    sheet(instT(), '<div class="hcard">' + H + HLP_N + '</div>'); });
  document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-svk]"); if (b) kind = b.dataset.svk; }, true);
  /* v343: «رابط تسجيل للخطيب» يفتح نموذج الرابط مباشرة في «حسابي» */
  document.addEventListener("click", ev => { if (!(ev.target.closest && ev.target.closest("[data-rlgo]"))) return; RLO = true;
    const go = () => { const d = document.querySelector("[data-rldet]"); if (d) { d.open = true; const sec = d.previousElementSibling || d; scrollTo(0, sec.getBoundingClientRect().top + scrollY - 70); } }; setTimeout(go, 150); setTimeout(go, 700); }, true);
  const _vHome = vHome;
  vHome = function () {
    let h = _vHome(); if (RO() || !I) return h;
    /* v409 (طلب منسق عبر يوسف 17/12/2026): خدمات البوابة للخطباء والمشايخ أيضًا */
    if (SH()) { const i = h.indexOf('<div class="sec"><h2>تصاريحي</h2>'); return i < 0 ? h + svcCard() : h.slice(0, i) + instCard() + svcCard() + h.slice(i); }
    const a = h.indexOf('<div class="sec"><h2>أنشطة تقترب نهاية موافقتها</h2></div>');
    if (a >= 0) { const n = h.indexOf('عند اختيار «تجديد»', a), z = n >= 0 ? h.indexOf("</p>", n) + 4 : -1; if (z > a) h = h.slice(0, a) + h.slice(z); }
    h = h.replace(/<div class="card note-card pn-soon"[\s\S]*?data-rt="permits">[^<]*<\/button><\/div>/, "");
    const i = h.indexOf('<div class="stats">'); return i < 0 ? todoCard() + instCard() + svcCard() + h : h.slice(0, i) + todoCard() + instCard() + svcCard() + h.slice(i);
  };

  /* ===== 2) طلب جديد: مسودة، ونسخ من نشاط سابق، وتحقق فوري ===== */
  const DR = { loaded: false, org: "", nt: "", at: "", restored: false, tried: false, touched: new Set(), t: 0, last: "" };
  document.addEventListener("pc:who", () => { clearTimeout(DR.t); Object.assign(DR, { cp:false, loaded:false, org:"", nt:"", at:"", restored:false, tried:false, last:"" }); DR.touched.clear(); });
  document.addEventListener("pc:sent", () => { clearDraft(); kind = "جديد"; ref = ""; acts = [{}]; DR.last = ""; });
  const lsGet = k => { try { return JSON.parse(LS.g(k) || "null"); } catch (_) { return null; } };
  const lsSet = (k, v) => { try { LS.s(k, v ? JSON.stringify(v) : ""); } catch (_) { /* التخزين ممتلئ أو ممنوع: تبقى المسودة في الذاكرة */ } };
  const pristine = () => acts.length === 1 && !Object.keys(acts[0] || {}).length;
  function save() { if (!I || kind === "استبدال" || !document.querySelector('form[data-form="req"]')) return;
    const o = $("org"), n = $("nt"); if (o) DR.org = o.value; if (n) DR.nt = n.value;
    const p = PH_.pack({ kind, ref, org: DR.org, nt: DR.nt, acts }); lsSet(PH_.key(I), p); }
  const saveSoon = () => { clearTimeout(DR.t); DR.t = setTimeout(save, 350); };
  function restore() { if (DR.loaded || !I) return; DR.loaded = true; if (!pristine()) return;
    const d = lsGet(PH_.key(I)); if (!d || d.v !== 1 || !Array.isArray(d.acts)) return;
    if (["جديد", "تجديد", UNREG].includes(d.kind)) kind = d.kind; ref = d.ref || ""; acts = d.acts.map(a => ({ ...a })); if (!acts.length) acts = [{}];
    DR.org = d.org || ""; DR.nt = d.nt || ""; DR.at = d.at || ""; DR.restored = true; }
  function clearDraft() { lsSet(PH_.key(I), null); DR.org = DR.nt = ""; DR.restored = false; DR.tried = false; DR.touched.clear(); }
  const when = s => { try { return new Date(s).toLocaleString(LOC(), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kuwait" }); } catch (_) { return ""; } };
  function prefillBox() { const R = PH_.recent(I, TYPES, TIMES); if (!R.length) return "";
    return '<details class="card pad ph-copy"' + (pristine() && !DR.restored ? " open" : "") + '><summary>' + _t("نسخ من نشاط سابق") + '</summary><p class="note">' + _t("اختر نشاطًا سابقًا لتعبئة بياناته، ثم عدّل ما يلزم.") + '</p><div class="ph-cp">' +
      R.map((a, i) => '<button type="button" data-phcp="' + i + '"' + (i > 2 && !DR.cp ? ' hidden' : '') + '><b><bdi>' + e(a.mosRaw) + '</bdi></b><small>' + [_t(a.type), a.title ? "«" + a.title + "»" : "", a.days.length ? daysTxt(a) : "", a.time ? _t(a.time) : "", a.lect].filter(Boolean).map(e).join(" · ") + '</small></button>').join("") + '</div>' + (R.length > 3 && !DR.cp ? '<button type="button" class="link" data-phcpm>' + _t("عرض الكل") + ' (' + R.length + ')</button>' : '') + '</details>'; }
  const _vNew = vNew;
  vNew = function () {
    if (kind !== "استبدال") restore();
    let h = _vNew(); if (kind === "استبدال" || h.indexOf('data-form="req"') < 0) return h;
    const L = PH_.lects(I); h = h.split('data-k="lect"').join('data-k="lect" list="ph-lect"');
    const bar = DR.restored ? '<div class="card ph-draft" role="status"><div class="tx"><b>' + _t("استُعيدت مسودتك المحفوظة") + '</b><span class="sub">' + e(when(DR.at)) + '</span></div><button type="button" class="btn ghost sm" data-phclr>' + _t("بدء طلب جديد") + '</button></div>'
      : '<p class="note ph-auto">' + _t("تُحفظ مسودتك تلقائيًا على هذا الجهاز.") + '</p>';
    h = h.replace('<form data-form="req" style="display:grid;gap:12px">', '<form data-form="req" style="display:grid;gap:12px" novalidate>' + bar);
    const k = h.indexOf('<div class="card pad"><div class="ah">'); if (k >= 0) h = h.slice(0, k) + prefillBox() + h.slice(k);
    h += '<datalist id="ph-lect">' + L.map(x => '<option value="' + e(x) + '">').join("") + '</datalist>';
    setTimeout(after, 0); return h;
  };
  function after() { const o = $("org"), n = $("nt"); if (o && !o.value && DR.org) o.value = DR.org; if (n && !n.value && DR.nt) n.value = DR.nt; marks(); }
  /* علامات الحقول الناقصة: تظهر بعد مغادرة الحقل أو بعد محاولة الإرسال، وتختفي فور إكماله */
  function marks() { const f = document.querySelector('form[data-form="req"]'); if (!f) return; const hasPdf = FILES.some(x => x.path && x.t === "application/pdf");
    f.querySelectorAll(".ph-e").forEach(x => x.remove()); f.querySelectorAll(".f.inv").forEach(x => x.classList.remove("inv")); f.querySelectorAll("[aria-invalid]").forEach(x => x.removeAttribute("aria-invalid"));
    acts.forEach((a, i) => PH_.check(a, hasPdf, kind === UNREG, kq(a)).forEach(([k, m]) => { if (!DR.tried && !DR.touched.has(i + ":" + k)) return;
      const el = k === "days" ? f.querySelector('[data-i="' + i + '"][data-day]') : f.querySelector('[data-i="' + i + '"][data-k="' + k + '"]'); const box = el && el.closest(".f"); if (!box) return;
      box.classList.add("inv"); if (k !== "days") el.setAttribute("aria-invalid", "true"); const s = document.createElement("small"); s.className = "ph-e"; s.setAttribute("role", "alert"); s.textContent = _t(m); box.appendChild(s); })); }
  document.addEventListener("focusout", ev => { const t = ev.target; if (!t.closest || !t.closest('form[data-form="req"]') || t.dataset.i === undefined || !t.dataset.k) return; DR.touched.add(t.dataset.i + ":" + t.dataset.k); marks(); });
  document.addEventListener("input", ev => { if (!ev.target.closest || !ev.target.closest('form[data-form="req"]')) return; saveSoon(); if (ev.target.closest(".f.inv")) marks(); });
  document.addEventListener("change", ev => { if (!ev.target.closest || !ev.target.closest('form[data-form="req"]')) return; saveSoon(); if (ev.target.dataset.k) { DR.touched.add(ev.target.dataset.i + ":" + ev.target.dataset.k); setTimeout(marks, 0); } });
  document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("button"); if (!b) return; const D = b.dataset;
    if (D.day !== undefined && b.closest('form[data-form="req"]')) { DR.touched.add(D.i + ":days"); saveSoon(); setTimeout(marks, 0); return; }
    if (D.kind !== undefined) { DR.tried = false; DR.touched.clear(); }   /* نوع آخر: نموذج جديد بلا أخطاء سابقة */
    if (D.kind !== undefined || b.id === "add" || D.rm !== undefined) { setTimeout(save, 0); return; }
    if (D.phclr !== undefined) { clearDraft(); kind = "جديد"; ref = ""; acts = [{}]; FILES = []; DR.loaded = true; draw(); return; }
    if (D.phcpm !== undefined) { DR.cp = true; const c = b.closest(".ph-copy"); c.querySelectorAll("[data-phcp]").forEach(x => { x.hidden = false; }); b.remove(); return; }
    if (D.phcp !== undefined) { const a = PH_.recent(I, TYPES, TIMES)[+D.phcp]; if (!a) return; const c = { ...a, days: a.days.slice() };
      const i = acts.findIndex(x => !String(x.mosRaw || "").trim() && !String(x.title || "").trim()); if (i >= 0) acts[i] = { ...acts[i], summary: "", start: "", end: "", ...c }; else acts.push(c);
      const n = i >= 0 ? i : acts.length - 1; if (typeof areaFill === "function") areaFill(n); draw(); save(); const el = document.querySelector('[data-i="' + n + '"][data-k="mosRaw"]'); if (el) el.closest(".card").scrollIntoView({ block: "start", behavior: "smooth" }); } });
  /* قبل معالج الإرسال: تعليم كل الحقول الناقصة، وتذكّر النموذج لمسح المسودة بعد نجاحه */
  document.addEventListener("submit", ev => { const F = ev.target && ev.target.dataset && ev.target.dataset.form; DR.last = F || ""; if (F === "req") { save(); DR.tried = true; marks(); } }, true);
  const _done = done;
  done = function (...a) { if (DR.last === "req" && I) { clearDraft(); kind = "جديد"; ref = ""; acts = [{}]; } DR.last = ""; return _done.apply(this, a); };

  /* ===== 3) رحلة الطلب: المرحلة الحالية مفتوحة ===== */
  const _vJ = vJourney;
  vJourney = function (q, j) { return _vJ(q, j).replace(/class="jr-s ([^"]*\bcur\b[^"]*)"/, 'class="jr-s $1 open" aria-current="step"'); };
})();

/* ===== (14/12/2026) «أنشطتي»: درس قائم لا يظهر هنا؟ يضيفه المنسق بنفسه، ويعتمده القسم فيُفعَّل ===== */
if (typeof window !== "undefined" && typeof vActs === "function") (function () {
  const _vActsX = vActs;
  vActs = function () { const h = _vActsX(); if (typeof RO === "function" && RO()) return h;
    /* v344: في الأسفل بعد القائمة (القائمة أولًا) */
    /* v800: الطلبات للمنسق ونائبه، والخادم يرفضها من الخطيب بعد أن يملأ النموذج كله */
    if (SH()) return h + '<div class="card pad ph-unreg" style="margin-top:12px"><div class="tx"><b>' + _t("أحد دروسك لا يظهر هنا؟") + '</b><span class="sub">' + _t("أبلغ منسق جاليتك ليضيفه، أو راسل القسم.") + '</span></div><a class="btn s" href="' + SEC_WA + '" target="_blank" rel="noopener">' + _t("محادثة واتساب") + '</a></div>';
    return h + '<div class="card pad ph-unreg" style="margin-top:12px"><div class="tx"><b>' + _t("درس قائم لا يظهر في القائمة؟") + '</b><span class="sub">' + _t("أضفه ببياناته، ويعتمده القسم فيظهر هنا مفعّلًا.") + '</span></div>' +
      '<button type="button" class="btn s" data-tab="new" data-svk="نشاط غير مسجل">+ ' + _t("إضافة درس قائم") + '</button></div>'; };
})();
