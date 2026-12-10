/* JL-SREPORT (طلب يوسف 2026-11-29): «تقرير الخطبة» الإلكتروني في بوابة الجاليات، تبويب «المراسلات» ثم «التقرير».
   خمس خطوات بشريط تقدم، ومسودة تلقائية على الجهاز (لا تضيع بانقطاع الشبكة)، ومفتاح فريد لكل مسودة يمنع التكرار في الخادم،
   والنسخ من خطبة سابقة، وبطاقة تذكير يومي الجمعة والسبت. التحقق نفسه في الخادم (portal_me_sreport).
   المنطق الصرف في SR (يُختبر في tools/tests/sermon-report.test.js)، والواجهة تحت if (typeof window...). */
const SR = {
  AXES: ["عقيدة", "عبادات", "أخلاق وأسرة", "مناسبة", "قضايا معاصرة"],
  GOVS: ["العاصمة", "حولي", "الفروانية", "الأحمدي", "الجهراء", "مبارك الكبير"],
  STEPS: ["البيانات", "الخطبة", "الحضور والأثر", "الجودة", "المرفقات"],
  FRI: "خطبة جمعة",
  TAGS: ["خطيب", "حضور", "درس", "أخرى"],
  /* حد المقطع = حد الملف الواحد في خطة Supabase المجانية (50 م.ب)؛ الصورة تُضغط في المتصفح قبل الرفع */
  VID_MAX: 50 * 1024 * 1024, MEDIA_MAX: 30, CHUNK: 6 * 1024 * 1024, RETRY: [0, 3000, 5000, 10000, 20000],
  mediaKind(f) { const t = String((f && f.type) || ""), n = String((f && f.name) || "").toLowerCase();
    if (/^image\//.test(t) || /\.(jpe?g|png|webp|heic)$/.test(n)) return "image";
    if (/^video\/(mp4|quicktime)$/.test(t) || /\.(mp4|mov)$/.test(n)) return "video"; return null; },
  fmtDur(s) { s = Math.max(0, Math.round(+s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); },
  /* ترتيب: d = -1 تقديم، 1 تأخير */
  move(L, i, d) { const j = i + d, A = [...(L || [])]; if (i < 0 || j < 0 || i >= A.length || j >= A.length) return A; [A[i], A[j]] = [A[j], A[i]]; return A; },
  /* ترويسة Upload-Metadata في TUS: مفتاح ثم القيمة base64 (UTF-8)، مفصولة بفواصل */
  tusMeta(o) { const b = v => (typeof btoa === "function" ? btoa(unescape(encodeURIComponent(String(v)))) : Buffer.from(String(v), "utf8").toString("base64"));
    return Object.entries(o).map(([k, v]) => k + " " + b(v)).join(","); },
  fp(f) { return [f.name, f.size, f.lastModified, f.type].join("|"); },
  /* وسيط للحفظ والإرسال: ما اكتمل رفعه فقط، بلا ملف ولا حالة رفع */
  mediaOut(L) { return (L || []).filter(m => m.path && (m.kind !== "video" || m.poster !== undefined)).map(m => { const o = { path: m.path, kind: m.kind };
    if (m.tag) o.tag = m.tag; if (m.kind === "video") { o.dur = Math.round(m.dur || 0); if (m.poster) o.poster = m.poster; } return o; }); },
  iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); },
  dateOf(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "")); if (!m) return null; const d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getMonth() === +m[2] - 1 ? d : null; },
  /* آخر جمعة حتى اليوم (اليوم نفسه إن كان جمعة) */
  lastFri(today) { const d = SR.dateOf(today); d.setDate(d.getDate() - (d.getDay() - 5 + 7) % 7); return SR.iso(d); },
  key() { const c = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : ""; return c || ("k" + Date.now().toString(36) + Math.random().toString(36).slice(2, 14)).padEnd(20, "0"); },
  /* الرقم المدني: 12 رقمًا، الأول للقرن 1-3، ثم تاريخ ميلاد صحيح YYMMDD (مطابق لـ sr_civil_ok في الخادم) */
  civilOk(c) { c = String(c || ""); if (!/^[1-3]\d{11}$/.test(c)) return false;
    const y = { 1: 1800, 2: 1900, 3: 2000 }[c[0]] + +c.slice(1, 3), m = +c.slice(3, 5), d = +c.slice(5, 7), x = new Date(y, m - 1, d);
    return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === d; },
  digits(s) { return String(s ?? "").replace(/[\u0660-\u0669]/g, c => c.charCodeAt(0) - 0x660).replace(/[\u06F0-\u06F9]/g, c => c.charCodeAt(0) - 0x6F0).replace(/\D/g, ""); },
  items(L) { return (L || []).map(x => String(x || "").trim()).filter(Boolean); },
  blank(today) { return { key: SR.key(), step: 0, kind: SR.FRI, khatib: "", civil: "", mosque: "", mnew: false, area: "", gov: "", day: SR.lastFri(today),
    title: "", axis: "", goal: "", first: [""], second: [""], evidence: "", attend: "", lang_pct: "", minutes: "", trans: "", trans_lang: "", converts: "",
    questions: "", r_time: "", r_prep: "", r_inter: "", issues: "", needs: "", rec: "", files: [], media: [] }; },
  /* نسخة من خطبة سابقة: البيانات والمحتوى، بلا تاريخ ولا عدد حضور ولا تقييم ولا مرفقات، والرقم المدني يكمله الخادم من التقرير الأصل */
  fromPrev(p, today) { const d = p.data || {}, R = SR.blank(today);
    Object.assign(R, { kind: p.kind || SR.FRI, khatib: p.khatib || "", mosque: p.mosque || "", area: p.area || "", gov: p.gov || "", title: p.title || "",
      axis: d.axis || "", goal: d.goal || "", first: (d.first || []).length ? [...d.first] : [""], second: (d.second || []).length ? [...d.second] : [""], evidence: d.evidence || "",
      lang_pct: d.lang_pct ?? "", minutes: d.minutes ?? "", trans: d.trans || "", trans_lang: d.trans_lang || "", copy_of: p.id, copy_khatib: p.khatib || "", copy_tail: p.civil_tail || "" });
    return R; },
  usesCopyCivil(R) { return !!R.copy_of && !R.civil && R.khatib.trim() === String(R.copy_khatib || "").trim(); },
  int(v, lo, hi) { v = SR.digits(v); if (v === "") return null; const n = +v; return n >= lo && n <= hi ? n : NaN; },
  /* الأخطاء لكل حقل في خطوة (أو كلها إن step == null): { حقل: رسالة } */
  check(R, step, today) { const E = {}, at = s => step == null || step === s, fri = R.kind === SR.FRI;
    if (at(0)) {
      if (![SR.FRI, "نشاط"].includes(R.kind)) E.kind = "اختر نوع التقرير";
      if (R.khatib.trim().split(/\s+/).filter(Boolean).length < 2) E.khatib = "اكتب اسم الخطيب الثنائي على الأقل";
      if (!SR.usesCopyCivil(R)) { const c = SR.digits(R.civil); if (c.length !== 12) E.civil = "الرقم المدني 12 رقمًا"; else if (!SR.civilOk(c)) E.civil = "الرقم المدني غير صحيح، راجعه"; }
      if (R.mosque.trim().length < 2) E.mosque = R.mnew ? "اكتب اسم المسجد" : "اختر المسجد";
      if (R.mnew && !R.gov) E.gov = "اختر المحافظة";
      const d = SR.dateOf(R.day), t = SR.dateOf(today);
      if (!d) E.day = "اختر التاريخ";
      else if (d > t) E.day = "التاريخ بعد اليوم";
      else if ((t - d) / 864e5 > 120) E.day = "التاريخ أقدم من 120 يومًا";
      else if (fri && d.getDay() !== 5) E.day = "تاريخ خطبة الجمعة يوافق يوم جمعة";
    }
    if (at(1)) {
      if (R.title.trim().length < 3) E.title = "اكتب عنوان الخطبة";
      if (!R.axis) E.axis = "اختر المحور";
      if (!SR.items(R.first).length) E.first = "أضف عنصرًا واحدًا على الأقل";
      if (fri && !SR.items(R.second).length) E.second = "أضف عنصرًا واحدًا على الأقل";
    }
    if (at(2)) {
      const a = SR.int(R.attend, 0, 20000); if (a === null) E.attend = "اكتب العدد التقريبي"; else if (Number.isNaN(a)) E.attend = "العدد غير صحيح";
      if (Number.isNaN(SR.int(R.lang_pct, 0, 100))) E.lang_pct = "النسبة من 0 إلى 100";
      if (Number.isNaN(SR.int(R.minutes, 1, 180))) E.minutes = "المدة من 1 إلى 180 دقيقة";
      if (!["كاملة", "ملخص", "لا"].includes(R.trans)) E.trans = "اختر حالة الترجمة";
      else if (R.trans !== "لا" && !R.trans_lang.trim()) E.trans_lang = "اكتب لغة الترجمة";
      if (Number.isNaN(SR.int(R.converts, 0, 1000))) E.converts = "العدد غير صحيح";
    }
    if (at(3)) for (const k of ["r_time", "r_prep", "r_inter"]) if (!(+R[k] >= 1 && +R[k] <= 5)) E[k] = "اختر تقييمًا من 1 إلى 5";
    if (at(4)) { if ((R.files || []).some(f => !f.path)) E.files = "انتظر اكتمال رفع المرفقات";
      if ((R.media || []).some(m => !m.path)) E.media = "انتظر اكتمال رفع الصور والمقاطع، أو احذف ما تعذّر رفعه"; }
    return E; },
  /* أول خطوة فيها خطأ، أو -1 */
  firstBad(R, today) { for (let s = 0; s < SR.STEPS.length; s++) if (Object.keys(SR.check(R, s, today)).length) return s; return -1; },
  payload(R) { const n = v => { v = SR.digits(v); return v === "" ? null : +v; };
    return { key: R.key, kind: R.kind, khatib: R.khatib.trim(), civil: SR.usesCopyCivil(R) ? "" : SR.digits(R.civil), copy_of: R.copy_of || null, mosque: R.mosque.trim(), area: R.area.trim(), gov: R.gov,
      day: R.day, title: R.title.trim(), axis: R.axis, goal: R.goal.trim(), first: SR.items(R.first), second: R.kind === SR.FRI ? SR.items(R.second) : [], evidence: R.evidence.trim(),
      attend: n(R.attend), lang_pct: n(R.lang_pct), minutes: n(R.minutes), trans: R.trans, trans_lang: R.trans === "لا" ? "" : R.trans_lang.trim(), converts: n(R.converts),
      questions: R.questions.trim(), r_time: n(R.r_time), r_prep: n(R.r_prep), r_inter: n(R.r_inter), issues: R.issues.trim(), needs: R.needs.trim(), rec: R.rec,
      files: (R.files || []).filter(f => f.path).map(f => f.path), media: SR.mediaOut(R.media) }; },
  /* المسودة على الجهاز: store = { g(k), s(k, v) } (LS في البوابة) */
  draftKey(comm) { return "sr:" + comm; },
  saveDraft(store, comm, R) { store.s(SR.draftKey(comm), JSON.stringify({ ...R, files: (R.files || []).filter(f => f.path).map(f => ({ path: f.path, t: f.t || "" })),
    media: (R.media || []).filter(m => m.path).map(m => ({ ...SR.mediaOut([m])[0], th: m.th || "" })), at: Date.now() })); },
  loadDraft(store, comm) { try { const R = JSON.parse(store.g(SR.draftKey(comm)) || "null"); return R && R.key ? R : null; } catch (_) { return null; } },
  clearDraft(store, comm) { store.s(SR.draftKey(comm), ""); },
  /* التذكير: يوم الجمعة أو السبت، ولا تقرير خطبة جمعة لتلك الجمعة */
  remindDue(today, reports) { const d = SR.dateOf(today).getDay(); if (d !== 5 && d !== 6) return false; const f = SR.lastFri(today);
    return !(reports || []).some(r => r.kind === SR.FRI && String(r.day).slice(0, 10) === f); },
};
if (typeof module !== "undefined") module.exports = SR;

if (typeof window !== "undefined" && typeof vMsg === "function") {
  const V = { mode: "sr", ctx: null, R: null, E: {}, busy: false, ld: false, msg: "" };
  const today = () => SR.iso(new Date());
  const comm = () => (I && I.comm) || "";
  const save = () => { if (V.R) SR.saveDraft(LS, comm(), V.R); };
  const IC = { ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', bell: '<path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 004 0"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>', save: '<path d="M5 12.5l4.5 4.5L19 7.5"/>' };
  const ic = n => '<svg class="sr-ic" viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>';
  const ferr = k => '<p class="sr-e" id="sre-' + k + '"' + (V.E[k] ? '' : ' hidden') + '>' + (V.E[k] ? e(_t(V.E[k])) : '') + '</p>';
  /* حقل: عنوان، ثم الإدخال، ثم تلميح مثال، ثم رسالة الخطأ بجانبه */
  const fl = (k, label, input, hint, opt) => { const tg = /^<(input|select|textarea)/.test(input) ? "label" : "div";
    return '<' + tg + ' class="f sr-f' + (V.E[k] ? ' bad' : '') + '" data-srf="' + k + '"><span>' + label + (opt ? ' <i>' + _t("(اختياري)") + '</i>' : '') + '</span>' + input + (hint ? '<small class="sr-h">' + hint + '</small>' : '') + ferr(k) + '</' + tg + '>'; };
  const inp = (k, a) => '<input data-sr="' + k + '" value="' + e(V.R[k] ?? "") + '"' + (a || "") + '>';
  const txt = (k, r) => '<textarea data-sr="' + k + '" rows="' + (r || 3) + '">' + e(V.R[k] ?? "") + '</textarea>';
  const seg = (k, opts) => '<div class="seg sr-seg" role="radiogroup">' + opts.map(([v, t]) => '<button type="button" role="radio" aria-checked="' + (V.R[k] === v) + '" data-srset="' + k + '" data-srv="' + e(v) + '" class="' + (V.R[k] === v ? "on" : "") + '">' + t + '</button>').join("") + '</div>';
  const rate = k => '<div class="sr-rate" role="radiogroup">' + [1, 2, 3, 4, 5].map(n => '<button type="button" role="radio" aria-checked="' + (+V.R[k] === n) + '" data-srset="' + k + '" data-srv="' + n + '" class="' + (+V.R[k] === n ? "on" : "") + '">' + n + '</button>').join("") + '</div>';
  const list = (k, ph) => '<div class="sr-list">' + V.R[k].map((x, i) => '<div class="sr-li"><span class="sr-n">' + (i + 1) + '</span><input data-srl="' + k + '" data-sri="' + i + '" value="' + e(x) + '" placeholder="' + e(ph) + '">' +
    (V.R[k].length > 1 ? '<button type="button" class="sr-del" data-srdel="' + k + '" data-sri="' + i + '" aria-label="' + e(_t("حذف العنصر")) + '">' + ic("x") + '</button>' : '') + '</div>').join("") +
    '<button type="button" class="btn ghost sm sr-add" data-sradd="' + k + '">' + ic("plus") + _t("إضافة عنصر") + '</button></div>';
  const mosques = () => { const M = new Map(), R = V.R; for (const m of [...((V.ctx && V.ctx.mosques) || []), ...((I && I.mosques) || [])]) if (m && m.name && !M.has(m.name)) M.set(m.name, m);
    if (R && !R.mnew && R.mosque && !M.has(R.mosque)) M.set(R.mosque, { name: R.mosque, area: R.area, gov: R.gov }); return [...M.values()]; };
  const ro = (label, v) => '<div class="sr-ro"><span>' + label + '</span><b><bdi>' + e(v || "—") + '</bdi></b></div>';

  function stepBody(s) { const R = V.R, fri = R.kind === SR.FRI;
    if (s === 0) { const M = mosques(), sel = R.mnew ? "__new" : R.mosque;
      return '<div class="sr-auto">' + ro(_t("الجالية"), comm()) + ro(_t("اللغة"), V.ctx && V.ctx.lang) + ro(_t("المنسق"), (V.ctx && V.ctx.coord) || (I.me || {}).name) + '</div>' +
        fl("kind", _t("نوع التقرير"), seg("kind", [[SR.FRI, _t("خطبة جمعة")], ["نشاط", _t("نشاط")]]), _t("خطبة الجمعة أو نشاط دعوي آخر")) +
        '<div class="g2">' + fl("khatib", _t("اسم الخطيب"), inp("khatib", ' autocomplete="off"'), _t("مثال: محمد عبد الله الأنصاري")) +
        fl("civil", _t("الرقم المدني للخطيب"), inp("civil", ' inputmode="numeric" dir="ltr" maxlength="12" autocomplete="off"'), SR.usesCopyCivil(R) ? _t("مطابق للتقرير السابق (ينتهي بـ {0})", e(R.copy_tail)) : _t("12 رقمًا كما في البطاقة المدنية")) + '</div>' +
        fl("mosque", _t("المسجد"), '<select data-srmos>' + '<option value="">' + _t("اختر المسجد") + '</option>' + M.map(m => '<option' + (sel === m.name ? " selected" : "") + ' value="' + e(m.name) + '">' + e(m.name) + '</option>').join("") +
          '<option value="__new"' + (R.mnew ? " selected" : "") + '>' + _t("مسجد آخر (إضافة جديد)") + '</option></select>' + (R.mnew ? inp("mosque", ' class="sr-mt" autocomplete="off"') : ''), R.mnew ? _t("مثال: مسجد الفاروق") : _t("من مساجد الجالية السابقة")) +
        '<div class="g2">' + fl("area", _t("المنطقة"), inp("area", ' autocomplete="off"'), _t("مثال: الجابرية"), 1) +
        fl("gov", _t("المحافظة"), '<select data-sr="gov"><option value="">' + _t("اختر المحافظة") + '</option>' + SR.GOVS.map(g => '<option value="' + e(g) + '"' + (R.gov === g ? " selected" : "") + '>' + _t(g) + '</option>').join("") + '</select>', _t("تُعبّأ من المسجد عند اختياره")) + '</div>' +
        fl("day", fri ? _t("تاريخ الخطبة") : _t("تاريخ النشاط"), inp("day", ' type="date" dir="ltr" max="' + today() + '"'), fri ? _t("يوم الجمعة الذي أُلقيت فيه الخطبة") : _t("يوم إقامة النشاط")); }
    if (s === 1) return fl("title", fri ? _t("عنوان الخطبة") : _t("عنوان النشاط"), inp("title", ' autocomplete="off"'), _t("مثال: فضل بر الوالدين")) +
      fl("axis", _t("المحور"), '<div class="sr-chips">' + SR.AXES.map(a => '<button type="button" data-srset="axis" data-srv="' + e(a) + '" class="' + (R.axis === a ? "on" : "") + '">' + _t(a) + '</button>').join("") + '</div>', _t("اختر المحور الأقرب لموضوع الخطبة")) +
      fl("goal", _t("الهدف الرئيس"), inp("goal", ' autocomplete="off"'), _t("مثال: تعزيز صلة الرحم بين أبناء الجالية"), 1) +
      fl("first", fri ? _t("عناصر الخطبة الأولى") : _t("محاور النشاط"), list("first", _t("مثال: منزلة الوالدين في القرآن")), _t("بند لكل عنصر، بالترتيب")) +
      (fri ? fl("second", _t("عناصر الخطبة الثانية"), list("second", _t("مثال: صور من البر في حياة الصحابة")), _t("بند لكل عنصر، بالترتيب")) : '') +
      fl("evidence", _t("أبرز الأدلة"), txt("evidence", 3), _t("آيات وأحاديث استُشهد بها، مثال: ﴿وبالوالدين إحسانًا﴾"), 1);
    if (s === 2) return '<div class="g2">' + fl("attend", _t("عدد المصلين التقريبي"), inp("attend", ' inputmode="numeric" dir="ltr"'), _t("مثال: 250")) +
      fl("lang_pct", _t("نسبة من لغتهم لغة الخطبة (%)"), inp("lang_pct", ' inputmode="numeric" dir="ltr" maxlength="3"'), _t("مثال: 70"), 1) + '</div>' +
      '<div class="g2">' + fl("minutes", _t("مدة الخطبة بالدقائق"), inp("minutes", ' inputmode="numeric" dir="ltr" maxlength="3"'), _t("مثال: 25"), 1) +
      fl("converts", _t("المهتدون الجدد"), inp("converts", ' inputmode="numeric" dir="ltr"'), _t("عدد من أسلم بعد الخطبة، إن وُجد"), 1) + '</div>' +
      fl("trans", _t("هل تُرجمت الخطبة؟"), seg("trans", [["كاملة", _t("كاملة")], ["ملخص", _t("ملخص")], ["لا", _t("لا")]]), _t("الترجمة الفورية أو الملخص بعد الخطبة")) +
      (R.trans && R.trans !== "لا" ? fl("trans_lang", _t("لغة الترجمة"), inp("trans_lang", ' autocomplete="off"'), _t("مثال: الإنجليزية")) : '') +
      fl("questions", _t("أسئلة المصلين أو احتياجاتهم"), txt("questions", 3), _t("مثال: سؤال عن أحكام الزكاة، وطلب درس أسبوعي"), 1);
    if (s === 3) return '<p class="note">' + _t("تقييم ذاتي من 1 (ضعيف) إلى 5 (ممتاز).") + '</p>' +
      fl("r_time", _t("الالتزام بالوقت"), rate("r_time"), _t("بدء الخطبة وانتهاؤها في وقتها")) + fl("r_prep", _t("التحضير"), rate("r_prep"), _t("وضوح العناصر وتوثيق الأدلة")) +
      fl("r_inter", _t("تفاعل المصلين"), rate("r_inter"), _t("الإنصات والأسئلة بعد الخطبة")) +
      fl("issues", _t("ملاحظات أو صعوبات"), txt("issues", 3), _t("مثال: ضعف الصوت، ضيق المكان، تأخر المترجم"), 1) +
      fl("needs", _t("احتياجات من القسم"), txt("needs", 3), _t("مثال: كتيبات مترجمة، مكبر صوت"), 1);
    if (s === 4) { FILES = V.R.files;
      return fl("rec", _t("هل يوجد تسجيل للخطبة؟"), seg("rec", [["نعم", _t("نعم")], ["لا", _t("لا")]]), _t("أرفق التسجيل هنا، أو سجّله من «تسجيل خطبة أو درس»"), 1) +
        fl("media", _t("صور ومقاطع من الخطبة أو النشاط"), mediaBox("d"), _t("صوّر الخطيب أثناء الخطبة، أو الحضور، أو الدرس"), 1) +
        fl("files", _t("ملفات أخرى"), attBox(2), _t("التسجيل الصوتي ونص الخطبة (PDF). الملف حتى 10 ميغابايت، والصوت حتى 50 ميغابايت."), 1) + summary(); } }

  function summary() { const R = V.R, n = SR.items(R.first).length, m = SR.items(R.second).length;
    return '<div class="sr-sum"><b>' + _t("ملخص قبل الإرسال") + '</b><span><bdi>' + e(R.title || "—") + '</bdi></span><span>' + e(R.mosque || "—") + ' · <bdi dir="ltr">' + e(R.day) + '</bdi></span><span>' +
      _t("عناصر الأولى: {0}", n) + (R.kind === SR.FRI ? ' · ' + _t("عناصر الثانية: {0}", m) : '') + ' · ' + _t("المصلون: {0}", e(SR.digits(R.attend) || "—")) + '</span></div>'; }

  function wizard() { const s = V.R.step, N = SR.STEPS.length;
    return '<div class="card pad sr">' +
      '<div class="sr-top"><b>' + (V.R.kind === SR.FRI ? _t("تقرير خطبة الجمعة") : _t("تقرير نشاط")) + '</b><span class="sr-saved">' + ic("save") + _t("المسودة محفوظة على جهازك") + '</span></div>' +
      '<ol class="sr-steps" aria-label="' + e(_t("خطوات التقرير")) + '">' + SR.STEPS.map((t, i) => '<li class="' + (i < s ? "done" : i === s ? "on" : "") + '"><button type="button" data-srgo="' + i + '"' + (i === s ? ' aria-current="step"' : '') + '><i>' + (i < s ? ic("ok") : i + 1) + '</i><span>' + _t(t) + '</span></button></li>').join("") + '</ol>' +
      '<div class="sr-bar" role="progressbar" aria-valuemin="1" aria-valuemax="' + N + '" aria-valuenow="' + (s + 1) + '"><i style="width:' + ((s + 1) / N * 100) + '%"></i></div>' +
      '<h3 class="sr-st">' + _t("الخطوة {0} من {1}: {2}", s + 1, N, _t(SR.STEPS[s])) + '</h3>' + stepBody(s) +
      '<p class="err" id="sre-all"' + (V.msg ? '' : ' hidden') + '>' + e(_t(V.msg || "")) + '</p>' +
      '<div class="sr-nav">' + (s ? '<button type="button" class="btn s" data-srprev>' + _t("السابق") + '</button>' : '<button type="button" class="btn ghost" data-srreset>' + _t("تقرير جديد") + '</button>') +
      (s < N - 1 ? '<button type="button" class="btn p" data-srnext>' + _t("التالي") + '</button>' : '<button type="button" class="btn p" data-srsend' + (V.busy ? ' disabled' : '') + '>' + (V.busy ? _t("جارٍ الإرسال…") : _t("إرسال التقرير")) + '</button>') + '</div></div>'; }

  function remindCard() { return '<div class="card note-card sr-rem">' + ic("bell") + '<div class="tx"><b>' + _t("تقرير خطبة الجمعة") + '</b><span>' + _t("لم يُرسل تقرير خطبة الجمعة الماضية بعد. أرسله قبل نهاية السبت.") + '</span></div><button type="button" class="btn p sm" data-srstart>' + _t("ابدأ") + '</button></div>'; }
  const stPill = r => r.status === "معتمد" ? '<span class="pill">' + _t("معتمد") + '</span>' : r.status === "ملاحظة" ? '<span class="pill w">' + _t("ملاحظة") + '</span>' : '<span class="pill mu">' + _t("قيد المراجعة") + '</span>';
  function home() { const L = (V.ctx && V.ctx.reports) || [];
    return (V.ctx && SR.remindDue(today(), L) ? remindCard() : '') +
      '<div class="card pad sr-home"><div><b>' + _t("تقرير الخطبة") + '</b><p class="note">' + _t("بدلًا من النموذج الورقي: بيانات الخطبة وعناصرها وحضورها وأثرها في خمس خطوات، وتُحفظ مسودة على جهازك أولًا بأول.") + '</p></div>' +
      '<button type="button" class="btn p" data-srstart>' + ic("doc") + _t("تقرير جديد") + '</button></div>' +
      (L.length ? '<div class="sec"><h2>' + _t("تقارير سابقة") + '</h2></div><div class="card list">' + L.map(r => '<div class="row"><div class="tx"><b><bdi>' + e(r.title) + '</bdi></b><span class="sub">' + e(r.mosque) + ' · ' + fd(r.day) + ' · ' + e(r.khatib) + '</span>' +
        (r.note ? '<div class="rep"><b>' + _t("ملاحظة المشرف") + '</b>' + e(r.note) + '</div>' : '') + '</div><div class="act">' + stPill(r) + '<button type="button" class="btn ghost sm" data-srcopy="' + e(r.id) + '" aria-label="' + e(_t("نسخ من هذه الخطبة")) + '">' + ic("copy") + _t("نسخ") + '</button></div></div>' + addRow(r)).join("") + '</div>' : '') +
      (V.ld ? '' : '<div class="spin">' + _t("جارٍ التحميل…") + '</div>'); }

  async function loadCtx(force) { if (V.ld && !force) return; V.ld = true; const ck = "src:" + comm();
    try { const j = await rpc("portal_me_sreport_ctx", { p_s: S_ }); if (j && j.ok) { V.ctx = j; LS.s(ck, JSON.stringify(j)); } }
    catch (_) { try { V.ctx = V.ctx || JSON.parse(LS.g(ck) || "null"); } catch (__) { /* قيمة محفوظة تالفة: تبقى القيمة الافتراضية */ } }
    if (((tab === "msg" && sub.msg === "rep" && V.mode === "sr") || tab === "home") && !document.activeElement?.closest?.(".sr")) redraw(); }
  function redraw() { const y = scrollY; draw(); scrollTo(0, y); }
  function vSR() { if (!V.R) V.R = SR.loadDraft(LS, comm()); if (!V.ctx) loadCtx(); return V.R ? wizard() : home(); }


  /* ===== JL-SREPORT-PHOTOS: صور ومقاطع من الخطبة أو النشاط =====
     النطاق "d" = مسودة التقرير (V.R.media)، و"a<رقم>" = إضافة لاحقة إلى تقرير مرسل غير معتمد (V.add).
     الصورة: ضغط في المتصفح (shrink: 1600 بكسل، جودة 0.82) ثم رفع مباشر. المقطع: مدته وصورة منه تُستخرجان هنا،
     ثم رفع قابل للاستئناف (TUS بأجزاء 6 م.ب، والرمز الموقّع من portal-upload)، وإعادة محاولة تلقائية، واستئناف بعد عودة الشبكة. */
  V.add = {}; V.mine = null;
  const MD_TUS = "https://nybuospfwbbtejvjivhd.storage.supabase.co/storage/v1/upload/resumable/sign";
  const mdList = sc => sc === "d" ? (V.R ? V.R.media || (V.R.media = []) : []) : ((V.add[sc.slice(1)] || {}).list || []);
  const mdSet = (sc, L) => { if (sc === "d") V.R.media = L; else V.add[sc.slice(1)].list = L; };
  const mdIC = { img: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>', cam: '<path d="M4 8h3l1.6-2.4h6.8L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/>',
    vid: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>', play: '<path d="M9 7l8 5-8 5z" fill="currentColor"/>', up: '<path d="M15 6l-6 6 6 6"/>', dn: '<path d="M9 6l6 6-6 6"/>', retry: '<path d="M20 12a8 8 0 11-2.3-5.7M20 4v4h-4"/>' };
  const mic = n => '<svg class="sr-ic" viewBox="0 0 24 24" aria-hidden="true">' + mdIC[n] + '</svg>';
  function mediaBox(sc) { const L = mdList(sc);
    return '<div class="sr-md" data-srmdbox="' + sc + '"><div class="sr-mdb">' +
      '<label class="att-b">' + mic("img") + _t("من المعرض") + '<input type="file" accept="image/*,video/mp4,video/quicktime" multiple data-srmd="' + sc + '"></label>' +
      '<label class="att-b">' + mic("cam") + _t("التقاط صورة") + '<input type="file" accept="image/*" capture="environment" data-srmd="' + sc + '"></label>' +
      '<label class="att-b">' + mic("vid") + _t("تصوير مقطع") + '<input type="file" accept="video/*" capture="environment" data-srmd="' + sc + '"></label></div>' +
      (L.length ? '<div class="sr-mg">' + L.map((m, i) => mdItem(sc, m, i, L.length)).join("") + '</div>' : '') +
      '<small class="sr-h">' + _t("الصور تُضغط تلقائيًا. المقطع mp4 أو mov حتى 50 ميغابايت، ويُستأنف رفعه إن انقطعت الشبكة.") + '</small></div>'; }
  function mdItem(sc, m, i, n) { const k = sc + "|" + i, up = !m.path && !m.err;
    return '<div class="sr-mi' + (m.err ? ' bad' : '') + '"><div class="sr-mt"' + (m.th ? ' style="background-image:url(' + m.th + ')"' : '') + '>' +
      (m.kind === "video" ? '<span class="sr-play">' + mic("play") + '</span>' + (m.dur ? '<span class="sr-dur" dir="ltr">' + SR.fmtDur(m.dur) + '</span>' : '') : '') +
      (up ? '<span class="sr-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round((m.p || 0) * 100) + '"><i style="width:' + Math.round((m.p || 0) * 100) + '%"></i><b dir="ltr">' + Math.round((m.p || 0) * 100) + '%</b></span>' : '') +
      (m.wait ? '<span class="sr-wait">' + _t("بانتظار الشبكة…") + '</span>' : '') +
      (m.err ? '<button type="button" class="sr-retry" data-srmdretry="' + k + '">' + mic("retry") + _t("إعادة المحاولة") + '</button>' : '') + '</div>' +
      '<select data-srtag="' + k + '" aria-label="' + e(_t("الوسم")) + '"><option value="">' + _t("بلا وسم") + '</option>' + SR.TAGS.map(t => '<option value="' + e(t) + '"' + (m.tag === t ? ' selected' : '') + '>' + _t(t) + '</option>').join("") + '</select>' +
      '<div class="sr-mact"><button type="button" data-srmv="' + k + '|-1"' + (i ? '' : ' disabled') + ' aria-label="' + e(_t("تقديم")) + '">' + mic("up") + '</button>' +
      '<button type="button" data-srmv="' + k + '|1"' + (i < n - 1 ? '' : ' disabled') + ' aria-label="' + e(_t("تأخير")) + '">' + mic("dn") + '</button>' +
      '<button type="button" data-srmrm="' + k + '" aria-label="' + e(_t("حذف")) + '">' + mic("x") + '</button></div></div>'; }
  mdIC.x = '<path d="M6 6l12 12M18 6L6 18"/>';
  function mdDraw(sc) { const b = document.querySelector('[data-srmdbox="' + sc + '"]'); if (b) b.outerHTML = mediaBox(sc); if (sc === "d") save(); }
  const thumb = (src, w) => { const c = document.createElement("canvas"), k = Math.min(1, w / Math.max(src.width || src.videoWidth || 1, src.height || src.videoHeight || 1));
    c.width = Math.max(1, Math.round((src.width || src.videoWidth) * k)); c.height = Math.max(1, Math.round((src.height || src.videoHeight) * k)); c.getContext("2d").drawImage(src, 0, 0, c.width, c.height); return c; };
  const imgTh = f => new Promise(res => { const im = new Image(), u = URL.createObjectURL(f); im.onload = () => { const d = thumb(im, 240).toDataURL("image/jpeg", .7); URL.revokeObjectURL(u); res(d); }; im.onerror = () => { URL.revokeObjectURL(u); res(""); }; im.src = u; });
  /* مدة المقطع وصورة منه (عند الثانية 1 أو ثلث المدة) */
  const vidMeta = f => new Promise(res => { const v = document.createElement("video"), u = URL.createObjectURL(f); let ok = false;
    const fin = (d, th, b) => { if (ok) return; ok = true; URL.revokeObjectURL(u); res({ dur: d, th, blob: b }); };
    v.preload = "metadata"; v.muted = true; v.playsInline = true;
    v.onloadedmetadata = () => { v.currentTime = Math.min(1, (isFinite(v.duration) ? v.duration : 3) / 3); };
    v.onseeked = () => { try { const c = thumb(v, 640), d = Math.round(isFinite(v.duration) ? v.duration : 0); c.toBlob(b => fin(d, thumb(c, 240).toDataURL("image/jpeg", .7), b), "image/jpeg", .8); } catch (_) { fin(0, "", null); } };
    v.onerror = () => fin(0, "", null); setTimeout(() => fin(0, "", null), 10000); v.src = u; });
  async function sign(type, size) { const r = await fetch(FN, { method: "POST", headers: { "Content-Type": "application/json", apikey: K, Authorization: "Bearer " + K }, body: JSON.stringify({ s: S_, type, size }) }).then(r => r.json());
    if (!r.ok) { const x = new Error(r.msg || "تعذّر تجهيز الرفع"); x.hard = 1; throw x; } return r; }
  const xhr = (method, url, body, H, onp) => new Promise((res, rej) => { const x = new XMLHttpRequest(); x.open(method, url); for (const k in H) x.setRequestHeader(k, H[k]);
    if (onp && x.upload) x.upload.onprogress = ev => { if (ev.lengthComputable) onp(ev.loaded / ev.total); };
    x.onload = () => res(x); x.onerror = () => rej(new TypeError("net")); x.ontimeout = () => rej(new TypeError("net")); x.send(body); });
  async function putSimple(url, blob, type, onp) { const x = await xhr("PUT", url, blob, { "Content-Type": type }, onp); if (x.status >= 300) { const e2 = new Error("تعذّر رفع الملف"); if (x.status < 500) e2.hard = 1; throw e2; } }
  /* رفع قابل للاستئناف: يحفظ عنوان الرفع لكل ملف (بصمته)، فيُستأنف من آخر جزء وصل حتى بعد إعادة اختيار الملف */
  async function tusUp(file, sig, onp) { const H = { "Tus-Resumable": "1.0.0", apikey: K, "x-signature": sig.token }, fk = "tus:" + SR.fp(file);
    let st = {}; try { st = JSON.parse(LS.g(fk) || "null") || {}; } catch (_) { /* قيمة محفوظة تالفة: تبقى القيمة الافتراضية */ }
    let url = st.path === sig.path ? st.url : null, off = 0;
    if (url) { const h = await xhr("HEAD", url, null, H); if (h.status === 200 || h.status === 204) off = +h.getResponseHeader("Upload-Offset") || 0; else url = null; }
    if (!url) { const c = await xhr("POST", MD_TUS, null, { ...H, "Upload-Length": String(file.size), "Upload-Metadata": SR.tusMeta({ bucketName: "requests", objectName: sig.path, contentType: file.type || "video/mp4", cacheControl: "3600" }) });
      if (c.status !== 201 || !c.getResponseHeader("Location")) return null; url = new URL(c.getResponseHeader("Location"), MD_TUS).href; LS.s(fk, JSON.stringify({ path: sig.path, token: sig.token, url })); }
    while (off < file.size) { const end = Math.min(file.size, off + SR.CHUNK), o0 = off;
      const x = await xhr("PATCH", url, file.slice(off, end), { ...H, "Upload-Offset": String(off), "Content-Type": "application/offset+octet-stream" }, p => onp((o0 + p * (end - o0)) / file.size));
      if (x.status !== 204 && x.status !== 200) { if (x.status === 404 || x.status === 410) LS.s(fk, ""); throw new TypeError("net"); }
      off = +x.getResponseHeader("Upload-Offset") || end; onp(off / file.size); }
    LS.s(fk, ""); return sig.path; }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const online = () => navigator.onLine ? Promise.resolve() : new Promise(r => addEventListener("online", r, { once: true }));
  /* رفع وسيط مع إعادة المحاولة: انقطاع الشبكة ينتظر عودتها، والخطأ الصريح (حجم/نوع/جلسة) يتوقف برسالته */
  async function mdRun(sc, m) { m.err = ""; m.p = m.p || 0;
    for (let a = 0; a < SR.RETRY.length; a++) {
      try { if (!navigator.onLine) { m.wait = 1; mdDraw(sc); await online(); m.wait = 0; } await sleep(SR.RETRY[a]);
        if (m.kind === "image") { const sg = await sign(m.file.type, m.file.size); await putSimple(sg.url, m.file, m.file.type, p => { m.p = p; mdProg(sc, m); }); m.path = sg.path; }
        else { if (m.poster === undefined) { m.poster = ""; if (m.pblob) { try { const ps = await sign("image/jpeg", m.pblob.size); await putSimple(ps.url, m.pblob, "image/jpeg"); m.poster = ps.path; } catch (e) { console.warn("sreport poster", e); /* الغلاف اختياري: يُرفع المقطع بلا غلاف */ } } }
          const fk = "tus:" + SR.fp(m.file), old = (() => { try { return JSON.parse(LS.g(fk) || "null"); } catch (_) { return null; } })();
          const sg = old && old.path ? { path: old.path, token: old.token } : await sign(m.file.type || "video/mp4", m.file.size);
          if (!old) LS.s(fk, JSON.stringify({ path: sg.path, token: sg.token }));
          let path = sg.token ? await tusUp(m.file, sg, p => { m.p = p; mdProg(sc, m); }) : null;
          /* رمز قديم انتهى أو الخادم لا يقبل TUS: من جديد برمز جديد، ثم رفع مباشر بالرابط الموقّع */
          if (!path && !sg.url) { LS.s(fk, ""); throw new TypeError("net"); }
          if (!path) { await putSimple(sg.url, m.file, m.file.type || "video/mp4", p => { m.p = p; mdProg(sc, m); }); path = sg.path; LS.s(fk, ""); }
          m.path = path; }
        m.p = 1; delete m.file; delete m.pblob; mdDraw(sc); return; }
      catch (x) { m.wait = 0; if (x.hard || !(x instanceof TypeError)) { m.err = x.message || "تعذّر الرفع"; break; } m.err = ""; } }
    if (!m.path) { m.err = m.err || "تعذّر الرفع"; mdDraw(sc); } }
  function mdProg(sc, m) { const i = mdList(sc).indexOf(m), el = document.querySelectorAll('[data-srmdbox="' + sc + '"] .sr-mi')[i]; const b = el && el.querySelector(".sr-prog"); if (!b) return;
    const v = Math.round(m.p * 100); b.setAttribute("aria-valuenow", v); b.querySelector("i").style.width = v + "%"; b.querySelector("b").textContent = v + "%"; }
  async function mdAdd(sc, files) { const L = mdList(sc);
    for (const f0 of files) { const k = SR.mediaKind(f0);
      if (!k) { say("المسموح صور أو مقاطع mp4 وmov"); continue; }
      if (L.length >= SR.MEDIA_MAX) { say("الصور والمقاطع أكثر من المسموح (30)"); break; }
      if (k === "video" && f0.size > SR.VID_MAX) { say("المقطع أكبر من 50 ميغابايت. قصّره أو صوّر بدقة أقل."); continue; }
      const m = { kind: k, path: "", tag: "", p: 0 }; L.push(m); mdSet(sc, L); mdDraw(sc);
      if (k === "image") { const f = await shrink(f0); m.file = f.type ? f : new File([f], "img.jpg", { type: "image/jpeg" }); m.th = await imgTh(m.file); }
      else { m.file = f0; const meta = await vidMeta(f0); m.dur = meta.dur; m.th = meta.th; m.pblob = meta.blob; }
      mdDraw(sc); mdRun(sc, m); } }

  /* الإضافة اللاحقة إلى تقرير مرسل غير معتمد (المنسق لتقارير جاليته، والخطيب لتقاريره) */
  function addRow(r) { if (r.status === "معتمد") return ""; const A = V.add[r.id];
    if (!A) return '<div class="sr-addr"><button type="button" class="btn ghost sm" data-sraddmd="' + e(r.id) + '">' + mic("img") + _t("إضافة صور أو مقاطع") + '</button>' + (r.media_n ? '<span class="sub">' + _t("في التقرير: {0}", r.media_n) + '</span>' : '') + '</div>';
    return '<div class="sr-addr open">' + mediaBox("a" + r.id) + '<p class="err" id="sra-' + e(r.id) + '"' + (A.msg ? '' : ' hidden') + '>' + e(_t(A.msg || "")) + '</p>' +
      '<div class="sr-nav"><button type="button" class="btn s" data-sraddx="' + e(r.id) + '">' + _t("إلغاء") + '</button><button type="button" class="btn p" data-sraddsave="' + e(r.id) + '"' + (A.busy ? ' disabled' : '') + '>' + _t("حفظ في التقرير") + '</button></div></div>'; }
  function shMine() { if (V.mine === null) { V.mine = []; rpc("portal_me_sreports_mine", { p_s: S_ }).then(j => { if (!j || !Array.isArray(j.reports)) throw new Error((j && j.msg) || "portal_me_sreports_mine: unexpected response"); V.mine = j.reports; staleOk("sreports"); if (tab === "home") redraw(); }).catch(x => staleSet("sreports", x, () => { V.mine = null; })); return ""; }
    const L = V.mine.filter(r => r.status !== "معتمد"); if (!L.length) return "";
    return '<div class="sec"><h2>' + _t("تقاريري بانتظار الاعتماد") + '</h2></div><div class="card list">' + L.map(r => '<div class="row"><div class="tx"><b><bdi>' + e(r.title) + '</bdi></b><span class="sub">' + e(r.mosque) + ' · ' + fd(r.day) + '</span></div><div class="act">' + stPill(r) + '</div></div>' + addRow(r)).join("") + '</div>'; }
  async function addSave(id, b) { const A = V.add[id]; if (!A || A.busy) return; if (A.list.some(m => !m.path)) { A.msg = "انتظر اكتمال رفع الصور والمقاطع، أو احذف ما تعذّر رفعه"; return redraw(); }
    const M = SR.mediaOut(A.list); if (!M.length) { A.msg = "اختر صورة أو مقطعًا واحدًا على الأقل"; return redraw(); }
    A.busy = true; A.msg = ""; redraw();
    try { const r = await rpc("portal_me_sreport_media", { p_s: S_, p_id: +id, p_media: M }); delete V.add[id];
      for (const L of [(V.ctx && V.ctx.reports) || [], V.mine || []]) { const x = L.find(q => String(q.id) === String(id)); if (x) x.media_n = r && r.media_n; }
      redraw(); say("أُضيفت الصور والمقاطع إلى التقرير"); }
    catch (x) { A.busy = false; A.msg = isNet(x) ? "تعذّر الاتصال، أعد المحاولة عند عودة الشبكة" : (x.message || "تعذّر الحفظ"); redraw(); } }
  document.addEventListener("change", ev => { const t = ev.target;
    if (t.dataset && t.dataset.srmd) { const f = [...(t.files || [])]; t.value = ""; if (f.length) mdAdd(t.dataset.srmd, f); return; }
    if (t.dataset && t.dataset.srtag) { const [sc, i] = t.dataset.srtag.split("|"), m = mdList(sc)[+i]; if (m) { m.tag = t.value; if (sc === "d") save(); } } });
  document.addEventListener("click", ev => { const b = ev.target.closest("button"); if (!b) return; const D = b.dataset;
    if (D.srmv) { const [sc, i, d] = D.srmv.split("|"); mdSet(sc, SR.move(mdList(sc), +i, +d)); return mdDraw(sc); }
    if (D.srmrm) { const [sc, i] = D.srmrm.split("|"), L = mdList(sc); L.splice(+i, 1); return mdDraw(sc); }
    if (D.srmdretry) { const [sc, i] = D.srmdretry.split("|"), m = mdList(sc)[+i]; if (m && m.file) mdRun(sc, m); else if (m) { mdList(sc).splice(+i, 1); mdDraw(sc); say("أعد اختيار الملف ليُستأنف رفعه من حيث توقف"); } return; }
    if (D.sraddmd) { V.add[D.sraddmd] = { list: [], busy: false, msg: "" }; return redraw(); }
    if (D.sraddx) { delete V.add[D.sraddx]; return redraw(); }
    if (D.sraddsave) return addSave(D.sraddsave, b); }, true);

  const _vMsg = vMsg;
  vMsg = function () { const h = _vMsg(); if (SH() || sub.msg !== "rep") return h; const i = h.indexOf('<form data-form="rep"'); if (i < 0) return h;
    const top = h.slice(0, i), inner = '<div class="seg sr-mode">' + [["sr", _t("تقرير الخطبة")], ["mo", _t("التقرير الشهري")]].map(([k, t]) => '<button type="button" data-srmode="' + k + '" class="' + (V.mode === k ? "on" : "") + '">' + t + '</button>').join("") + '</div>';
    return top + inner + (V.mode === "mo" ? h.slice(i) : vSR()); };
  const _vHome = vHome;
  vHome = function () { const h = _vHome(); if (SH()) return h + shMine(); const d = new Date().getDay(); if (d !== 5 && d !== 6) return h; if (!V.ctx) { loadCtx(); return h; }
    return SR.remindDue(today(), V.ctx.reports) && !V.R ? remindCard() + h : h; };

  function showErrs(scroll) { document.querySelectorAll(".sr [data-srf]").forEach(f => { const k = f.dataset.srf, p = $("sre-" + k); f.classList.toggle("bad", !!V.E[k]); if (p) { p.hidden = !V.E[k]; p.textContent = V.E[k] ? _t(V.E[k]) : ""; } });
    const a = $("sre-all"); if (a) { a.hidden = !V.msg; a.textContent = V.msg ? _t(V.msg) : ""; }
    if (scroll) { const b = document.querySelector(".sr [data-srf].bad"); if (b) { b.scrollIntoView({ block: "center", behavior: "smooth" }); const x = b.querySelector("input,select,textarea,button"); if (x) x.focus({ preventScroll: true }); } } }
  function go(s) { V.R.step = s; V.E = {}; V.msg = ""; save(); draw(); const c = document.querySelector(".sr"); if (c) c.scrollIntoView({ block: "start" }); }

  async function sendIt() { if (V.busy) return; const R = V.R, t = today(), bad = SR.firstBad(R, t);
    if (bad >= 0) { V.E = SR.check(R, bad, t); V.msg = bad === R.step ? "" : "أكمل الحقول الناقصة في هذه الخطوة"; if (bad !== R.step) { R.step = bad; save(); draw(); } showErrs(true); return; }
    V.busy = true; V.msg = ""; save(); redraw();
    try { const r = await rpc("portal_me_sreport", { p_s: S_, p: SR.payload(R) }); if (!r || !r.ok) throw new Error((r && r.msg) || "تعذّر الإرسال");
      SR.clearDraft(LS, comm()); V.R = null; V.busy = false; V.E = {}; FILES = []; V.ld = false; V.ctx = null;
      done(null, _t("وصل تقرير الخطبة"), _t("يراجعه المشرف في القسم، وتظهر ملاحظته هنا في «تقارير سابقة».")); }
    catch (x) { V.busy = false; V.msg = isNet(x) ? "تعذّر الاتصال. التقرير محفوظ مسودة على جهازك، أعد الإرسال عند عودة الشبكة." : (x.message || "تعذّر الإرسال"); redraw(); showErrs(false); } }

  document.addEventListener("click", ev => { const b = ev.target.closest("button"); if (!b || !b.closest("#app")) return; const D = b.dataset;
    if (D.srmode) { V.mode = D.srmode; return draw(); }
    if (D.srstart !== undefined) { if (tab !== "msg" || sub.msg !== "rep") { tab = "msg"; sub.msg = "rep"; } V.mode = "sr"; V.R = V.R || SR.loadDraft(LS, comm()) || SR.blank(today()); save(); return draw(); }
    if (D.srcopy) { const p = ((V.ctx && V.ctx.reports) || []).find(r => String(r.id) === D.srcopy); if (!p) return; V.R = SR.fromPrev(p, today()); V.E = {}; save(); return draw(); }
    if (!V.R || !b.closest(".sr")) return;
    if (D.srreset !== undefined) { if (D.sure !== "1") { D.sure = "1"; b.textContent = _t("اضغط للتأكيد: تُحذف المسودة"); return; } SR.clearDraft(LS, comm()); V.R = null; V.E = {}; V.msg = ""; FILES = []; return draw(); }
    if (D.srgo !== undefined) { const s = +D.srgo; if (s <= V.R.step) return go(s); for (let k = V.R.step; k < s; k++) { const E = SR.check(V.R, k, today()); if (Object.keys(E).length) { if (k !== V.R.step) go(k); V.E = E; return showErrs(true); } } return go(s); }
    if (D.srprev !== undefined) return go(V.R.step - 1);
    if (D.srnext !== undefined) { V.E = SR.check(V.R, V.R.step, today()); V.msg = ""; if (Object.keys(V.E).length) return showErrs(true); return go(V.R.step + 1); }
    if (D.srsend !== undefined) return sendIt();
    if (D.sradd) { V.R[D.sradd].push(""); save(); redraw(); const L = document.querySelectorAll('[data-srl="' + D.sradd + '"]'); if (L.length) L[L.length - 1].focus(); return; }
    if (D.srdel) { V.R[D.srdel].splice(+D.sri, 1); save(); return redraw(); }
    if (D.srset) { const k = D.srset; V.R[k] = V.R[k] === D.srv && k === "rec" ? "" : D.srv; if (V.E[k]) delete V.E[k]; save(); return redraw(); } });
  const onEdit = ev => { const t = ev.target; if (!V.R || !t.closest || !t.closest(".sr")) return;
    if (t.dataset.srl) { V.R[t.dataset.srl][+t.dataset.sri] = t.value; save(); return; }
    if (t.dataset.srmos !== undefined && ev.type === "change") { const v = t.value; if (v === "__new") Object.assign(V.R, { mnew: true, mosque: "", area: "", gov: "" });
      else { const m = mosques().find(x => x.name === v) || {}; Object.assign(V.R, { mnew: false, mosque: v, area: m.area || V.R.area, gov: SR.GOVS.includes(m.gov) ? m.gov : V.R.gov }); }
      delete V.E.mosque; save(); return redraw(); }
    const k = t.dataset.sr; if (!k) return; V.R[k] = k === "civil" ? SR.digits(t.value).slice(0, 12) : t.value; if (k === "civil" && t.value !== V.R[k]) t.value = V.R[k];
    if (V.E[k]) { const E = SR.check(V.R, V.R.step, today()); if (!E[k]) { delete V.E[k]; showErrs(false); } }
    save(); };
  document.addEventListener("input", onEdit); document.addEventListener("change", onEdit);
  document.addEventListener("pc-att", () => { if (V.R && FILES === V.R.files) save(); });
  addEventListener("online", () => { if (V.R && V.msg) { V.msg = ""; showErrs(false); } });
}
