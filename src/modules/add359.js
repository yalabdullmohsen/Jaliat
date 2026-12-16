/* ================= v389: إدارة الطلبات (طلبات يوسف 16/12/2026) =================
   لوحة واحدة لطلبات المنسقين حلّت محل 14 طبقة كانت تبني القائمة: ملخص ما يحتاج إجراء، مؤشرات الحالات (وهي التبويبات نفسها)،
   بحث وتصفية وترتيب، وجدول على الكمبيوتر يصير بطاقات على الجوال. كل صف: ماذا يُطلب، ممن، متى، حالته، والإجراء التالي.
   لا حالة ولا صلاحية جديدة: الحالات والإجراءات هي القائمة نفسها. استقبال الطلبات من الصور أُلغي؛ الطلبات من نماذج البوابة. */
const RX_DONE = ["معتمد", "مكتمل"], RX_NO = ["مرفوض", "ملغى"];
const rq5Group = r => RX_DONE.includes(r.status) ? "معتمد" : RX_NO.includes(r.status) ? "مرفوض" : r.status || "جديد";
const rq5Open = r => !RX_DONE.includes(r.status) && !RX_NO.includes(r.status), rq5Act = r => rq5Open(r) && r.status !== "بانتظار الموافقة", rq5Late = r => rq5Act(r) && rqAge(r) > 5;
const RX_T = [["all", "كل الطلبات", "i-list", ""], ["جديد", "جديدة", "i-inbox", "new"], ["قيد المراجعة", "قيد المعالجة", "i-edit", "work"], ["بانتظار الموافقة", "بانتظار الموافقة", "i-clock", "wait"], ["معتمد", "مكتملة", "i-check", "ok"], ["مرفوض", "مرفوضة وملغاة", "i-x", "no"]];
const RX_KIND = { "جديد":"نشاط جديد", "تجديد":"تجديد موافقة", "استبدال خطيب":"استبدال خطيب", "حجز قاعة":"حجز قاعة", "تعديل":"تعديل نشاط", "إيقاف":"إيقاف نشاط", "نشاط غير مسجل":"نشاط غير مسجل", "تحديث بيانات":"تحديث بيانات", "استفسار":"استفسار" };
const rq5Kind = r => RX_KIND[rqKind(r)] || rqKind(r);

/* ---------- البيانات المنظمة لكل نشاط: كل حقل كتبه المنسق، بلا ملخص نصي ---------- */
const rq5Mos = a => { const m = mosBy[a.mosque]; return { name:m ? `مسجد ${lt339Mos(m.name)}` : a.mosRaw || a.mosque || "", area:m?.area || a.area || "", gov:a.gov || m?.gov || "" }; };
const rq5Days = a => a.daily ? "يوميًا" : (a.days || []).map(d => DAYS[d]).filter(Boolean).join("، ");
const rq5Date = d => /^\d{4}-\d\d-\d\d/.test(String(d || "")) ? fmt(String(d).slice(0, 10)) : String(d || "");
const RX_KNOWN = new Set(["type", "title", "summary", "mosque", "mosRaw", "area", "gov", "days", "daily", "time", "lect", "lectOk", "people", "docNo", "start", "end", "fridays", "khatib", "sub", "subPhone", "subCid", "reason", "from", "to", "comm", "notes", "doc", "status", "id", "n"]);
function rq5Fields(a){ const m = rq5Mos(a), sub = a.type === "استبدال خطيب", F = [["النوع", sub ? "" : a.type], ["العنوان", a.title], ["النبذة", a.summary], ["المسجد أو الموقع", m.name], ["المنطقة", m.area], ["المحافظة", m.gov], ["الأيام", rq5Days(a)], ["الوقت", a.time], ["المحاضر", a.lect], ["اعتماد المحاضر", a.lectOk], ["الحضور المتوقع", a.people],
    ["الخطيب الأساسي", sub ? a.khatib || khByMosque(a.mosque)?.[1]?.pri : a.khatib], ["الخطيب البديل", a.sub], ["هاتف البديل", a.subPhone], ["الرقم المدني للبديل", a.subCid ? "ينتهي بـ " + String(a.subCid).slice(-4) : ""], ["السبب", a.reason], [`الجمع (${(a.fridays || []).length})`, (a.fridays || []).map(fmt).join("، ")],
    ["رقم الموافقة المذكور", a.docNo || a.doc], ["البداية", rq5Date(a.start)], ["النهاية", rq5Date(a.end)], ["ملاحظات", a.notes]];
  for (const [k, v] of Object.entries(a)) if (!RX_KNOWN.has(k) && v != null && v !== "" && typeof v !== "object") F.push([k, String(v)]);   /* حقل جديد في النموذج يظهر ولا يضيع */
  return F.filter(x => x[1]); }
/* ما ينقص الطلب قبل معالجته */
function rq5Miss(r){ const k = rqKind(r), A = r.data?.acts || [], out = []; if (!["جديد", "نشاط غير مسجل"].includes(k)) return out;
  if (!A.length) return ["لا نشاط في الطلب"]; const many = A.length > 1;
  A.forEach((a, i) => { const m = rq5Mos(a), L = [!m.name && "المسجد", m.name && !mosBy[a.mosque] && !m.area && "المنطقة", !rq5Days(a) && "اليوم", !a.time && "الوقت", !a.lect && "المحاضر"].filter(Boolean); if (L.length) out.push((many ? `النشاط ${i + 1}: ` : "") + L.join("، ")); });
  return out; }
/* سطرا التعريف بالطلب في القائمة */
function rq5What(r){ const d = r.data || {}, k = rqKind(r), A = d.acts || [], a = A[0] || {}, h = d.hall || {};
  if (k === "حجز قاعة") return { t:h.title || d.subj || "حجز قاعة", s:[[h.name, h.type].filter(Boolean).join(" · "), [h.day ? `${DAYS[dOf(h.day).getDay()]} ${fmt(h.day)}` : "", h.from ? `${t12(h.from)} إلى ${t12(h.to)}` : ""].filter(Boolean).join("، ")] };
  if (k === "استبدال خطيب") return { t:a.mosque || a.mosRaw || "مسجد غير محدد", s:[`البديل: ${a.sub || "غير محدد"}`, `${arCount((a.fridays || []).length, "جمعة")}${a.fridays?.length ? `، أولها ${fmt(a.fridays[0])}` : ""}`] };
  if (k === "تجديد" && !A.length) { const L = S.E.filter(e => e.doc === d.renew_of), x = docBy[d.renew_of]; return { t:`الموافقة ${d.renew_of || "غير محددة"}`, s:[L.length ? arCount(L.length, "نشاط") : "", x?.end ? `${x.end < TODAY ? "انتهت" : "تنتهي"} ${fmt(x.end)}` : ""] }; }
  if (!A.length) { const e = S.byId?.get(d.act_ref); return { t:e ? [e.type, e.title && e.title !== e.type ? e.title : "", e.mosName].filter(Boolean).join(" · ") : d.subj || rq5Kind(r), s:[String(d.notes || "").split("\n")[0].slice(0, 110), (d.team || []).length ? `${arCount(d.team.length, "اسم")} في الفريق` : ""] }; }
  const m = rq5Mos(a); return { t:[a.type, a.title && a.title !== a.type ? a.title : ""].filter(Boolean).join(" · ") || d.subj || "نشاط", s:[[m.name, m.area || m.gov].filter(Boolean).join("، "), [rq5Days(a), a.time].filter(Boolean).join("، "), a.lect ? `المحاضر: ${a.lect}` : "", k === "تجديد" && d.renew_of ? `الموافقة ${d.renew_of}` : ""], more:A.length - 1 }; }
/* الإجراء التالي كما في مسار النوع (RQ_FLOW) */
function rq5Next(r){ if (!rq5Open(r)) return ""; if (r.status === "بانتظار الموافقة") return "انتظار رد الجهة ثم تسجيل الموافقة"; const i = rqStep(r), F = RQ_FLOW[rqKind(r)] || RQ_FLOW["جديد"]; return i >= 0 && F[i] ? F[i] : ""; }
const rq5Owner = r => { const o = rq340Owner(r); return o ? pname(o.id) : ""; };

/* ---------- التصفية ---------- */
function rq5List(){ const f = S.f, q = f.rqq || "", g = q.trim() && ["open", "act"].includes(f.rqt || "open") ? "all" : f.rqt || "open" /* البحث يشمل كل الحالات */, n = rqQn(q), k = nkey(q), from = f.rxd ? addDays(TODAY, 1 - +f.rxd) : "";
  const hit = r => !q.trim() || (n ? String(r.no) === n : qhas([rqNo(r), rq5Kind(r), r.status, r.data?.subj, r.data?.comm, r.data?.coord, r.data?.by?.name, r.data?.org, r.data?.phone, r.data?.doc, r.data?.renew_of, r.data?.notes, r.data?.hall?.name, r.data?.hall?.title, ...(r.data?.acts || []).flatMap(a => [rq5Mos(a).name, rq5Mos(a).area, a.lect, a.sub, a.khatib, a.title, a.type])].filter(Boolean).join(" "), k));
  const L = (S.reqs || []).filter(r => (g === "all" || (g === "open" ? rq5Open(r) : g === "act" ? rq5Act(r) : rq5Group(r) === g)) && (!f.rqk || rqKind(r) === f.rqk) && (!from || String(r.created_at || "").slice(0, 10) >= from) && (!f.rxo || (f.rxo === "me" ? rq340Owner(r)?.id === S.me?.id || r.data?.ack?.by === S.me?.id : !rq340Owner(r))) && hit(r));
  const up = r => String(r.updated_at || r.created_at || ""), cr = r => String(r.created_at || ""), s = f.rxs || "";
  return L.sort((a, b) => s === "old" ? cr(a).localeCompare(cr(b)) : s === "upd" ? up(b).localeCompare(up(a)) : s === "new" ? cr(b).localeCompare(cr(a)) : (rq5Act(b) - rq5Act(a)) || (rq5Late(b) - rq5Late(a)) || cr(b).localeCompare(cr(a))); }
const rq5When = iso => { const t = fmtTime(iso).split(" "); return { d:t[0] || "", t:t.slice(1).join("\u00A0") }; };
function rq5Row(r){ const w = rq5What(r), at = rq5When(r.created_at), up = r.updated_at && r.updated_at !== r.created_at ? fmtTime(r.updated_at) : "", own = rq5Owner(r), nx = rq5Next(r), ms = rq5Open(r) ? rq5Miss(r) : [], F = (r.files || []).length, X = S.rxx === r.id, dn = rqDoneTx(r), d = r.data || {}, as = assignedChip(`#req:${r.id}`);
  const who = [d.by?.name || d.coord || "بلا اسم", d.by?.role === "نائب" ? "(النائب)" : ""].filter(Boolean).join(" ");
  return `<article class="rx-r${rq5Late(r) ? " late" : ""}${rq5Act(r) ? " act" : ""}" data-rq="${esc(r.id)}"><div class="rx-c rx-no"><b class="num">${esc(rqNo(r))}</b><span class="rx-k">${esc(rq5Kind(r))}</span></div>
    <div class="rx-c rx-what"><b>${esc(w.t)}</b>${w.s.filter(Boolean).map(x => `<span>${esc(x)}</span>`).join("")}${w.more > 0 ? `<span class="rx-more">${esc(`ومعه ${arCount(w.more, "نشاط", { tail:"آخر" })}`)}</span>` : ""}${ms.length ? `<span class="rx-miss">${esc("ينقصه: " + ms[0] + (ms.length > 1 ? " وغيره" : ""))}</span>` : ""}</div>
    <div class="rx-c rx-who"><b>${esc(who)}</b><span>${esc(commBase(d.comm || "") || d.org || "")}</span></div>
    <div class="rx-c rx-at"><span class="rq-at">${esc((d.src === "portal" ? "أُرسل " : "سُجّل ") + [at.d, at.t].join(" "))}</span>${up ? `<span class="s">${esc("حُدّث " + up.replace(/ (?=[^ ]+$)/, "\u00A0"))}</span>` : ""}</div>
    <div class="rx-c rx-st"><span class="chip ${esc(RQ_C[r.status] || "")}">${esc(r.status)}</span>${rq5Late(r) ? `<span class="chip bad">${esc("متأخر، " + arAgoDays(rqAge(r)))}</span>` : ""}<span class="s">${esc(own ? "المسؤول: " + own : rq5Open(r) ? "بلا مسؤول" : "")}</span>${F ? `<span class="s">${esc(arCount(F, "مرفق"))}</span>` : ""}` + (as || "") + `</div>
    <div class="rx-c rx-go">${nx ? `<span class="rx-nx">${esc(nx)}</span>` : dn ? `<span class="s">${esc(dn)}</span>` : ""}<div class="rx-b"><button type="button" class="btn ${rq5Act(r) ? "btn-primary" : ""}" data-rq="${esc(r.id)}">${rq5Act(r) ? "فتح ومعالجة" : "عرض"}</button>${lt353Ok(r) ? `<button type="button" class="btn btn-ghost" data-lt353="${esc(r.id)}">نسخ الكتاب</button>` : ""}<button type="button" class="btn btn-ghost rx-x" data-rxx="${esc(r.id)}" aria-expanded="${X ? "true" : "false"}">${X ? "إخفاء" : "تفاصيل"}</button></div></div>
    ${X ? `<div class="rx-more-b">` + rq5Acts(r) + (d.notes ? `<p class="rx-note"><b>ملاحظات المنسق</b><span>${esc(d.notes)}</span></p>` : "") + `</div>` : ""}</article>`; }
/* كل نشاط مستقل داخل الطلب نفسه */
const rq5Dl = F => `<dl class="rx-dl">${F.map(x => `<div><dt>${esc(x[0])}</dt><dd><bdi>${esc(x[1])}</bdi></dd></div>`).join("")}</dl>`;
function rq5Acts(r){ const d = r.data || {}, A = d.acts || [], h = d.hall;
  const hall = h ? [["القاعة", h.name], ["العنوان", h.title], ["النوع", h.type], ["اليوم", h.day ? `${DAYS[dOf(h.day).getDay()]} ${fmt(h.day)}` : ""], ["الوقت", h.from ? `${t12(h.from)} إلى ${t12(h.to)}` : ""], ["الحضور المتوقع", h.people ? String(h.people) : ""], ...Object.entries(h).filter(([k, v]) => !["id", "key", "hall", "name", "title", "type", "day", "from", "to", "people"].includes(k) && v && typeof v !== "object").map(([k, v]) => [k, String(v)])].filter(x => x[1]) : null;
  const L = hall ? [["تفاصيل الحجز", hall]] : A.map((a, i) => [A.length > 1 ? `النشاط ${i + 1} من ${A.length}` : a.type === "استبدال خطيب" ? "تفاصيل الاستبدال" : "تفاصيل النشاط", rq5Fields(a), actMatch(a)]);
  return L.map(x => `<section class="rx-a"><h4>${esc(x[0])}${x[2] ? ` <span class="chip ok">${esc(`مسجل في النظام #${x[2].n}`)}</span>` : ""}</h4>` + rq5Dl(x[1]) + `</section>`).join(""); }
function vInbox(){ const R = S.reqs || [], f = S.f, g = f.rqt || "open", cnt = k => k === "all" ? R.length : R.filter(r => rq5Group(r) === k).length, act = R.filter(rq5Act).length, late = R.filter(rq5Late).length, miss = R.filter(r => rq5Act(r) && rq5Miss(r).length).length, L = rq5List(), lim = S.rxn || 25, sg = (S.psign || []).filter(x => x.status === "pending").length, kinds = [...new Set(R.map(rqKind))];
  const opt = (k, l, v) => `<option value="${esc(k)}"${k === (v || "") ? " selected" : ""}>${esc(l)}</option>`, on = !!(f.rqk || f.rxd || f.rxo || f.rxs || (f.rqq || "").trim());
  return `<div class="rx"><section class="rx-top"><div><b>${esc(act ? `${arCount(act, "طلب")} تحتاج إجراءك` : "لا طلبات تنتظر إجراءك")}</b><span>${esc([late ? `المتأخرة عن 5 أيام: ${late}` : "", miss ? `ناقصة البيانات: ${miss}` : "", cnt("بانتظار الموافقة") ? `بانتظار الموافقة: ${cnt("بانتظار الموافقة")}` : ""].filter(Boolean).join("، ") || "كل الطلبات عولجت")}</span></div>
      <div class="rx-seg" role="group" aria-label="عرض">${[["open", "المفتوحة"], ["act", "تحتاج إجراءك"]].map(x => `<button type="button" class="btn ${g === x[0] ? "btn-primary" : "btn-ghost"}" data-rqt="${esc(x[0])}" aria-pressed="${g === x[0] ? "true" : "false"}">${esc(x[1])}</button>`).join("")}</div></section>
    ${sg && S.canWrite ? `<div class="check warn pa-sg"><b>${esc(`${arCount(sg, "طلب", { tail:"حساب", adj:"جديد" })} في بوابة إنجاز بانتظار موافقتك`)}</b><button type="button" class="btn" data-go="portal" data-pvt-go="sign">مراجعة الطلبات</button></div>` : ""}
    <nav class="rx-k6" aria-label="حالات الطلبات">${RX_T.map(x => `<button type="button" class="rx-t ${esc(x[3])}${g === x[0] ? " on" : ""}" data-rqt="${esc(x[0])}" aria-pressed="${g === x[0] ? "true" : "false"}"><b class="num">${esc(String(cnt(x[0])))}</b><span>${esc(x[1])}</span></button>`).join("")}</nav>
    <div class="rx-f"><input class="f" id="rqq" type="search" autocomplete="off" placeholder="ابحث برقم الطلب (ط-30) أو المنسق أو المسجد" aria-label="بحث في الطلبات" value="${esc(f.rqq || "")}"><div class="rx-fs">
      <select class="f" data-rxf="rqk" aria-label="نوع الطلب">${[["", "كل الأنواع"], ...kinds.map(k => [k, RX_KIND[k] || k])].map(x => opt(x[0], x[1], f.rqk)).join("")}</select>
      <select class="f" data-rxf="rxd" aria-label="تاريخ التقديم">${[["", "كل التواريخ"], ["1", "اليوم"], ["7", "آخر 7 أيام"], ["30", "آخر 30 يومًا"], ["90", "آخر 3 أشهر"]].map(x => opt(x[0], x[1], f.rxd)).join("")}</select>
      <select class="f" data-rxf="rxo" aria-label="المسؤول">${[["", "كل الموظفين"], ["me", "استلمتها أو أُسندت إليّ"], ["none", "بلا مسؤول"]].map(x => opt(x[0], x[1], f.rxo)).join("")}</select>
      <select class="f" data-rxf="rxs" aria-label="الترتيب">${[["", "الأهم أولًا"], ["new", "الأحدث أولًا"], ["old", "الأقدم أولًا"], ["upd", "آخر تحديث"]].map(x => opt(x[0], x[1], f.rxs)).join("")}</select>
      ${on ? `<button type="button" class="btn btn-ghost" data-rxclr>مسح التصفية</button>` : ""}</div></div>
    <div class="rx-tb"><div class="rx-hd" aria-hidden="true"><span>الطلب</span><span>المطلوب</span><span>مقدم الطلب</span><span>التقديم</span><span>الحالة</span><span>الإجراء</span></div>` + L.slice(0, lim).map(rq5Row).join("") + `${L.length ? "" : `<div class="rx-0"><b>${esc(on ? "لا طلبات تطابق البحث أو التصفية" : g === "act" || g === "open" ? "لا طلبات مفتوحة الآن" : "لا طلبات في هذه الحالة")}</b><span>${esc(on ? "جرّب كلمة أخرى أو امسح التصفية" : "تصل طلبات المنسقين من البوابة إلى هنا فورًا")}</span></div>`}</div>
    <div class="rx-ft"><span class="s">${esc(L.length ? `يظهر ${Math.min(lim, L.length)} من ${L.length}` : "")}</span>${L.length > lim ? `<button type="button" class="btn" data-rxn>عرض المزيد</button>` : ""}${S.canWrite && g === "open" && !on && L.length ? `<button type="button" class="btn btn-ghost bad-t" data-rqcancelall>إلغاء كل الطلبات المفتوحة (${esc(String(L.length))})</button>` : ""}</div></div>`; }
document.addEventListener("change", ev => { const k = ev.target.dataset?.rxf; if (!k) return; S.f[k] = ev.target.value; S.rxn = 25; render(); });
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rxx],[data-rxn],[data-rxclr]"); if (!t) return; ev.stopPropagation(); ev.preventDefault(); const D = t.dataset;
  if (D.rxx) S.rxx = S.rxx === D.rxx ? "" : D.rxx; else if (D.rxn !== undefined) S.rxn = (S.rxn || 25) + 25; else { for (const k of ["rqq", "rqk", "rxd", "rxo", "rxs"]) S.f[k] = ""; S.rxn = 25; }
  const y = scrollY; render(); scrollTo(0, y); }, true);
