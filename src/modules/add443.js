/* add443 (21/12/2026، طلب يوسف): ربط الموافقة بكتابها، وإصدار التصريح من «المعاملات المؤكدة».
   1) كتابنا الذي وصله رد موافقة واضح (كتاب فرعي مصنّف موافقة ومربوط به في وثيقة) ولم يُسجَّل في «الموافقات» بعد:
      نموذج التصريح يأخذ مدته منه مؤقتًا (6 أشهر من تاريخ الرد، أو من اليوم التالي لنهاية الموافقة التي يجدّدها)،
      ويُسجَّل في «الموافقات» عند إصدار أول تصريح له فقط (قرار الموظف، لا تسجيل آلي).
   2) كل معاملة مؤكدة تُظهر كتابها وحالة موافقته، وزر «إصدار التصريح» يفتح النموذج معبّأً عند وصول الموافقة. */
const RN443 = /تجديد[^0-9]{0,40}(\d{4}\s*[-ـ–]\s*\d{4})/;
const ok443 = w => wqKids(w).filter(k => k.approval).sort((a, b) => wqDate(b).localeCompare(wqDate(a)))[0] || null;
/* موافقة كتابنا كما وصلت: { w: كتابنا، k: الرد، ren: رقم الموافقة التي يجددها، doc: بياناتها للتسجيل } */
function appr443(w){ const top = w ? (wqParent(w) || w) : null; if (!top) return null; const k = ok443(top); if (!k) return null;
  const ren = pNo(((`${top.subj || ""} ${top.body || ""}`).match(RN443) || [])[1]), old = ren ? docBy[ren] : null;
  const start = old?.end ? addDays(old.end, 1) : wqDate(k), comm = old?.comm || S.E.find(e => e.doc === ren)?.comm || "";
  return { w:top, k, ren, doc:{ no:top.no, date:wqDate(k), subj:`موافقة ${permitTopic(top.subj) || "درس ديني"}${comm ? "، " + commBase(comm) : ""}`, comm, start, end:addDays(addMonths(start, 6), -1), notes:`رد ${k.no}${ren ? "، تجديد " + ren : ""}` } }; }
const _pFind443 = pFind;
pFind = function(v){ const w = S.wq.find(x => x.no === pNo(v)), a = appr443(w);
  if (a && !docBy[a.w.no]) { docBy[a.w.no] = a.doc; if (S.form) S.form.newDoc = a.doc; }   // مؤقت: derive() يعيد بناء docBy من «الموافقات»
  return _pFind443.apply(this, arguments); };
const _permitIssue443 = permitIssue;
permitIssue = async function(){ const nd = S.form?.newDoc, n0 = S.permits.length, r = await _permitIssue443.apply(this, arguments);
  if (nd && S.permits.length > n0 && !S.docs.some(d => d.no === nd.no)) { const L = [...S.docs, nd];
    try { await T.ref("docs", L); S.docs = L; derive(); toast(`سُجّلت الموافقة ${nd.no} في «الموافقات»`); } catch (e) { writeFail(e); } }
  return r; };

/* كتاب المعاملة المؤكدة: رقم الكتاب المسجّل في الطلب، أو كتاب التجديد الذي يذكر الموافقة القديمة */
function sent443Letter(key, r){ const out = w => w.dir === "out" && !wqParent(w);
  if (r?.data?.doc) return S.wq.find(w => w.no === pNo(r.data.doc)) || null;
  const old = key?.startsWith("doc:") ? key.slice(4) : r?.data?.renew_of || "";
  if (old) return S.wq.filter(w => out(w) && pNo(((`${w.subj || ""} ${w.body || ""}`).match(RN443) || [])[1]) === old).sort((a, b) => wqDate(b).localeCompare(wqDate(a)))[0] || null;
  const a = (r?.data?.acts || [])[0], nm = String(a?.lect || "").trim(), mo = String(a?.mosRaw || mosBy[a?.mosque]?.name || "").trim(), since = String(r?.created_at || "").slice(0, 10);
  if (!nm || !mo) return null;
  return S.wq.filter(w => out(w) && wqDate(w) >= since && (w.body || "").includes(nm) && (w.body || "").includes(mo)).sort((a, b) => wqDate(a).localeCompare(wqDate(b)))[0] || null; }
function sent443Cell(key, r){ const w = sent443Letter(key, r); if (!w) return `<span class="s">لم يُربط بكتاب بعد</span>`;
  const k = ok443(w), done = S.permits.some(p => !p.revoked && p.data?.book?.no === w.no);
  return `<div class="snt443"><span>كتابنا <bdi dir="ltr" class="num">${esc(w.no)}</bdi></span>${k ? `<span class="chip ok">وصلت الموافقة</span><span class="s">الرد <bdi dir="ltr">${esc(k.no)}</bdi></span>` : `<span class="chip warn">بانتظار الموافقة</span>`}`
    + (k && canPermit() ? `<button type="button" class="btn ${done ? "btn-ghost" : "btn-primary"}" data-sent443="${esc(w.no)}">${done ? "تصريح آخر" : "إصدار التصريح"}</button>` : "") + `</div>`; }
document.addEventListener("click", ev => { const b = ev.target.closest("[data-sent443]"); if (!b) return; ev.preventDefault();
  permitForm({}); const x = $("#p-act"); if (!x) return; x.value = b.dataset.sent443; pFind(x.value); });
