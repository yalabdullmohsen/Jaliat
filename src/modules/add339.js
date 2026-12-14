/* ================= v350 (طلب يوسف 14/12/2026): إنجاز أبسط وأرتب =================
   1) القائمة الجانبية: مجموعة «الأكثر استخدامًا» في الأعلى (الطلبات، بوابة المنسقين، التصاريح، الأنشطة، وثيقة، الموافقات، خطب الجمعة)،
      والصفحات الثانوية تُخفى من القائمة (لا تُحذف؛ تبقى بالبحث والرابط المباشر، وتعود بحذف اسمها من NAV339_OFF).
   2) كتاب الطلب بصيغة كتبنا المرسلة لإدارة الإسناد: يبدأ «بالإشارة إلى الموضوع أعلاه»، ثم جدول (م، اسم الشيخ، البرنامج، المسجد، المنطقة،
      المحافظة، اليوم، الوقت)، ويُختم «وتفضلوا بقبول فائق الاحترام والتقدير،،،». وكتاب حجز القاعة بصيغة كتب الحجز.
      زرّا «نسخ نص الكتاب» و«نسخ الموضوع» في أعلى الطلب مباشرة: يُنسخ بتنسيقه (جدول) فيُلصق في وثيقة.
   3) «طباعة الطلب»: ورقة A4 رسمية بخط عربي سليم (لا تباعد حروف ولا انعكاس).
   4) حجز القاعة: زر «تم استلام الطلب وجاري عمل اللازم» بجانب «تأكيد الحجز» و«اعتذار»؛ يصل المنسق الرد، ثم يُؤكَّد الحجز أو يُعتذر عنه. */

/* ---- 1) القائمة الجانبية ---- */
const NAV339_TOP = ["home", "inbox", "portal", "permits", "acts", "watheqa", "docs", "khatibs"];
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
  NAV339_TOP.forEach(k => { const b = box.querySelector(`[data-nav="${k}"]`); if (b) box.appendChild(b); });
  /* المجموعات التي فرغت بعد النقل تُخفى */
  nav.querySelectorAll(".ng:not(.ng339)").forEach(x => { const body = x.querySelector(".ng-b"); if (!body) return;
    const vis = [...body.querySelectorAll("[data-nav]")].some(b => !b.hidden && getComputedStyle(b).display !== "none"); x.classList.toggle("ng339-empty", !vis); });
}
hookOn("afterRender:chain", function(){ try { nav339(); } catch (e) { logErr("add339:nav", e); } }, "add339:nav");

/* ---- 2) كتاب الطلب بصيغة كتب الإسناد ---- */
const LT339 = { kind:"جديد" };
const ISNAD_TO = "السيد الفاضل مدير إدارة الإسناد المحترم";
const lt339Comm = c => commBase(String(c || "").replace(/^الجالية\s*/, ""));
const lt339St = { th:"border:1px solid #1d4d3a;padding:6px 8px;background:#1d4d3a;color:#fff;font-weight:700;text-align:center",
  td:"border:1px solid #9bb5a8;padding:6px 8px;text-align:center", tz:"border:1px solid #9bb5a8;padding:6px 8px;text-align:center;background:#f1f6f3" };
function lt339Table(head, rows){
  return `<table dir="rtl" style="border-collapse:collapse;width:100%;font-size:13pt;margin:8px 0 14px"><thead><tr>${head.map(h => `<th style="${lt339St.th}">${esc(h)}</th>`).join("")}</tr></thead><tbody>${
    rows.map((r, i) => `<tr>${r.map(c => `<td style="${i % 2 ? lt339St.tz : lt339St.td}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`; }
const LT339_WRAP = b => `<div dir="rtl" style="font-family:'Traditional Arabic','Simplified Arabic',Arial;font-size:16pt;line-height:1.9;color:#111">${b}</div>`;
const LT339_END = `<p style="margin:14px 0 0">وتفضلوا بقبول فائق الاحترام والتقدير،،،</p>`;
function lt339People(acts){ const P = [...new Set(acts.map(a => String(a.people || "").trim()).filter(Boolean))]; return P.length === 1 ? P[0] : ""; }
letterHTML = function(L, gov, acts){
  acts = acts || []; const comm = lt339Comm(L.comm), renew = LT339.kind === "تجديد";
  const types = [...new Set(acts.map(a => a.type).filter(Boolean))].join(" و") || "الأنشطة الدينية";
  const mos = [...new Set(acts.map(a => mosBy[a.mosque]?.name || a.mosRaw || a.mosque || "").filter(Boolean))];
  const area = mos.length === 1 ? (mosBy[acts[0].mosque]?.area || "") : "";
  const place = mos.length === 1 ? `في مسجد ${String(mos[0]).replace(/^مسجد\s+/, "")}${area ? ` بمنطقة ${area}` : ""} بمحافظة ${gov}` : `في مساجد محافظة ${gov}`;
  let dur = "لمدة 6 أشهر"; if (L.start) { const end = L.end && L.end <= addMonths(L.start, 6) ? L.end : addMonths(L.start, 6); dur = `من ${fmt(L.start)}م إلى ${fmt(end)}م`; }
  const ppl = lt339People(acts);
  const rows = acts.map((a, i) => { const m = mosBy[a.mosque];
    return [String(i + 1), a.lect || "—", a.title ? `${a.type || ""}: ${a.title}` : (a.type || ""), m ? `مسجد ${String(m.name).replace(/^مسجد\s+/, "")}` : a.mosRaw || a.mosque || "—",
      m?.area || "", a.gov || m?.gov || gov || "", a.daily ? "يوميًا" : (a.days || []).map(d => DAYS[d]).join("، "), a.time || ""]; });
  return LT339_WRAP(`<p style="margin:0 0 8px">بالإشارة إلى الموضوع أعلاه، يرجى التكرم بالموافقة على ${renew ? "تجديد" : "إقامة"} ${esc(types)} للجالية ${esc(comm)} ${esc(place)}، ${esc(dur)}، تحت إشراف مراقبة الجاليات والتعريف بالإسلام، وفقاً للجدول الآتي${ppl ? `، علماً بأن عدد الحضور التقريبي ${esc(ppl)} شخصاً` : ""}:</p>`
    + lt339Table(["م", "اسم الشيخ", "البرنامج", "المسجد", "المنطقة", "المحافظة", "اليوم", "الوقت"], rows) + LT339_END);
};
function lt339Subj(L, gov, acts){ const types = [...new Set((acts || []).map(a => a.type).filter(Boolean))].join(" و") || "الأنشطة الدينية";
  return `${LT339.kind === "تجديد" ? "طلب تجديد" : "طلب الموافقة على إقامة"} ${types} للجالية ${lt339Comm(L.comm)} في محافظة ${gov}`; }
function lt339Groups(){ const L = letterData("req"); if (!L || !L.acts.length) return [];
  const by = {}; L.acts.forEach(a => { const g = a.gov || mosBy[a.mosque]?.gov || "غير محددة"; (by[g] = by[g] || []).push(a); });
  return Object.entries(by).map(([g, A]) => ({ g, to:ISNAD_TO, subj:lt339Subj(L, g, A), html:letterHTML(L, g, A) })); }
/* مسودة كتاب وثيقة (الشاشة القائمة): المرسل إليه والموضوع بصيغة الإسناد */
const _letterOpen339 = letterOpen;
letterOpen = function(src){ const r = src === "req" ? S.reqs.find(x => x.id === S.form?.id) : null; LT339.kind = r?.data?.kind || "جديد";
  const out = _letterOpen339(src); const L = letterData(src);
  if (S.letters && L) S.letters.forEach((x, i) => { const A = L.acts.filter(a => (a.gov || mosBy[a.mosque]?.gov || "غير محددة") === x.g); x.to = ISNAD_TO; x.subj = lt339Subj(L, x.g, A);
    const el = document.querySelectorAll(".drawer-b .lt")[i]; if (el) { const h = el.querySelector(".lt-h b"); if (h) h.textContent = x.to; const s = el.querySelector(".lt-m span"); if (s) s.innerHTML = `<b>الموضوع:</b> ${esc(x.subj)}`; } });
  return out; };
/* كتاب حجز القاعة */
function lt339Hall(r){ const h = r.data?.hall || {}, comm = lt339Comm(r.data?.comm), day = h.day ? DAYS[new Date(h.day + "T12:00:00").getDay()] : "";
  const html = LT339_WRAP(`<p style="margin:0 0 8px">بالإشارة إلى الموضوع أعلاه، يرجى التكرم بالموافقة والإيعاز لمن يلزم نحو حجز ${esc(h.name || "القاعة")}، وذلك لإقامة ${esc(h.title || h.type || "نشاط ديني")}${h.type && h.title && h.type !== h.title ? ` (${esc(h.type)})` : ""} للجالية ${esc(comm)}، وذلك حسب البيان التالي:</p>`
    + lt339Table(["م", "اليوم", "التاريخ", "الوقت", "عدد الحضور"], [["1", day, h.day ? fmt(h.day) : "", h.from ? `من الساعة ${t12(h.from)} حتى الساعة ${t12(h.to)}` : "", String(h.people || "")]]) + LT339_END);
  return [{ g:"", to:"", subj:`طلب حجز ${h.name || "قاعة"} للجالية ${comm}`, html }]; }
function lt339For(r){ const k = r?.data?.kind || "جديد"; if (k === "حجز قاعة") return lt339Hall(r);
  if (!["جديد", "تجديد", "نشاط غير مسجل"].includes(k)) return []; LT339.kind = k; return lt339Groups(); }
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
    <table class="kv">${row("نوع الطلب", k)}${row("الجالية", lt339Comm(d.comm))}${row("المنسق", d.coord)}${row("الهاتف", d.phone)}${row("الجهة المنظمة", d.org)}${row("تاريخ الطلب", d.date ? fmt(d.date) : "")}${row("الحالة", r.status)}${row("الموضوع", d.subj)}</table>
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

/* ---- 4) حجز القاعة: تم الاستلام وجاري عمل اللازم ---- */
const _hallBlock339 = hallBlock;
hallBlock = function(r){ let h = _hallBlock339(r); /* v351: الاستلام صار في «مسار الطلب» أعلى الطلب (add340)، فلا زر مكرر هنا */ return h;
  return h.replace(/(<button type="button" class="btn btn-ok" data-hlok=)/, `<button type="button" class="btn" data-hlack="${esc(r.id)}">تم استلام الطلب وجاري عمل اللازم</button>$1`); };
async function hall339Ack(id){ const r = S.reqs.find(x => x.id === id); if (!r) return; const now = new Date().toISOString();
  const data = { ...r.data, reply:"تم استلام طلبكم، وجاري عمل اللازم لحجز القاعة. سيصلكم تأكيد الحجز أو الاعتذار.", ack:r.data?.ack || { at:now, by:S.me.id, via:"hall" }, ack339:{ at:now, by:S.me.id } };
  const { error } = await sb.from("requests").update({ data, status:"قيد المراجعة", updated_at:now }).eq("id", r.id); if (error) return writeFail(error);
  Object.assign(r, { data, status:"قيد المراجعة" }); toast("✓ وصل المنسق: تم استلام الطلب وجاري عمل اللازم"); reqForm(r.id); render(); }

document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-lt339],[data-hlack]"); if (!t) return;
  if (t.dataset.hlack) { t.disabled = true; return hall339Ack(t.dataset.hlack); }
  const r = S.reqs.find(x => x.id === S.form?.id); if (!r) return; const m = t.dataset.lt339;
  if (m === "print") return rq339Print(r);
  const L = lt339For(r); if (!L.length) return toast("لا توجد أنشطة في الطلب");
  if (m === "subj") { const ok = await cpCopy(L.map(x => x.subj).join("\n")); return toast(ok ? "نُسخ الموضوع" : "تعذّر النسخ"); }
  if (L.length > 1) return letterOpen("req"); /* أكثر من محافظة: كتاب لكل محافظة في شاشة المسودة */
  return lt339Copy(L[0].html, lt339Plain(L[0].html)); });
