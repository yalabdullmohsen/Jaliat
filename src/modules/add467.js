/* ================= v828 (أمر يوسف 29/12/2026): «تعديل الطلب» =================
   الموظف يصحّح ما أخطأ فيه المنسق: خانات الطلب نفسها بحسب نوعه، من القائمة أو من داخل الطلب.
   الحفظ والشروط والسجل في القاعدة (req_fix): ما تغيّر يُكتب في سجل المعاملة باسم الموظف، ولا تتغير حالة الطلب ولا يصل إشعار. */
const RF_K = ["جديد", "تجديد", "نشاط غير مسجل", "حجز قاعة", "استبدال خطيب"], RF_PEOPLE = ["أقل من 20", "من 20 إلى 50", "من 50 إلى 100", "أكثر من 100"], RF_WHY = ["سفر", "مرض", "اعتذار"], RF_HALL = ["محاضرة", "دورة", "ندوة", "حفل", "اجتماع", "مسابقة", "أخرى"];   /* كما في portal_me_hall */
const rfCan = r => !!S.canWrite && !!r && !r.rn && !r.wl && r.data?.src === "portal" && rq5Open(r) && (RF_K.includes(rqKind(r)) || (rqKind(r) === "تعديل" && r.data.edit?.ed === "edit"));
const rfBtn = r => rfCan(r) ? `<button type="button" class="btn" data-rfopen="${esc(r.id)}">تعديل الطلب</button>` : "", rfRowBtn = r => rfCan(r) ? `<button type="button" class="btn btn-ghost rk-ed" data-rfopen="${esc(r.id)}">تعديل</button>` : "";
const rfMosLabel = m => `${m.name}، ${m.area}`, rfKey = s => norm(String(s || "").replace(/^\s*مسجد\s+/, "").replace(/\s+/g, " ").trim());
/* المسجد المسجل الذي يطابقه ما كُتب: بالاسم والمنطقة، أو بالاسم وحده إن لم يتكرر */
function rfMosFind(tx, area){ const k = rfKey(tx); if (!k) return null; const full = S.mosques.filter(m => rfKey(rfMosLabel(m)) === k); if (full.length === 1) return full[0];
  const L = S.mosques.filter(m => [m.name, ...(m.aka || [])].some(n => rfKey(n) === k)), A = area ? L.filter(m => rfKey(m.area) === rfKey(area)) : []; return A.length === 1 ? A[0] : L.length === 1 && (!area || !L[0].area) ? L[0] : null; }
/* محافظة المنطقة من سجل المساجد، إن اتفقت عليها كل مساجدها */
const rfArea = s => rfKey(String(s || "").replace(/\s*\(?\s*(?:ق|قطعة)\s*\d+.*$/, "")), rfGov = area => { const k = rfArea(area), G = k ? [...new Set(S.mosques.filter(m => m.gov && rfArea(m.area) === k).map(m => m.gov))] : []; return G.length === 1 ? G[0] : ""; };
const rfGovBad = a => { const g = !mosBy[a.mosque] && a.gov ? rfGov(a.area) : ""; return g && g !== a.gov ? g : ""; };
const rfId = (i, f) => `rf-${i}-${f}`;
const rfIn = (id, v, x = "") => `<input class="f" id="${esc(id)}" value="${esc(v ?? "")}" autocomplete="off"` + x + `>`, rfDate = (id, v) => rfIn(id, v, ` type="date"`);
const rfDays = (i, L) => `<div class="fld"><span class="lbl">اليوم</span><div class="days" id="${esc(`rf-${i}-days`)}">${WEEK.map(d => `<button type="button" data-rfd="${d}" aria-pressed="${(L || []).includes(d) ? "true" : "false"}">${DAYS[d]}</button>`).join("")}</div></div>`;
const rfTime = (id, v) => fld(id, "الوقت", rfIn(id, v, ` list="rf-times" maxlength="80"`));
function rfAct(a, i, n, k){ const m = mosBy[a.mosque], ppl = [...new Set([...RF_PEOPLE, a.people].filter(Boolean).map(String))];
  return `<section class="rf-a">${n > 1 ? `<h4>${esc(`النشاط ${i + 1} من ${n}`)}</h4>` : ""}
    <div class="g2">${fld(rfId(i, "type"), "نوع النشاط", `<select class="f" id="${esc(rfId(i, "type"))}">${opts([...new Set([...TYPES, a.type].filter(Boolean))], a.type)}</select>`)}${fld(rfId(i, "title"), "العنوان", rfIn(rfId(i, "title"), a.title, ` maxlength="200"`))}</div>
    ${fld(rfId(i, "mos"), "المسجد", rfIn(rfId(i, "mos"), m ? rfMosLabel(m) : a.mosRaw || a.mosque, ` list="rf-mos" maxlength="160"`))}<div class="rf-h" id="${esc(rfId(i, "hint"))}"></div>
    <div class="g2">${fld(rfId(i, "area"), "المنطقة", rfIn(rfId(i, "area"), m?.area || a.area, ` list="rf-areas" maxlength="80"`))}${fld(rfId(i, "gov"), "المحافظة", `<select class="f" id="${esc(rfId(i, "gov"))}">${opts(GOVS, a.gov || m?.gov || "", "اختر المحافظة")}</select>`)}</div>
    ${rfDays(i, a.days)}<div class="g2">${rfTime(rfId(i, "time"), a.time)}${fld(rfId(i, "lect"), "المحاضر", rfIn(rfId(i, "lect"), a.lect, ` list="rf-lects" maxlength="300" placeholder="أكثر من محاضر؟ افصل بينهم بـ /"`))}</div>
    <div class="g2">${fld(rfId(i, "start"), "من تاريخ", rfDate(rfId(i, "start"), a.start), "للمحاضرة يومها، وللدورة بدايتها")}${fld(rfId(i, "end"), "إلى تاريخ", rfDate(rfId(i, "end"), a.end))}</div>
    <div class="g2">${fld(rfId(i, "people"), "الحضور المتوقع", `<select class="f" id="${esc(rfId(i, "people"))}">${opts(ppl, String(a.people || ""), "غير محدد")}</select>`)}${k === UNREG_KIND ? fld(rfId(i, "docNo"), "رقم الموافقة", rfIn(rfId(i, "docNo"), a.docNo, ` dir="ltr" maxlength="20"`)) : ""}</div>
    ${fld(rfId(i, "summary"), "النبذة", `<textarea class="f" id="${esc(rfId(i, "summary"))}" rows="2" maxlength="1200">${esc(a.summary || "")}</textarea>`)}</section>`; }
function rfSub(a){ const K = [...S.khatibs].map(([id, x]) => [id, [x.mosque, x.area].filter(Boolean).join("، ")]).sort((x, y) => x[1].localeCompare(y[1], "ar")), cur = a.kh_id && S.khatibs.has(a.kh_id) ? a.kh_id : khByMosque(a.mosque)?.[0] || "", from = TODAY, f0 = addDays(from, (5 - dOf(from).getDay() + 7) % 7), F = [...new Set([...(a.fridays || []), ...Array.from({ length:12 }, (_, i) => addDays(f0, i * 7))])].sort();
  return `<section class="rf-a">${fld("rf-0-kh", "المسجد", `<select class="f" id="rf-0-kh" data-was="${esc(cur)}">${opts(K, cur, a.mosque || a.mosRaw || "اختر المسجد")}</select>`)}
    <div class="g2">${fld("rf-0-sub", "الخطيب البديل", rfIn("rf-0-sub", a.sub, ` maxlength="120"`), "لا يُعتمد إلا بديل معتمد من الوزارة. وتغيير الاسم يمسح رقمه المدني المحفوظ فيُكتب عند الاعتماد")}${fld("rf-0-subPhone", "هاتف البديل", rfIn("rf-0-subPhone", a.subPhone, ` dir="ltr" inputmode="numeric" maxlength="16"`))}</div>
    ${fld("rf-0-reason", "السبب", rfIn("rf-0-reason", a.reason, ` list="rf-why" maxlength="200"`))}<datalist id="rf-why">${RF_WHY.map(x => `<option value="${esc(x)}">`).join("")}</datalist>
    <div class="fld"><span class="lbl">الجمع</span><div class="days" id="rf-0-fri">${F.map(d => `<button type="button" data-rff="${esc(d)}" aria-pressed="${(a.fridays || []).includes(d) ? "true" : "false"}">${esc(fmt(d))}</button>`).join("")}</div></div></section>`; }
const rfHall = h => `<section class="rf-a"><p class="s">${esc(h.name || "")}</p>${fld("rf-h-title", "عنوان النشاط", rfIn("rf-h-title", h.title, ` maxlength="200"`))}
    <div class="g2">${fld("rf-h-type", "نوع النشاط", `<select class="f" id="rf-h-type">${opts([...new Set([...RF_HALL, h.type].filter(Boolean))], h.type)}</select>`)}${fld("rf-h-people", "الحضور المتوقع", rfIn("rf-h-people", h.people, ` inputmode="numeric" maxlength="5"`))}</div>
    ${fld("rf-h-day", "التاريخ", rfDate("rf-h-day", h.day))}<div class="g2">${fld("rf-h-from", "من الساعة", rfIn("rf-h-from", h.from, ` type="time"`))}${fld("rf-h-to", "إلى الساعة", rfIn("rf-h-to", h.to, ` type="time"`))}</div></section>`;
const rfEdit = e => `<section class="rf-a">${fld("rf-e-lect", "المحاضر", rfIn("rf-e-lect", e.lect, ` list="rf-lects" maxlength="200"`))}${fld("rf-e-mosque", "المسجد", rfIn("rf-e-mosque", e.mosque, ` maxlength="120"`))}${rfDays("e", e.days)}${rfTime("rf-e-time", e.time)}</section>`;
function rfOpen(id, back){ const r = S.reqs.find(x => x.id === id); if (!rfCan(r)) return toast("انتهى هذا الطلب أو لا تُعدَّل بياناته"); const d = r.data, k = rqKind(r), A = d.acts || [], sent = r.status === "بانتظار الموافقة";
  const F = { kind:"rfix", id, back, was:JSON.parse(JSON.stringify({ acts:d.acts, hall:d.hall, edit:d.edit, notes:d.notes })) }, L = [...new Set(S.E.flatMap(x => (x.lect || "").split(" / ")).filter(Boolean))].sort();
  openDrawer(`تعديل الطلب ${rqNo(r)}`, `${sent ? `<div class="check warn"><b>رُفع هذا الطلب للموافقة</b><span>التعديل هنا يصحّح بيانات الطلب في النظام، ولا يغيّر الكتاب المرسل.</span></div>` : ""}
    ${k === "حجز قاعة" ? rfHall(d.hall || {}) : k === "استبدال خطيب" ? rfSub(A[0] || {}) : k === "تعديل" ? rfEdit(d.edit) : A.map((a, i) => rfAct(a, i, A.length, k)).join("")}
    ${k === "حجز قاعة" ? "" : fld("rf-notes", "ملاحظات المنسق", `<textarea class="f" id="rf-notes" rows="3" maxlength="3500">${esc(d.notes || "")}</textarea>`)}
    <datalist id="rf-times">${TIMES.map(x => `<option value="${esc(x)}">`).join("")}</datalist><datalist id="rf-mos">${S.mosques.map(m => `<option value="${esc(rfMosLabel(m))}">`).join("")}</datalist><datalist id="rf-areas">${[...new Set(S.mosques.map(m => m.area).filter(Boolean))].sort().map(x => `<option value="${esc(x)}">`).join("")}</datalist><datalist id="rf-lects">${L.map(x => `<option value="${esc(x)}">`).join("")}</datalist>
    <p class="s">يُحفظ ما غيّرته باسمك في سجل المعاملة، ولا يصل المنسق إشعار.</p>`,
    `<button type="button" class="btn btn-primary" data-rfsave>حفظ التعديل</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button>`); S.form = F; A.forEach((_, i) => rfHint(i)); }
const rfVal = id => ($("#" + id)?.value || "").replace(/[^\S\n]+/g, " ").trim(), rfPressed = (box, k) => [...document.querySelectorAll(`#${box} [aria-pressed="true"]`)].map(b => b.dataset[k]);
/* تنبيه تحت المسجد: مسجل باسم قريب، أو محافظة لا تطابق المنطقة. لا يُغيَّر شيء إلا بضغطة */
function rfHint(i){ const box = $(`#rf-${i}-hint`); if (!box) return; const tx = rfVal(`rf-${i}-mos`), area = rfVal(`rf-${i}-area`), gov = rfVal(`rf-${i}-gov`), m = rfMosFind(tx, area), g = m?.gov || rfGov(area);
  const reg = m && rfKey(tx) !== rfKey(rfMosLabel(m)), bad = g && g !== gov;
  box.innerHTML = reg || bad ? `<div class="check warn"><span>${esc(reg ? `المسجل في النظام: مسجد ${rfMosLabel(m)}${m.gov ? "، " + m.gov : ""}` : `${area || m.name} في محافظة ${g}${gov ? "، والمكتوب " + gov : ""}`)}</span><button type="button" class="btn" data-rfuse="${esc(String(i))}">${reg ? "اختيار هذا المسجد" : "تصحيح المحافظة"}</button></div>` : ""; }
function rfUse(i){ const area = $(`#rf-${i}-area`), mos = $(`#rf-${i}-mos`), gov = $(`#rf-${i}-gov`), m = rfMosFind(mos.value, area.value); if (m) { mos.value = rfMosLabel(m); area.value = m.area || area.value; } const g = m?.gov || rfGov(area.value); if (g) gov.value = g; rfHint(i); }
/* الخانة التي لم تُلمس تبقى كما كتبها المنسق حرفيًا: الفراغ لا يُنشئ خانة لم تكن */
const rfPut = (o, k, v) => { if (v !== String(o[k] ?? "").replace(/[^\S\n]+/g, " ").trim()) o[k] = v; };
function rfRead(F){ const n = JSON.parse(JSON.stringify(F.was)), r = S.reqs.find(x => x.id === F.id), k = rqKind(r), days = (o, box) => { const L = rfPressed(box, "rfd").map(Number).sort(); if (L.join() !== [...(o.days || [])].sort().join()) o.days = L; };
  if (k === "حجز قاعة") { const h = n.hall; for (const f of ["title", "type", "day", "from", "to"]) rfPut(h, f, rfVal("rf-h-" + f)); const p = +digits(rfVal("rf-h-people")).replace(/\D/g, "") || 0; if (p !== (+h.people || 0)) h.people = p; return n; }
  if (k === "تعديل") { for (const f of ["lect", "mosque", "time"]) rfPut(n.edit, f, rfVal("rf-e-" + f)); days(n.edit, "rf-e-days"); }
  else if (k === "استبدال خطيب") { const a = n.acts?.[0]; if (a) { const kh = $("#rf-0-kh"), x = S.khatibs.get(kh.value); if (x && kh.value !== kh.dataset.was) Object.assign(a, { kh_id:kh.value, mosque:x.mosque || "", khatib:x.pri || "" });
      for (const f of ["sub", "subPhone", "reason"]) rfPut(a, f, rfVal("rf-0-" + f)); const L = rfPressed("rf-0-fri", "rff").sort(); if (L.join() !== [...(a.fridays || [])].sort().join()) a.fridays = L; } }
  else (n.acts || []).forEach((a, i) => { const m0 = mosBy[a.mosque], was = m0 ? rfMosLabel(m0) : a.mosRaw || a.mosque || "", tx = rfVal(rfId(i, "mos")), m = S.mosques.find(x => rfKey(rfMosLabel(x)) === rfKey(tx));
    if (rfKey(tx) !== rfKey(was)) Object.assign(a, m ? { mosque:m.id, mosRaw:m.name } : { mosque:"", mosRaw:tx });
    const base = { ...a, area:a.area ?? m0?.area ?? "", gov:a.gov || m0?.gov || "" }; for (const f of ["type", "title", "area", "gov", "time", "lect", "people", "start", "end", "docNo", "summary"]) if ($("#" + rfId(i, f))) { const v = rfVal(rfId(i, f)); if (v !== String(base[f] ?? "").replace(/[^\S\n]+/g, " ").trim()) a[f] = v; } days(a, rfId(i, "days")); });
  if ($("#rf-notes") && rfVal("rf-notes") !== String(n.notes || "").replace(/[^\S\n]+/g, " ").trim()) n.notes = rfVal("rf-notes"); return n; }
async function rfSave(F){ const n = rfRead(F), p = {}; for (const k of ["acts", "hall", "edit", "notes"]) if (JSON.stringify(n[k]) !== JSON.stringify(F.was[k])) p[k] = { was:F.was[k] ?? null, now:n[k] };
  if (!Object.keys(p).length) return toast("لم يتغير شيء");
  if (p.hall) { const h = n.hall; if (!h.title) return toast("اكتب عنوان النشاط"); if (!h.day || !h.from || !h.to) return toast("أكمل التاريخ والوقت"); if (h.to <= h.from) return toast("وقت النهاية قبل البداية"); }
  if ((n.acts || []).some(a => a.start && a.end && a.end < a.start)) return toast("تاريخ النهاية قبل البداية");
  return saveOnce(F, async () => { const { data, error } = await sb.rpc("req_fix", { p_id:F.id, p }); if (error) return /[\u0600-\u06FF]/.test(error.message || "") ? toast(error.message) : writeFail(error);
    T.done({ ok:true, row:data.row }, "requests", F.id); if (p.hall) { const h = data.row.data.hall, b = bkOfReq(data.row); if (b) Object.assign(b, { day:h.day, t_from:h.from, t_to:h.to, data:{ ...b.data, title:h.title, type:h.type, people:h.people } }); }
    const on = closeForm(F); render(); toast("حُفظ التعديل"); if (on && F.back) reqForm(F.id); }); }
const rfLog = r => (r.data?.fixes || []).map(x => [x.at, "تعديل بيانات الطلب: " + (x.l || []).join("، "), x.name || ""]);
document.addEventListener("click", ev => { const t = ev.target.closest?.("[data-rfopen],[data-rfsave],[data-rfd],[data-rff],[data-rfuse]"); if (!t) return; const D = t.dataset;
  if (D.rfopen) return rfOpen(D.rfopen, S.form?.kind === "req"); if (S.form?.kind !== "rfix") return; if (D.rfsave !== undefined) return void rfSave(S.form); if (D.rfuse !== undefined) return rfUse(D.rfuse);
  t.setAttribute("aria-pressed", String(t.getAttribute("aria-pressed") !== "true")); });
document.addEventListener("input", ev => { const m = S.form?.kind === "rfix" && /^rf-(\d+)-(mos|area|gov)$/.exec(ev.target.id || ""); if (!m) return; const i = m[1]; if (m[2] === "mos") { const x = S.mosques.find(y => rfMosLabel(y) === ev.target.value); if (x) { $(`#rf-${i}-area`).value = x.area || ""; if (x.gov) $(`#rf-${i}-gov`).value = x.gov; } } rfHint(i); });
