/* JL-NOTICES (v788، أمر يوسف 28/12/2026): قائمة الإشعارات في البوابة للمنسق ونائبه، وللخطيب فيما يخص الخطب.
   - الجرس أعلى الصفحة وعليه عدد غير المقروء. القائمة صفحة (#notices)، والإشعار نافذة بنصه كاملًا وزر يفتح موضوعه (#n/<id>).
   - إشعار الجوال رابطه #n/<id>: يفتح الإشعار نفسه ويُعلَّم مقروءًا، حتى بعد تسجيل الدخول.
   - من يرى ماذا يقرره الخادم (portal_notice_for). المقروء لكل حساب، فلا يعود على جهاز آخر.
   - الخروج من الحساب يحتاج تأكيدًا. */
/* دالة لا كتلة {…}: سفاري القديم لا يجد ثوابت الكتلة من الدوال المعرّفة فيها، فانهار الدخول كله (واقعة 31/12/2026) */
(function () {
  const NT = { L: null, un: 0, err: false, at: 0, want: "" };
  document.addEventListener("pc:who", () => { NT.L = null; NT.un = 0; NT.err = false; NT.at = 0; NT.want = ""; });
  const ntOn = () => !!(S_ && I && !RO());
  const ntBell = '<svg viewBox="0 0 24 24" aria-hidden="true" class="pn-ic"><path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 004 0"/></svg>';
  const ntWhen = at => { const d = new Date(at), t = d.toLocaleTimeString("en-GB", { timeZone: "Asia/Kuwait", hour: "2-digit", minute: "2-digit", hour12: true }).replace(/am/i, _t("ص")).replace(/pm/i, _t("م")); return fd(d.toLocaleDateString("en-CA", { timeZone: "Asia/Kuwait" })) + ' · <bdi>' + e(t) + '</bdi>'; };
  /* عطل في الجرس لا يوقف الدخول ولا التنقل */
  function ntBadge() { try { ntBell1(); } catch (x) { console.warn("[notices]", x); } }
  function ntBell1() { let b = $("nt-b"); const lg = $("lgb"); if (!b && lg) { b = document.createElement("button"); b.type = "button"; b.id = "nt-b"; b.className = "pn-s nt-b"; b.dataset.ntopen = ""; lg.parentNode.insertBefore(b, lg); }
    if (!b) return; b.hidden = !ntOn(); b.innerHTML = ntBell + (NT.un ? '<i class="nt-n">' + (NT.un > 99 ? "99+" : NT.un) + '</i>' : ''); b.setAttribute("aria-label", _t("الإشعارات") + (NT.un ? " (" + NT.un + ")" : "")); b.classList.toggle("on", tab === "notices"); }
  /* p_read وp_all يُعلّمان المقروء ويعيدان القائمة في نداء واحد */
  async function ntLoad(o) { if (!ntOn()) return; const s = S_; NT.at = Date.now();
    try { const j = await rpc("portal_me_notices", { p_s: s, p_read: (o && o.read) || [], p_all: !!(o && o.all) }); if (s !== S_) return; if (!j || !j.ok) throw new Error("no"); NT.L = j.list || []; NT.un = +j.unread || 0; NT.err = false; }
    catch (_) { if (s !== S_) return; NT.err = true; }
    ntBadge(); if (tab === "notices") ntPaint(); }
  const ntRow = n => '<button type="button" class="nt-r' + (n.read ? '' : ' un') + '" data-nt="' + e(n.id) + '"><span class="nt-i">' + ntBell + '</span><span class="tx"><b>' + e(_t(n.title)) + '</b><span class="nt-x"><bdi>' + e(n.body) + '</bdi></span><span class="sub">' + ntWhen(n.at) + '</span></span>' + (n.read ? '' : '<i class="nt-d" aria-label="' + e(_t("جديد")) + '"></i>') + '</button>';
  function ntBody() { const L = NT.L; if (!L) return NT.err ? '<div class="card empty">' + _t("تعذّر تحميل الإشعارات. حاول مرة أخرى.") + '<button type="button" class="btn ghost sm" data-ntre>' + _t("إعادة المحاولة") + '</button></div>' : '<div class="spin">' + _t("جارٍ التحميل…") + '</div>';
    return (NT.un ? '<div class="nt-all"><button type="button" class="link" data-ntall>' + _t("تعليم الكل مقروءًا") + '</button></div>' : '') + (L.length ? '<div class="card nt-l">' + L.map(ntRow).join("") + '</div>' : '<div class="card empty">' + _t("لا إشعارات بعد.") + '</div>'); }
  function ntPaint() { const b = $("nt-body"); if (b) b.innerHTML = ntBody(); }
  const _me = vMe; vMe = function () { return tab !== "notices" ? _me() : '<div class="hello"><h1>' + _t("الإشعارات") + '</h1></div>' + pushCard() + '<div id="nt-body" aria-live="polite">' + ntBody() + '</div>'; };
  const _nav = nav; nav = function () { const r = _nav.apply(this, arguments); ntBadge(); if (ntOn() && !NT.at) void ntLoad(); return r; };
  const _login = login; login = function () { NT.L = null; NT.un = 0; NT.at = 0; const r = _login.apply(this, arguments); ntBadge(); return r; };
  /* موضوع الإشعار: طلب أو تصريح أو تجديد أو تعميم */
  const ntGo = l => { const k = String(l || "").split("/")[0], id = String(l || "").split("/").slice(1).join("/"); return k === "request" && id ? ["عرض الطلب", "request/" + id] : k === "permit" && id ? ["عرض التصريح", "permit/" + id] : k === "permits" ? ["عرض التصاريح", "permits"] : k === "renew" && id ? ["عرض الموافقة وتجديدها", "renew/" + id] : l === "msg/circ" ? ["قراءة التعميم", "msg/circ"] : null; };
  async function ntOpen(id) { if (!NT.L) await ntLoad(); let n = (NT.L || []).find(x => x.id === id); if (!n && !NT.err) { await ntLoad(); n = (NT.L || []).find(x => x.id === id); }
    if (!n) return sheet(_t("الإشعار"), '<p class="nt-f">' + _t(NT.err ? "تعذّر تحميل الإشعارات. حاول مرة أخرى." : "هذا الإشعار لم يعد متاحًا.") + '</p>');
    const g = SH() ? null : ntGo(n.link); sheet(e(_t(n.title)), '<p class="nt-f"><bdi>' + e(n.body).replace(/\n/g, "<br>") + '</bdi></p><p class="sub">' + ntWhen(n.at) + '</p>' + (g ? '<button type="button" class="btn p" data-ntgo="' + e(g[1]) + '">' + _t(g[0]) + '</button>' : ''));
    if (!n.read) { n.read = true; NT.un = Math.max(0, NT.un - 1); ntBadge(); ntPaint(); void ntLoad({ read: [id] }); } }
  window.ntOpen = ntOpen;
  const ntHash = h => { if (location.hash !== h) location.hash = h; else dispatchEvent(new HashChangeEvent("hashchange")); };
  document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-ntopen],[data-nt],[data-ntall],[data-ntre],[data-ntgo],[data-outno],[data-outok]"); if (!t) return; ev.preventDefault(); ev.stopPropagation(); const D = t.dataset;
    if (D.ntopen !== undefined) return ntHash("#notices"); if (D.nt) return ntHash("#n/" + D.nt); if (D.ntall !== undefined) { t.disabled = true; return void ntLoad({ all: true }); } if (D.ntre !== undefined) { NT.err = false; ntPaint(); return void ntLoad(); }
    if (D.ntgo) { closeSheet(); const [k, ...r] = D.ntgo.split("/"); return k === "request" ? void openJourney(r[0]) : setTimeout(() => ntHash("#" + D.ntgo), 60); }
    if (D.outno !== undefined) return closeSheet(); if (D.outok !== undefined) { closeSheet(); return logout(); } }, true);
  /* الخروج بعد تأكيد: مع تنبيه لما لم يُرسل بعد من مسودة أو تسجيل */
  document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-out]"); if (!t || RO() || (REC && (REC.on || REC.url))) return; ev.preventDefault(); ev.stopPropagation();
    sheet(_t("تسجيل الخروج؟"), '<p class="nt-f">' + _t("ستحتاج الرقم المدني والرمز السري للدخول من جديد، ولن تفتح الإشعارات موضوعها حتى تدخل.") + '</p>' + ((acts || []).some(a => String(a.mosRaw || a.title || "").trim()) || FILES.length ? '<p class="err">' + _t("لديك طلب لم ترسله بعد، وسيُمسح عند الخروج.") + '</p>' : '') + (QL.length ? '<p class="err">' + _t("لديك تسجيل لم يُرسل بعد. يبقى على هذا الجوال، ويُرسل بعد دخولك من جديد.") + '</p>' : '') + '<div class="nt-o"><button type="button" class="btn ghost" data-outok>' + _t("تسجيل الخروج") + '</button><button type="button" class="btn p" data-outno>' + _t("البقاء في البوابة") + '</button></div>'); $("sh").querySelector("[data-outno]").focus(); }, true);
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", ev => { if ((ev.data || {}).type === "fresh") void ntLoad(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - NT.at > 60000) void ntLoad(); });
})();
