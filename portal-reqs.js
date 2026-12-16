/* JL-LINK (طلب يوسف 2026-12-01 «خل الربط مركزي وذكي»): «طلباتي» في البوابة بكل أنواع طلبات صاحب الحساب وحالاتها.
   إلى الطلبات العامة (I.requests، تُفتح رحلتها كما كانت): رد التجديد، وتحديث بياناتي، وتقارير الخطب، والتقرير الشهري.
   الخادم: portal_me_requests (docs/migrations/2026-12-01_central_link.sql) بحالة موحّدة st: w ok no note mu.
   الحالة حيّة: تُحدَّث كل 60 ثانية والرئيسية ظاهرة وعند الرجوع للصفحة، وتُستبدل القائمة وحدها دون إعادة رسم الصفحة.
   المنطق الصرف في PR_ (يُختبر في tools/tests/portal-reqs.test.js). */
const PR_ = {
  FIELD: { name: "الاسم", phone: "رقم الهاتف", civil: "الرقم المدني", iban: "الآيبان" },
  /* [النص، المعامل، صنف الشارة] للعنوان والحالة؛ النصوص مفاتيح ترجمة */
  title(x) {
    if (x.k === "profile") return ["تحديث بياناتي", null, (x.fields || []).map(f => PR_.FIELD[f] || f)];
    if (x.k === "renew") return [x.answer === "لا" ? "عدم تجديد الموافقة {0}" : "تجديد الموافقة {0}", x.id];
    if (x.k === "sreport") return [x.kind || "خطبة جمعة", null, [x.title].filter(Boolean)];
    if (x.k === "creport") return ["التقرير الشهري {0}", x.period || ""];
    return [x.k, null];
  },
  /* v391: رد «نعم» على موافقة جُدِّدت دروسها بتصريح أحدث: لا تبقى «قيد المراجعة» */
  find(no) { return (typeof I !== "undefined" && I && I.approvals || []).find(y => String(y.no) === String(no)); },
  covered(no) { const a = PR_.find(no); return !!a && a.due === false; },
  /* v401: «جُدِّدت» فقط إن وُجد تصريح يمتد بعد نهاية الموافقة. كانت تظهر أيضًا لموافقة سارية لم يحن تجديدها (بعد قاعدة الأسبوعين) فيظنها المنسق جُدِّدت */
  renewed(a) { return !!a && a.due === false && ((a.acts || []).some(x => x.by) || !!(a.rend && a.end && String(a.rend) > String(a.end))); },
  pill(x) {
    if (x.k === "renew" && x.answer === "نعم" && PR_.covered(x.id)) return PR_.renewed(PR_.find(x.id)) ? ["جُدِّدت", null, ""] : ["سارية، طلبك مسجّل", null, ""];
    if (x.k === "renew" && x.answer === "نعم" && x.staff && !x.no) return ["جاري عمل اللازم", null, "w"];
    if (x.st === "w") return [x.k === "creport" ? "بانتظار اطّلاع القسم" : "قيد المراجعة", null, "w"];
    if (x.st === "no") return ["مرفوض", null, "no"];
    if (x.st === "note") return ["ملاحظة من القسم", null, "w"];
    if (x.st === "mu") return ["ملغى", null, "mu"];
    if (x.k === "renew" && x.no) return ["أُحيل إلى الطلب {0}", x.no, ""];
    if (x.k === "creport") return ["اطّلع عليه القسم", null, ""];
    return ["معتمد", null, ""];
  },
  /* الطلبات العامة والبقية في قائمة واحدة، الأحدث أولًا */
  merge(R, items, n) {
    return [...(R || []).map(q => ({ k: "request", at: String(q.at || q.date || ""), q })), ...(items || []).map(x => ({ ...x, at: String(x.at || "") }))]
      .sort((a, b) => b.at.localeCompare(a.at)).slice(0, n || 8);
  },
  pending(items) { return (items || []).filter(x => x.st === "w").length; },
};
if (typeof module !== "undefined") module.exports = PR_;

if (typeof window !== "undefined" && typeof vHome === "function") {
  const M = { items: null, s: null, at: 0, busy: false };
  const tx = ([k, a]) => a == null ? _t(k) : _t(k, e(String(a)));
  function row(x) {
    if (x.k === "request") return reqRow(x.q);
    const t = PR_.title(x), p = PR_.pill(x), extra = (t[2] || []).map(v => e(_t(v))).join(" · ");
    const inner = '<div class="row"><div class="tx"><b>' + tx(t) + (extra ? ' · <bdi>' + extra + '</bdi>' : "") + '</b><span class="sub">' + fd(String(x.at).slice(0, 10)) + '</span>' +
      (x.reason ? '<div class="rep"><b>' + _t("ردّ القسم") + '</b>' + e(x.reason) + '</div>' : "") + '</div><span class="pill ' + p[2] + '">' + tx(p) + '</span></div>';
    if (x.k === "renew") return '<button type="button" class="rowb" data-rt="renew/' + e(String(x.id)) + '">' + inner + '</button>';
    return x.k === "profile" ? '<button type="button" class="rowb" data-tab="me">' + inner + '</button>' : inner; }
  function fill() { const L = PR_.merge(I.requests, M.items || []);
    const c = $("mr-card"); if (c && L.length) c.innerHTML = L.map(row).join("");
    const s = $("mr-sh"); if (s) { const X = (M.items || []).slice(0, 8);
      s.innerHTML = X.length ? '<div class="sec"><h2>' + _t("طلباتي") + '</h2></div><div class="card list">' + X.map(row).join("") + '</div>' : ""; } }
  async function load(force) { if (M.s !== S_) { M.s = S_; M.items = null; } if (M.busy || (!force && M.items && Date.now() - M.at < 55e3)) return fill();
    M.busy = true;
    try { const j = await rpc("portal_me_requests", { p_s: S_ }); if (!j || j.ok === false) throw new Error((j && j.msg) || "portal_me_requests: unexpected response");
      M.items = j.items || []; M.at = Date.now(); staleOk("reqs"); }
    catch (x) { staleSet("reqs", x, () => { M.at = 0; }); }
    finally { M.busy = false; } fill(); }
  const MARK = '<div class="sec"><h2>طلباتي</h2><span class="note">اضغط الطلب لمتابعة رحلته</span></div><div class="card list">';
  const _vHome = vHome;
  vHome = function () { const h = _vHome(); if (SH()) return h; setTimeout(load, 0); return h.replace(MARK, MARK.replace('<div class="card list">', '<div class="card list" id="mr-card">')); };
  const _vHomeSh = vHomeSh;
  vHomeSh = function () { setTimeout(load, 0); const h = _vHomeSh(), k = '<div class="sec"><h2>تواصل معنا</h2>'; return h.includes(k) ? h.replace(k, '<div id="mr-sh"></div>' + k) : h + '<div id="mr-sh"></div>'; };
  setInterval(() => { if (S_ && !document.hidden && tab === "home") load(true); }, 60e3);
  document.addEventListener("visibilitychange", () => { if (S_ && !document.hidden && tab === "home") load(true); });
}
