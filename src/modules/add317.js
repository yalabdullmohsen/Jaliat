/* v317 (primary-smart): سطر «مسار المعاملة» — مكوّن مشترك واحد يعرض للموظف أين وصلت المعاملة، في أي جهة/إدارة،
   منذ متى هي هناك، ونتيجتها (من محرك add316 للكتب الصادرة). قاعدة عامة تُحقن في نافذة الكتاب (wqForm) ومركز المعاملات
   (add221)، فتسري تلقائيًا أينما فُتح الكتاب. تحليل للاطلاع فقط: لا يكتب ولا يعتمد ولا يرفض ولا يغيّر أي حجز أو تصريح.
   الألوان من tokens.css وحدها (الهوية العاجية الملكية تُحسَّن لا تُغيَّر). */
/* WQPATH-PURE-START */
function wqPathClean(s){ return String(s == null ? "" : s).replace(/\s*المحترم(?:ة|ين)?(?=\s|$)/g, "").replace(/\s+/g, " ").trim(); }
/* استخراج اسم الجهة/الإدارة من نص (أول عبارة إدارية) */
function wqPathAdmin(s){ const m = String(s || "").match(/(?:إدارة|ادارة|مراقبة|قسم|مكتب|وكالة|أمانة|محافظة|لجنة|هيئة|مجمع)\s+[^،,.|\n]{2,40}/); return m ? wqPathClean(m[0]) : ""; }
/* تاريخ آخر حركة → عدد الأيام منذها. يقبل yyyy/mm/dd (آخر إجراء) وdd/mm/yyyy (تاريخ الكتاب) */
function wqPathDate(v){ const s = String(v || "");
  let m = s.match(/(\d{4})\/(\d{2})\/(\d{2})/); if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/(\d{2})\/(\d{2})\/(\d{4})/); if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  m = s.match(/(\d{4})-(\d{2})-(\d{2})/); if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  return null; }
function wqPathSinceDays(w, today){
  const d = wqPathDate(w.last_action) || wqPathDate(w.created) || wqPathDate(w.doc_date); if (!d) return null;
  const t = wqPathDate(today) || new Date(); const n = Math.floor((t - d) / 86400000); return n < 0 ? 0 : n; }
/* الأجزاء البنيوية للمسار (نقية، قابلة للاختبار). النتيجة (outcome) تُضاف في طبقة الواجهة من محرك add316. */
function wqPathParts(w, opt){ opt = opt || {}; const clean = opt.clean || wqPathClean;
  const holderRaw = (w.sender && !/^\d{4}\s*\//.test(String(w.sender))) ? w.sender : (w.to_whom || w.signer || "");
  const holder = clean(String(holderRaw).replace(/\/|#\d+/g, " "));
  const admin = wqPathAdmin(holderRaw) || wqPathAdmin(w.to_whom);
  const state = clean(w.action_state) || clean(w.status);
  return { holder, admin, state, sinceDays: wqPathSinceDays(w, opt.today || "") }; }
/* WQPATH-PURE-END */
if (typeof module !== "undefined") module.exports = { wqPathClean, wqPathAdmin, wqPathDate, wqPathSinceDays, wqPathParts };

if (typeof window !== "undefined") {
  const sinceTxt = n => n == null ? "" : n <= 0 ? "اليوم" : (typeof rxArDays === "function" ? rxArDays(n) : String(n));
  const pnorm = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  /* النتيجة: من محرك add316 للصادر؛ والوارد هو نفسه القرار؛ والداخلي «داخلي» */
  window.wqPathOutcome = function(w){ const dir = typeof wqDir === "function" ? wqDir(w) : w.dir;
    try {
      if (dir === "out" && typeof rxOf === "function") { const R = rxOf(w);
        const lbl = R.status === "no_reply" ? (typeof wriOf === "function" ? wriOf(w).label : "لم يصل الرد") : R.label;
        return { text: lbl, tone: R.status === "no_reply" ? (R.overdue ? "warn" : "") : (R.tone || "") }; }
    } catch (e) { /* عرض للاطلاع فقط: أي تعذّر في المحرك يسقط إلى نتيجة مبسطة ولا يعطّل النافذة */ }
    if (dir === "internal") return { text: "داخلي", tone: "" };
    const A = wqAns(w); if (A?.cut.length) return { text: ansTitle(A), tone: A.ok.length ? "ok" : "bad" };
    if (w.approval === true) return { text: "موافقة واردة", tone: "ok" };
    return { text: w.kind || wqPathClean(w.status) || "وارد", tone: "" }; };
  window.wqPathInfo = w => wqPathParts(w, { today: typeof TODAY === "string" ? TODAY : "", clean: typeof wqClean === "function" ? wqClean : wqPathClean });
  /* السطر المشترك: أين وصلت · الإدارة · منذ متى · الحالة · النتيجة. كل إدراج عبر esc() أو تفرّع نصّي ثابت. */
  window.wqPathLine = function(w){ if (!w) return ""; const P = wqPathInfo(w), oc = wqPathOutcome(w), dir = typeof wqDir === "function" ? wqDir(w) : w.dir;
    const whereLbl = dir === "out" ? "لدى الجهة" : "الحائز";
    const hn = pnorm(P.holder), an = pnorm(P.admin);
    const where = P.holder ? (P.admin && an !== hn && !hn.includes(an) && !an.includes(hn) ? P.holder + " — " + P.admin : P.holder) : P.admin;
    const since = P.sinceDays == null ? "" : sinceTxt(P.sinceDays);
    const warn = P.sinceDays != null && dir === "out" && P.sinceDays >= (typeof wqxOd === "function" ? wqxOd() : 14);
    if (!where && !P.state && !since && !oc.text) return "";
    return `<section class="wqpath wqpath-l" aria-label="مسار المعاملة"><span class="wqp-h">مسار المعاملة</span><div class="wqp-row">${
      where ? `<div class="wqp-seg"><span class="wqp-k">${esc(whereLbl)}</span><span class="wqp-v">${esc(where)}</span></div>` : ""}${
      P.state ? `<div class="wqp-seg"><span class="wqp-k">حالة الإجراء</span><span class="wqp-v">${esc(P.state)}</span></div>` : ""}${
      since ? `<div class="wqp-seg"><span class="wqp-k">منذ</span><span class="wqp-v ${warn ? "warn" : ""}">${esc(since)}</span></div>` : ""}${
      oc.text ? `<div class="wqp-seg"><span class="wqp-k">النتيجة</span><span class="chip ${esc(oc.tone)}">${esc(oc.text)}</span></div>` : ""}</div></section>`; };

  /* نافذة الكتاب: قاعدة عامة لكل الكتب (وارد/صادر/داخلي)، فوق لوحة «نتيجة الرد» */
  const _wqForm317 = wqForm;
  wqForm = function(id){ const r = _wqForm317.apply(this, arguments); try { const w = wqById(id), b = $(".drawer-b");
    if (w && b) { b.querySelector(".wqpath-l")?.remove(); const h = wqPathLine(w); if (h) b.insertAdjacentHTML("afterbegin", h); } } catch (e) { /* سطر المسار عرض ثانوي: لا يُفشل فتح نافذة الكتاب */ } return r; };

  /* مركز المعاملات (add221): السطر نفسه داخل تفاصيل معاملة الكتاب */
  if (typeof txDetailHTML === "function") { const _txDetail317 = txDetailHTML;
    txDetailHTML = function(){ const h = _txDetail317.apply(this, arguments); try {
      const r = (typeof txFind === "function" && typeof TX === "object") ? txFind(TX.sel) : null; const w = r && r.wid ? wqById(String(r.wid)) : null;
      const line = w ? wqPathLine(w) : ""; if (line && /<\/header>/.test(h)) return h.replace("</header>", "</header>" + line); } catch (e) { /* سطر المسار عرض ثانوي: لا يُفشل تفاصيل المعاملة */ } return h; }; }
}
