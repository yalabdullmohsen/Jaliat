/* JL-LINK (طلب يوسف 2026-12-01 «خل الربط مركزي وذكي»): «طلباتي» في البوابة بكل أنواع طلبات صاحب الحساب وحالاتها.
   إلى الطلبات العامة (I.requests، تُفتح رحلتها كما كانت): رد التجديد، وتحديث بياناتي، والتقرير الشهري.
   الخادم: portal_me_requests (docs/migrations/2026-12-01_central_link.sql) بحالة موحّدة st: w ok no note mu.
   الحالة حيّة: تُحدَّث كل 60 ثانية والرئيسية ظاهرة وعند الرجوع للصفحة، وتُستبدل القائمة وحدها دون إعادة رسم الصفحة.
   المنطق الصرف في PR_ (يُختبر في tools/tests/portal-reqs.test.js). */
const PR_ = {
  FIELD: { name: "الاسم", phone: "رقم الهاتف", civil: "الرقم المدني", iban: "الآيبان" },
  /* [النص، المعامل، صنف الشارة] للعنوان والحالة؛ النصوص مفاتيح ترجمة */
  title(x) {
    if (x.k === "profile") return ["تحديث بياناتي", null, (x.fields || []).map(f => PR_.FIELD[f] || f)];
    if (x.k === "renew") return [x.answer === "لا" ? "عدم تجديد الموافقة {0}" : "تجديد الموافقة {0}", x.id];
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
  hasReply(x) { return String((x.k === "request" ? x.q?.reply : x.reason) ?? "").trim().length > 0; },
  list(R, items, { replies = false, all = false } = {}) {
    const full = PR_.merge(R, items, Infinity), withReply = full.filter(PR_.hasReply);
    return { total: full.length, replies: withReply.length, rows: replies ? withReply : all ? full : full.slice(0, 8) };
  },
  pending(items) { return (items || []).filter(x => x.st === "w").length; },
};
if (typeof module !== "undefined") module.exports = PR_;

if (typeof window !== "undefined" && typeof vHome === "function") (function () {
  let M = null;
  function current() {
    if (!S_) { M = null; return null; }
    if (M?.s !== S_) M = { items: null, s: S_, at: 0, busy: false, all: false, replies: false, refreshing: false, refreshAt: null };
    return M;
  }
  const active = state => M === state && S_ === state.s;
  const tx = ([k, a]) => a == null ? _t(k) : _t(k, e(String(a)));
  function row(x) {
    if (x.k === "request") return reqRow(x.q);
    const t = PR_.title(x), p = PR_.pill(x), extra = (t[2] || []).map(v => e(_t(v))).join(" · ");
    const inner = '<div class="row"><div class="tx"><b>' + tx(t) + (extra ? ' · <bdi>' + extra + '</bdi>' : "") + '</b><span class="sub">' + (x.rno ? _t("رقم الطلب {0}", rqn(x.rno)) + ' · ' : "") + fd(String(x.at).slice(0, 10)) + '</span>' +
      (x.reason ? '<div class="rep"><b>' + _t("ردّ القسم") + '</b>' + e(x.reason) + '</div>' : "") + '</div><span class="pill ' + p[2] + '">' + tx(p) + '</span></div>';
    if (x.k === "renew") return '<button type="button" class="rowb" data-rt="renew/' + e(String(x.id)) + '">' + inner + '</button>';
    return x.k === "profile" ? '<button type="button" class="rowb" data-tab="me">' + inner + '</button>' : inner; }
  function fill(state) {
    if (!state || !active(state) || !I) return;
    const L = PR_.list(I.requests, state.items || [], state);
    const c = $("mr-card"), filters = $("mr-tools");
    if (c) {
      c.innerHTML = L.rows.map(row).join("") || (state.replies
        ? '<div class="empty">' + _t("لا نتائج.") + '</div>'
        : '<div class="empty">' + _t("لم تقدّم طلبات بعد.") + '<br><button type="button" class="link" data-tab="new">' + _t("تقديم طلب جديد") + '</button></div>');
      if (filters) {
        const all = filters.querySelector('[data-mr-filter="all"]'), replies = filters.querySelector('[data-mr-filter="replies"]');
        filters.hidden = L.total <= 8 && !L.replies && !state.replies;
        all.hidden = L.total <= 8 || state.replies;
        all.setAttribute("aria-pressed", String(state.all));
        replies.hidden = !L.replies && !state.replies;
        replies.setAttribute("aria-pressed", String(state.replies));
        replies.textContent = _t("ردّ القسم") + " (" + L.replies + ")";
      }
    }
    const s = $("mr-sh"); if (s) { const X = (state.items || []).slice(0, 8);
      s.innerHTML = X.length ? '<div class="sec"><h2>' + _t("طلباتي") + '</h2></div><div class="card list">' + X.map(row).join("") + '</div>' : ""; }
  }
  async function load(force) {
    const state = current();
    if (!state || (!$("mr-card") && !$("mr-sh"))) return;
    if (state.busy || (!force && state.items && Date.now() - state.at < 55e3)) return fill(state);
    fill(state);
    state.busy = true;
    try {
      const j = await rpc("portal_me_requests", { p_s: state.s });
      if (!active(state)) return;
      if (!j || j.ok === false || !Array.isArray(j.items)) throw new Error((j && j.msg) || "portal_me_requests: unexpected response");
      state.items = j.items;
      state.at = Date.now();
      staleOk("reqs");
    } catch (x) {
      if (active(state)) staleSet("reqs", x, () => { if (active(state)) state.at = 0; });
    } finally { state.busy = false; }
    fill(state);
  }
  document.addEventListener("click", ev => {
    const button = ev.target.closest?.("[data-mr-filter]");
    if (!button) return;
    const state = current();
    if (!state) return;
    const key = button.dataset.mrFilter;
    if (key === "all" || key === "replies") state[key] = !state[key];
    fill(state);
  });
  const _vHome = vHome;
  vHome = function () { const h = _vHome(); if (!SH()) setTimeout(load, 0); return h; };
  const _vHomeSh = vHomeSh;
  vHomeSh = function () { setTimeout(load, 0); const h = _vHomeSh(), k = '<div class="sec"><h2>تواصل معنا</h2>'; return h.includes(k) ? h.replace(k, '<div id="mr-sh"></div>' + k) : h + '<div id="mr-sh"></div>'; };
  setInterval(() => { if (S_ && !document.hidden && tab === "home") load(true); }, 60e3);
  async function refreshOnReturn() {
    const state = current(), c = $("mr-card");
    if (!state || document.hidden || tab !== "home") return;
    if (!c) return load(true); // بطاقة الشيخ لا تعرض طلبات المنسق العامة.
    if (state.refreshing || (state.refreshAt !== null && Date.now() - state.refreshAt < 30e3)) return;
    state.refreshing = true;
    state.refreshAt = Date.now();
    try { await reload(); }
    finally { state.refreshing = false; }
    if (!active(state) || $("mr-card") !== c || document.hidden) return;
    fill(state);
    return load(true);
  }
  document.addEventListener("visibilitychange", refreshOnReturn);
})();
