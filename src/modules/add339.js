/* ================= v350 (طلب يوسف 14/12/2026): إنجاز أبسط وأرتب =================
   1) القائمة الجانبية: مجموعة «الأكثر استخدامًا» في الأعلى (المهام، الطلبات، بوابة المنسقين، التصاريح، الأنشطة، وثيقة، الموافقات، خطب الجمعة)،
      والصفحات الثانوية تُخفى من القائمة (لا تُحذف؛ تبقى بالبحث والرابط المباشر، وتعود بحذف اسمها من NAV339_OFF).
   2) كتاب الطلب بصيغة كتبنا المرسلة لإدارة الإسناد: يبدأ «بالإشارة إلى الموضوع أعلاه»، ثم جدول (م، اسم الشيخ، البرنامج، المسجد، المنطقة،
      المحافظة، اليوم، الوقت)، ويُختم «وتفضلوا بقبول فائق الاحترام والتقدير،،،». وكتاب حجز القاعة بصيغة كتب الحجز.
      زرّا «نسخ نص الكتاب» و«نسخ الموضوع» في أعلى الطلب مباشرة: يُنسخ بتنسيقه (جدول) فيُلصق في وثيقة.
   3) «طباعة الطلب»: ورقة A4 رسمية بخط عربي سليم (لا تباعد حروف ولا انعكاس).
   (الاستلام صار في «مسار الطلب» أعلى كل طلب، add340.) */

/* ---- 1) القائمة الجانبية ---- */
const NAV339_TOP = ["home", "tasks", "inbox", "portal", "watheqa", "docs", "permits", "acts", "khatibs"];
const NAV339_OFF = ["aihub", "notes", "mine", "changes", "rbuild", "odsave", "lmap", "questions", "chat", "coordeval", "staffday", "freq"];
function nav339(){
  const nav = $("#nav"); if (!nav) return;
  NAV339_OFF.forEach(k => nav.querySelectorAll(`[data-nav="${k}"]`).forEach(b => { b.hidden = true; b.classList.add("nv339-off"); }));
  let g = nav.querySelector(".ng339");
  if (g) g.classList.remove("n230-off");
  if (!g) {
    g = document.createElement("div"); g.className = "ng ng339";
    g.innerHTML = `<div class="sep ng339-h"><span>الأكثر استخدامًا</span></div><div class="ng-b ng339-b"></div>`;
    const q = nav.querySelector(".nav-q"); if (q) q.after(g); else nav.prepend(g);
  }
  g.classList.remove("n230-off");
  const box = g.querySelector(".ng339-b");
  NAV339_TOP.forEach(k => { const b = nav.querySelector(`[data-nav="${k}"]:not(.ng339-b *)`); if (b && !box.querySelector(`[data-nav="${k}"]`)) { b.hidden = false; b.style.order = ""; box.appendChild(b); } });
  /* الترتيب ثابت كما في NAV339_TOP */
  const want = NAV339_TOP.map(k => box.querySelector(`[data-nav="${k}"]`)).filter(Boolean), have = [...box.querySelectorAll(":scope > [data-nav]")].filter(b => want.includes(b));
  if (want.some((b, i) => have[i] !== b)) want.forEach(b => box.appendChild(b));
  /* المجموعات التي فرغت بعد النقل تُخفى */
  nav.querySelectorAll(".ng:not(.ng339)").forEach(x => { const body = x.querySelector(".ng-b"); if (body) x.classList.toggle("ng339-empty", ![...body.querySelectorAll("[data-nav]")].some(navShown)); });
}
hookOn("afterRender:chain", function(){ try { nav339(); } catch (e) { logErr("add339:nav", e); } }, "add339:nav");

/* ---- 2) كتاب الطلب بصيغة كتب الإسناد ---- */
const LT339 = { kind:"جديد" };
const ISNAD_TO = "السيد الفاضل مدير إدارة الإسناد المحترم";
const lt339Comm = c => commBase(String(c || "").replace(/^الجالية\s*/, ""));
/* v386 (طلب يوسف 16/12/2026): صيغة واحدة لكل كتاب يُنسخ، كالكتاب المرسل في وثيقة: يبدأ «السلام عليكم ورحمة الله وبركاته»، ثم المتن، ثم الجدول
   (رأس وعمود الرقم أخضر غامق، واسم الشيخ عريض، وصفوف أبيض ثم أخضر باهت)، ثم الخاتمة عريضة في الوسط. أنماط inline لأن محرر وثيقة يحتفظ بها، بخط القاهرة. */
/* خط الكتب «القاهرة» (طلب يوسف 16/12/2026)، على كل عنصر لأن محرر وثيقة قد يحذف الغلاف */
const LT339_F = "font-family:Cairo,'Segoe UI',Tahoma,Arial,sans-serif";
const LT339_G = LT339_F + ";background:#1d4d3a;color:#ffffff;font-weight:bold;text-align:center;border:1px solid #0f2a1f;";
const lt339St = { th:LT339_G + "padding:9px 4px", no:LT339_G + "padding:7px 4px", td:LT339_F + ";background:#ffffff;color:#0f2a1f;padding:7px 4px;text-align:center;border:1px solid #0f2a1f", tz:LT339_F + ";background:#dfe9e3;color:#0f2a1f;padding:7px 4px;text-align:center;border:1px solid #0f2a1f" };
/* bold: رقم العمود العريض (اسم الشيخ)، وعمود «م» أخضر دائمًا */
function lt339Table(head, rows, bold = 1){
  return `<table dir="rtl" style="width:100%;border-collapse:collapse;border:1px solid #0f2a1f"><thead><tr>${head.map(h => `<th style="${lt339St.th}">${esc(h)}</th>`).join("")}</tr></thead><tbody>${
    rows.map((r, i) => `<tr>${r.map((c, k) => `<td style="${esc((k === 0 ? lt339St.no : i % 2 ? lt339St.tz : lt339St.td) + (k === bold ? ";font-weight:bold" : ""))}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`; }
const LT339_HI = `<p dir="rtl" style="${LT339_F};text-align:right">السلام عليكم ورحمة الله وبركاته،،،</p><p dir="rtl"><br></p>`;
const LT339_WRAP = b => `<div dir="rtl" style="${LT339_F};text-align:right">${LT339_HI}${b}</div>`;
const LT339_END = `<p dir="rtl" style="${LT339_F};text-align:center"><strong>وتفضلوا بقبول فائق الاحترام والتقدير،،،</strong></p>`;
/* الحضور: ما كتبه المنسق إن اتفقت الأنشطة عليه، وإلا العبارة المعتمدة في كتب القسم */
function lt339People(acts){ const P = [...new Set(acts.map(a => String(a.people || "").trim()).filter(Boolean))], p = P.length === 1 ? P[0] : "من 20 إلى 50"; return /^\d+\s*(إلى|-)\s*\d+$/.test(p) ? "من " + p.replace("-", "إلى") : p; }
const lt339Mos = n => String(n || "").replace(/^مسجد\s+/, "") || "—";
const lt339Types = acts => [...new Set((acts || []).map(a => a.type).filter(Boolean))].join(" و") || "الأنشطة الدينية";
letterHTML = function(L, gov, acts){
  acts = acts || []; const comm = lt339Comm(L.comm), renew = !!L.renewOf || LT339.kind === "تجديد";
  let dur = "وذلك لمدة 6 أشهر"; if (L.start) { const max = addDays(addMonths(L.start, 6), -1), end = L.end && L.end <= max ? L.end : max; dur = `وذلك من ${fmt(L.start)} م إلى ${fmt(end)} م`; }
  const old = L.renewOf ? `، تجديداً للموافقة رقم ${L.renewOf}${L.renewEnd ? ` المنتهية في ${fmt(L.renewEnd)} م` : ""}` : "";
  const rows = acts.map((a, i) => { const m = mosBy[a.mosque];
    return [String(i + 1), a.lect || "—", a.type || "", lt339Mos(m?.name || a.mosRaw || a.mosName || a.mosque), m?.area || a.area || "", a.gov || m?.gov || gov || "", a.daily ? "يوميًا" : (a.days || []).map(d => DAYS[d]).join("، "), a.time || ""]; });
  return LT339_WRAP(`<p dir="rtl" style="${LT339_F};text-align:right">${esc(`بالإشارة إلى الموضوع أعلاه، يرجى التكرم بالموافقة على ${renew ? "تجديد إقامة" : "إقامة"} ${lt339Types(acts)} للجالية ${comm} في مساجد محافظة ${gov}، ${dur}${old}، تحت إشراف مراقبة الجاليات والتعريف بالإسلام، وفقاً للجدول الآتي، علماً بأن عدد الحضور التقريبي ${lt339People(acts)} شخصاً:`)}</p>`
    + lt339Table(["م", "اسم الشيخ", "البرنامج", "المسجد", "المنطقة", "المحافظة", "اليوم", "الوقت"], rows) + LT339_END);
};
function lt339Subj(L, gov, acts){ return `${L.renewOf || LT339.kind === "تجديد" ? "طلب تجديد الموافقة على إقامة" : "طلب الموافقة على إقامة"} ${lt339Types(acts)}، الجالية ${lt339Comm(L.comm)}، محافظة ${gov}${L.renewOf ? ` (تجديد ${L.renewOf})` : ""}`; }
/* بيانات الكتاب من الطلب المحفوظ نفسه (بلا نموذج مفتوح). التجديد: المدة الجديدة من الموافقة السابقة، وأنشطتها إن لم يكتبها المنسق */
function lt339Data(r){ const d = r.data || {}, L = { comm:d.comm || "", coord:d.coord || "", org:d.org || "", start:d.start || "", end:d.end || "", acts:(d.acts || []).map(a => ({ ...a, comm:d.comm })) }; return lt339Renew(r, L); }
function lt339Renew(r, L){ if (r?.data?.kind !== "تجديد" || !r.data.renew_of) return L; const x = rnDates(r.data.renew_of); if (!x) return L;
  const acts = L.acts.length ? L.acts : S.E.filter(e => e.doc === r.data.renew_of && !["ملغى", "مكتمل"].includes(e.status)).map(e => ({ ...e, mosRaw:e.mosName || "" }));
  return { ...L, start:L.start || x.start, end:L.end || x.end, acts, renewOf:r.data.renew_of, renewEnd:x.d.end || "" }; }
function lt339Groups(r, L0){ const L = L0 || lt339Renew(r, letterData("req")); if (!L || !L.acts.length) return [];
  const by = {}; L.acts.forEach(a => { const g = a.gov || mosBy[a.mosque]?.gov || "غير محددة"; (by[g] = by[g] || []).push(a); });
  return Object.entries(by).map(([g, A]) => ({ g, to:ISNAD_TO, subj:lt339Subj(L, g, A), html:letterHTML(L, g, A) })); }
/* مسودة كتاب وثيقة (الشاشة القائمة): المرسل إليه والموضوع بصيغة الإسناد */
function letterOpen(src){ const r = src === "req" ? S.reqs.find(x => x.id === S.form?.id) : null; LT339.kind = String(src).startsWith("renew:") ? "تجديد" : r?.data?.kind || "جديد";
  const out = letterOpen99(src); const L = src === "req" ? lt339Renew(r, letterData(src)) : letterData(src);
  if (S.letters && L) S.letters.forEach((x, i) => { const A = L.acts.filter(a => (a.gov || mosBy[a.mosque]?.gov || "غير محددة") === x.g); x.to = ISNAD_TO; x.subj = lt339Subj(L, x.g, A); x.html = letterHTML(L, x.g, A);
    const el = document.querySelectorAll(".drawer-b .lt")[i]; if (el) { const h = el.querySelector(".lt-h b"); if (h) h.textContent = x.to; const s = el.querySelector(".lt-m span"); if (s) s.innerHTML = `<b>الموضوع:</b> ${esc(x.subj)}`; const bx = el.querySelector(".lt-b"); if (bx) bx.innerHTML = x.html; } });
  return out; }
/* كتاب حجز القاعة */
function lt339Hall(r){ const h = r.data?.hall || {}, comm = lt339Comm(r.data?.comm), day = h.day ? DAYS[new Date(h.day + "T12:00:00").getDay()] : "";
  const what = `${h.title || h.type || "نشاط ديني"}${h.type && h.title && h.type !== h.title ? ` (${h.type})` : ""}`;
  const html = LT339_WRAP(`<p dir="rtl" style="${LT339_F};text-align:right">${esc(`بالإشارة إلى الموضوع أعلاه، يرجى التكرم بالموافقة والإيعاز لمن يلزم نحو حجز ${h.name || "القاعة"}، وذلك لإقامة ${what} للجالية ${comm}، تحت إشراف مراقبة الجاليات والتعريف بالإسلام، وفقاً للجدول الآتي${h.people ? `، علماً بأن عدد الحضور التقريبي ${h.people} شخصاً` : ""}:`)}</p>`
    + lt339Table(["م", "المكان", "البرنامج", "التاريخ", "اليوم", "الوقت", "عدد الحضور"], [["1", h.name || "القاعة", h.type || h.title || "", h.day ? fmt(h.day) : "", day, h.from ? `من ${t12(h.from)} إلى ${t12(h.to)}` : "", String(h.people || "")]]) + LT339_END);
  return [{ g:"", to:"", subj:`طلب حجز ${h.name || "قاعة"} للجالية ${comm}`, html }]; }
function lt339For(r, L){ const k = r?.data?.kind || "جديد"; if (k === "حجز قاعة") return lt339Hall(r);
  if (!["جديد", "تجديد", "نشاط غير مسجل"].includes(k)) return []; LT339.kind = k; return lt339Groups(r, L); }
async function lt339Copy(html, text){ const ok = await copyRich(html, text); toast(ok ? "نُسخ نص الكتاب بتنسيقه، الصقه في وثيقة" : "تعذّر النسخ"); }
const lt339Plain = html => { const t = document.createElement("div"); t.style.cssText = "position:fixed;left:-10000px;top:0;width:800px"; t.innerHTML = html; document.body.appendChild(t); const x = t.innerText; t.remove(); return x; };

/* ---- 3) طباعة الطلب ---- */
function rq339Print(r){ const d = r.data || {}, k = d.kind || "جديد", h = d.hall || {};
  const row = (a, b) => b ? `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>` : "";
  const acts = (S.form?.id === r.id ? S.rqActs : d.acts) || [];
  const at = acts.length ? `<h2>الأنشطة المطلوبة</h2><table class="t"><thead><tr><th>م</th><th>النوع</th><th>العنوان</th><th>المسجد</th><th>المحافظة</th><th>اليوم</th><th>الوقت</th><th>المحاضر</th><th>الحضور</th></tr></thead><tbody>${
    acts.map((a, i) => { const m = mosBy[a.mosque]; return `<tr><td>${i + 1}</td><td>${esc(a.type || "")}</td><td>${esc(a.title || "")}</td><td>${esc(m?.name || a.mosRaw || a.mosque || "")}</td><td>${esc(a.gov || m?.gov || "")}</td><td>${esc(a.daily ? "يوميًا" : (a.days || []).map(x => DAYS[x]).join("، "))}</td><td>${esc(a.time || "")}</td><td>${esc(a.lect || "")}</td><td>${esc(a.people || "")}</td></tr>`; }).join("")}</tbody></table>` : "";
  const hall = k === "حجز قاعة" ? `<h2>تفاصيل الحجز</h2><table class="kv">${row("القاعة", h.name)}${row("النشاط", [h.title, h.type].filter(Boolean).join("، "))}${row("التاريخ", h.day ? fmt(h.day) : "")}${row("الوقت", h.from ? `من ${t12(h.from)} إلى ${t12(h.to)}` : "")}${row("الحضور المتوقع", String(h.people || ""))}</table>` : "";
  const logo = new URL("brand/kw-logo.png", location.href).href;
  const w = window.open("", "_blank"); if (!w) return toast("اسمح بالنوافذ المنبثقة للطباعة");
  w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>طلب منسق ${esc(String(r.no || ""))}</title><${"st" + "yle"}>
    @page{size:A4;margin:14mm}*{box-sizing:border-box;letter-spacing:0!important;word-spacing:normal}
    body{font-family:"Simplified Arabic","Traditional Arabic","IBM Plex Sans Arabic",Tahoma,Arial,sans-serif;color:#111;font-size:13pt;line-height:1.8;direction:rtl;unicode-bidi:isolate;margin:0}
    .hd{display:flex;align-items:center;gap:14px;border-bottom:2px solid #1d4d3a;padding-bottom:10px;margin-bottom:14px}.hd img{width:64px;height:64px;object-fit:contain}
    .hd div{display:flex;flex-direction:column;line-height:1.5}.hd b{font-size:14pt}.hd span{font-size:11pt;color:#333}
    h1{font-size:17pt;margin:6px 0 12px;text-align:center}h2{font-size:13.5pt;margin:16px 0 6px;color:#1d4d3a}
    table{border-collapse:collapse;width:100%}.kv th{width:28%;background:#f1f6f3;text-align:start;font-weight:700}.kv th,.kv td{border:1px solid #9bb5a8;padding:6px 9px}
    .t{font-size:11pt}.t th{background:#1d4d3a;color:#fff;border:1px solid #1d4d3a;padding:5px}.t td{border:1px solid #9bb5a8;padding:5px;text-align:center}
    .ft{margin-top:22px;font-size:10pt;color:#555;text-align:center}</${"st" + "yle"}></head><body>
    <div class="hd"><img src="${esc(logo)}" alt=""><div><b>وزارة الشؤون الإسلامية</b><span>إدارة العلاقات الخارجية</span><span>قسم الجاليات ورعاية المهتدين وطلبة البعوث</span></div></div>
    <h1>طلب منسق${r.no ? ` رقم ط-${esc(String(r.no))}` : ""}</h1>
    <table class="kv">${row("نوع الطلب", k)}${row("الجالية", lt339Comm(d.comm))}${row("المنسق", d.coord)}${row("الهاتف", d.phone)}${row("الجهة المنظمة", d.org)}${row("وقت الطلب", rqAt(r))}${row("الحالة", r.status)}${row("الموضوع", d.subj)}</table>
    ${hall}${at}${d.notes ? `<h2>ملاحظات</h2><p>${esc(d.notes)}</p>` : ""}${d.reply ? `<h2>رد القسم</h2><p>${esc(d.reply)}</p>` : ""}
    <p class="ft">طُبع من نظام إنجاز في ${esc(fmt(TODAY))}</p>
</body></html>`);
  w.document.close(); w.onload = () => setTimeout(() => w.print(), 250); if (w.document.readyState === "complete") setTimeout(() => w.print(), 400); }

/* ---- أزرار أعلى الطلب ---- */
const _reqForm339 = reqForm;
reqForm = async function(id){ await _reqForm339(id); const r = S.reqs.find(x => x.id === id); if (!r || S.form?.id !== id) return;
  const b = $(".drawer-b"); if (!b || b.querySelector(".rq339")) return; const k = r.data?.kind || "جديد";
  const canLetter = ["جديد", "تجديد", "نشاط غير مسجل", "حجز قاعة"].includes(k);
  b.insertAdjacentHTML("afterbegin", `<div class="rq339">${canLetter ? `<button type="button" class="btn btn-primary" data-lt339="copy">${icon("i-doc")} نسخ نص الكتاب</button><button type="button" class="btn" data-lt339="subj">نسخ الموضوع</button>` : ""}</div>`); if (!canLetter) b.querySelector(".rq339")?.remove();
  /* زر الطباعة القديم (صورة html2canvas تفصل الحروف العربية) صار يفتح ورقة الطباعة الجديدة */
  const pb = $(".drawer-f [data-rqpdf]"); if (pb) pb.innerHTML = `${icon("i-doc")} طباعة / PDF`; };
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rqpdf]"); if (!t) return; ev.preventDefault(); ev.stopImmediatePropagation();
  const r = S.reqs.find(x => String(x.id) === String(t.dataset.rqpdf)); if (r) rq339Print(r); }, true);

document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-lt339]"); if (!t) return;
  const r = S.reqs.find(x => x.id === S.form?.id); if (!r) return; const m = t.dataset.lt339;
  const L = lt339For(r); if (!L.length) return toast("لا توجد أنشطة في الطلب");
  if (m === "subj") { const ok = await cpCopy(L.map(x => x.subj).join("\n")); return toast(ok ? "نُسخ الموضوع" : "تعذّر النسخ"); }
  if (L.length > 1) return letterOpen("req"); /* أكثر من محافظة: كتاب لكل محافظة في شاشة المسودة */
  return lt339Copy(L[0].html, lt339Plain(L[0].html)); });
