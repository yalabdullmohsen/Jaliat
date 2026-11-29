/* JL-SREPORT (طلب يوسف 2026-11-29): «تقارير الخطب» في صفحة البوابة بإنجاز (تبويب جديد بجانب «التقارير»).
   لوحة شهرية (عدد الخطب لكل جالية، متوسط الحضور، المحاور، المتأخرون عن التقرير)، وعرض التقرير مرتبًا كالنموذج الرسمي،
   ورأي المشرف واعتماده أو ملاحظته، وتصدير PDF رسمي صفحة واحدة. البيانات من staff_sreports/staff_sreport_review فقط
   (لا وصول مباشر للجدول)، والرقم المدني كاملًا للمشرف وحده، ويأتي مخفيًا لغيره من الخادم نفسه.
   المنطق الصرف في SRP (يُختبر في tools/tests/sermon-report.test.js). */
const SRP = {
  AXES: ["عقيدة", "عبادات", "أخلاق وأسرة", "مناسبة", "قضايا معاصرة"],
  iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); },
  /* جُمَع الشهر التي انتهت مهلة تقريرها (نهاية السبت) حتى اليوم */
  dueFridays(month, today) { const [y, m] = month.split("-").map(Number), out = [], d = new Date(y, m - 1, 1);
    while (d.getDay() !== 5) d.setDate(d.getDate() + 1);
    for (; d.getMonth() === m - 1; d.setDate(d.getDate() + 7)) { const sun = new Date(d); sun.setDate(sun.getDate() + 2); if (SRP.iso(sun) <= today) out.push(SRP.iso(d)); }
    return out; },
  board(rows, expected, month, today) { rows = rows || []; const fr = SRP.dueFridays(month, today), C = new Map(), ax = {}, at = [];
    for (const c of expected || []) C.set(c, { comm: c, n: 0, att: [], fri: new Set() });
    for (const r of rows) { const c = C.get(r.comm) || { comm: r.comm, n: 0, att: [], fri: new Set() }; C.set(r.comm, c); c.n++;
      const a = r.data && r.data.attend; if (a != null && a !== "") { c.att.push(+a); at.push(+a); }
      if (r.kind === "خطبة جمعة") c.fri.add(String(r.day).slice(0, 10));
      const x = (r.data && r.data.axis) || "غير محدد"; ax[x] = (ax[x] || 0) + 1; }
    const avg = L => L.length ? Math.round(L.reduce((s, v) => s + v, 0) / L.length) : null;
    const comms = [...C.values()].map(c => ({ comm: c.comm, n: c.n, avg: avg(c.att), missing: (expected || []).includes(c.comm) ? fr.filter(f => !c.fri.has(f)) : [] }))
      .sort((a, b) => b.missing.length - a.missing.length || b.n - a.n || a.comm.localeCompare(b.comm, "ar"));
    return { total: rows.length, avg: avg(at), fridays: fr, comms, late: comms.filter(c => c.missing.length), axes: Object.entries(ax).sort((a, b) => b[1] - a[1]),
      approved: rows.filter(r => r.status === "معتمد").length, fresh: rows.filter(r => r.status === "جديد").length }; },
};
if (typeof module !== "undefined") module.exports = SRP;

if (typeof window !== "undefined") {
  S.srp = { m: TODAY.slice(0, 7), rows: [], expected: [], sup: false, ok: false };
  async function srpLoad(){ const { data, error } = await sb.rpc("staff_sreports", { p_month:S.srp.m }); if (error || !data) return; Object.assign(S.srp, { rows:data.rows || [], expected:data.expected || [], sup:!!data.sup, ok:true }); }
  const _boot9s186 = boot9; boot9 = function(){ _boot9s186(); srpLoad().then(() => { if ($("#drawer").hidden && ["home", "portal"].includes(S.view)) render(); }); };
  const srpRow = id => S.srp.rows.find(r => String(r.id) === String(id));
  const srpSt = r => r.status === "معتمد" ? `<span class="chip ok">معتمد</span>` : r.status === "ملاحظة" ? `<span class="chip warn">ملاحظة</span>` : `<span class="chip gold">جديد</span>`;
  const HJ = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", { day:"numeric", month:"long", year:"numeric" });

  function srpBoard(){ const B = SRP.board(S.srp.rows, S.srp.expected, S.srp.m, TODAY), mx = Math.max(1, ...B.axes.map(a => a[1]));
    const tiles = `<div class="wq-tiles pv-t"><div class="wq-tile ok"><b>${B.total}</b><span>تقرير هذا الشهر</span><small>${B.approved} معتمد · ${B.fresh} جديد</small></div>
      <div class="wq-tile"><b>${B.avg ?? "—"}</b><span>متوسط الحضور</span><small>مصلٍّ في الخطبة</small></div>
      <div class="wq-tile${B.late.length ? " bad" : ""}"><b>${B.late.length}</b><span>جالية متأخرة</span><small>عن ${B.fridays.length} جمعة انتهت مهلتها</small></div></div>`;
    const comms = B.comms.length ? `<div class="srp-card"><b class="srp-h">${ei("users")}الخطب لكل جالية</b><div class="srp-tb" role="table"><div class="srp-tr srp-th" role="row"><span>الجالية</span><span>التقارير</span><span>متوسط الحضور</span><span>جُمَع بلا تقرير</span></div>
      ${B.comms.map(c => `<div class="srp-tr" role="row"><span>${esc(c.comm)}</span><span>${c.n}</span><span>${c.avg ?? "—"}</span><span>${c.missing.length ? `<span class="chip bad">${c.missing.length}</span> <span class="s">${c.missing.map(f => fmt(f).slice(0, 5)).join("، ")}</span>` : `<span class="chip ok">لا يوجد</span>`}</span></div>`).join("")}</div></div>` : "";
    const axes = B.axes.length ? `<div class="srp-card"><b class="srp-h">${ei("chart")}المحاور</b>${B.axes.map(([a, n]) => `<div class="srp-ax"><span>${esc(a)}</span><i><em style="width:${Math.round(n / mx * 100)}%"></em></i><b>${n}</b></div>`).join("")}</div>` : "";
    const list = S.srp.rows.length ? `<div class="pv-list">${S.srp.rows.map(r => `<button type="button" class="pv-r srp-r${r.status === "جديد" ? " pv-new" : ""}" data-srp-open="${r.id}"><div class="pv-n"><b>${esc(r.title)}</b><span>${esc(r.comm)} · ${esc(r.khatib)} · ${esc(r.mosque)}</span><span class="s">${esc(r.kind)} · ${fmt(String(r.day).slice(0, 10))}${r.data?.attend != null ? ` · حضور ${r.data.attend}` : ""}</span></div>${srpSt(r)}</button>`).join("")}</div>`
      : `<div class="empty">لا توجد تقارير خطب في هذا الشهر. يرسلها المنسق من البوابة: «المراسلات» ثم «التقرير».</div>`;
    return `<div class="srp-bar"><label class="srp-m"><span>الشهر</span><input class="f" type="month" id="srp-m" value="${esc(S.srp.m)}" max="${TODAY.slice(0, 7)}" dir="ltr"></label>${S.srp.ok ? "" : `<span class="s">يتطلب تطبيق تحديث قاعدة البيانات (sermon_reports).</span>`}</div>${tiles}<div class="srp-grid">${comms}${axes}</div>${list}`; }

  const _vPortal186 = vPortal;
  vPortal = function(){ if (S.f.pvt !== "sermr") return _vPortal186().replace(/(<button type="button" class="[^"]*" data-pvt="reps">[^<]*<span class="num">[\s\S]*?<\/button>)/, `$1<button type="button" class="" data-pvt="sermr">تقارير الخطب <span class="num">${S.srp.rows.length}</span></button>`);
    S.f.pvt = "__sermr"; let h; try { h = _vPortal186(); } finally { S.f.pvt = "sermr"; }
    return h.replace(/(<button type="button" class="[^"]*" data-pvt="reps">[^<]*<span class="num">[\s\S]*?<\/button>)/, `$1<button type="button" class="on" data-pvt="sermr">تقارير الخطب <span class="num">${S.srp.rows.length}</span></button>`) + srpBoard(); };
  const _prio186 = priorities;
  priorities = function(){ const P = _prio186(), n = S.srp.rows.filter(r => r.status === "جديد").length;
    if (n && S.canWrite) P.push({ w:69, k:"gold", t:`${n} تقرير خطبة بانتظار رأي المشرف`, s:"من بوابة المنسقين", act:{ go:"portal", l:"مراجعتها" } }); return P.sort((a, b) => b.w - a.w); };

  /* الورقة الرسمية: نفسها في العرض وفي PDF */
  function srpPaper(r){ const d = r.data || {}, fri = r.kind === "خطبة جمعة", day = String(r.day).slice(0, 10), rv = r.review || {};
    const cell = (l, v, cls) => `<div class="srp-c${cls ? " " + cls : ""}"><span>${l}</span><b>${v || "—"}</b></div>`;
    const ol = L => (L || []).length ? `<div class="srp-ol">${L.map((x, i) => `<div><i>${i + 1}</i><span>${esc(x)}</span></div>`).join("")}</div>` : `<p>—</p>`;
    const stars = v => v ? `${"●".repeat(v)}${"○".repeat(5 - v)} <small>${v}/5</small>` : "—";
    const tr = d.trans === "لا" || !d.trans ? "لا" : `${esc(d.trans)}${d.trans_lang ? " · " + esc(d.trans_lang) : ""}`;
    return `<div class="srp-paper" id="srp-paper">
      <div class="srp-ph"><img src="brand/kw-logo.png" alt="شعار دولة الكويت" crossorigin="anonymous"><div class="srp-org"><span>دولة الكويت</span><b>إدارة العلاقات الخارجية</b><strong>مراقبة الجاليات والتعريف بالإسلام</strong></div>
        <div class="srp-no"><span>رقم التقرير</span><b dir="ltr">SR-${esc(String(r.id).padStart(5, "0"))}</b><span>${fmt(String(r.created_at || day).slice(0, 10))}</span></div></div>
      <div class="srp-title">${fri ? "تقرير خطبة الجمعة" : "تقرير نشاط"}</div>
      <div class="srp-sec"><div class="srp-h2">أولًا: البيانات</div><div class="srp-g">${cell("الجالية", esc(r.comm))}${cell("اللغة", esc(r.lang))}${cell("المنسق", esc(r.coord))}${cell("الخطيب", esc(r.khatib))}
        ${cell("الرقم المدني للخطيب", `<span dir="ltr">${esc(r.civil)}</span>`)}${cell("المسجد", esc(r.mosque))}${cell("المنطقة", esc(r.area))}${cell("المحافظة", esc(r.gov))}${cell("التاريخ", `${fmt(day)} · ${esc(HJ.format(new Date(day + "T12:00")))}`)}</div></div>
      <div class="srp-sec"><div class="srp-h2">ثانيًا: ${fri ? "الخطبة" : "النشاط"}</div><div class="srp-g">${cell("العنوان", esc(r.title), "w2")}${cell("المحور", esc(d.axis))}${cell("الهدف الرئيس", esc(d.goal), "w3")}</div>
        <div class="srp-two"><div><div class="srp-h3">${fri ? "عناصر الخطبة الأولى" : "محاور النشاط"}</div>${ol(d.first)}</div>${fri ? `<div><div class="srp-h3">عناصر الخطبة الثانية</div>${ol(d.second)}</div>` : ""}</div>
        ${d.evidence ? `<div class="srp-t"><div class="srp-h3">أبرز الأدلة</div><p>${esc(d.evidence).replace(/\n/g, "<br>")}</p></div>` : ""}</div>
      <div class="srp-sec"><div class="srp-h2">ثالثًا: الحضور والأثر</div><div class="srp-g">${cell("عدد المصلين", d.attend ?? "")}${cell("من لغتهم لغة الخطبة", d.lang_pct != null ? d.lang_pct + "%" : "")}${cell("المدة", d.minutes ? d.minutes + " دقيقة" : "")}
        ${cell("الترجمة", tr)}${cell("المهتدون الجدد", d.converts ?? "")}${cell("التسجيل", esc(d.rec || ""))}</div>${d.questions ? `<div class="srp-t"><div class="srp-h3">أسئلة المصلين واحتياجاتهم</div><p>${esc(d.questions)}</p></div>` : ""}</div>
      <div class="srp-sec"><div class="srp-h2">رابعًا: الجودة</div><div class="srp-g">${cell("الالتزام بالوقت", stars(d.r_time))}${cell("التحضير", stars(d.r_prep))}${cell("تفاعل المصلين", stars(d.r_inter))}</div>
        ${d.issues || d.needs ? `<div class="srp-two">${d.issues ? `<div class="srp-t"><div class="srp-h3">ملاحظات أو صعوبات</div><p>${esc(d.issues)}</p></div>` : ""}${d.needs ? `<div class="srp-t"><div class="srp-h3">احتياجات من القسم</div><p>${esc(d.needs)}</p></div>` : ""}</div>` : ""}
        <p class="srp-att">المرفقات: ${(d.files || []).length} ملف</p></div>
      <div class="srp-sec srp-rv"><div class="srp-h2">رأي المشرف</div><p>${rv.opinion ? esc(rv.opinion) : "&nbsp;"}</p>
        <div class="srp-sg"><div><span>الحالة</span><b>${esc(r.status)}</b></div><div><span>المشرف</span><b>${esc(rv.name || "")}</b></div><div><span>التاريخ</span><b>${rv.at ? fmt(String(rv.at).slice(0, 10)) : ""}</b></div><div><span>التوقيع</span><b class="srp-line"></b></div></div></div>
    </div>`; }

  function srpView(id){ const r = srpRow(id); if (!r) return; S.form = { kind:"srpview", id }; const d = r.data || {}, rv = r.review || {}, canRv = S.canWrite;
    const files = (d.files || []).length ? `<div class="srp-files"><b>المرفقات</b>${d.files.map((p, i) => `<button type="button" class="btn btn-ghost" data-wamedia="${esc(p)}">${ei(/\.(webm|ogg|m4a|aac|mp3|wav)$/.test(p) ? "mic" : /\.pdf$/.test(p) ? "doc" : "clip")} مرفق ${i + 1}</button>`).join("")}</div>` : "";
    const rev = canRv ? `<div class="srp-rvf">${fld("srp-op", "رأي المشرف", `<textarea class="f" id="srp-op" rows="3" placeholder="مثال: خطبة موفقة، مع التركيز على الأدلة الصحيحة">${esc(rv.opinion || "")}</textarea>`, "الاعتماد يكتفي بالرأي إن وُجد، والملاحظة تظهر للمنسق في البوابة")}</div>` : "";
    openDrawer(`${r.kind === "خطبة جمعة" ? "تقرير خطبة" : "تقرير نشاط"} · ${r.comm}`, `<div class="check ${r.status === "معتمد" ? "ok" : "warn"}"><b>${esc(r.status)}</b><span>${esc(r.title)}</span></div>${S.srp.sup ? "" : `<p class="s">الرقم المدني يظهر كاملًا للمشرف فقط.</p>`}<div class="srp-wrap">${srpPaper(r)}</div>${files}${rev}`,
      `${canRv ? `<button class="btn btn-primary" type="button" data-srp-rev="معتمد" data-id="${r.id}">اعتماد</button><button class="btn" type="button" data-srp-rev="ملاحظة" data-id="${r.id}">ملاحظة للمنسق</button>` : ""}<button class="btn" type="button" data-srp-pdf="${r.id}">${ei("doc")} PDF</button><button class="btn btn-ghost" data-close>إغلاق</button>`); }

  async function srpPdf(id){ const r = srpRow(id), src = $("#srp-paper"); if (!r || !src) return null;
    await loadScript("https://cdn.jsdelivr.net/npm/html2canvas-pro@1.5.8/dist/html2canvas-pro.min.js"); await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
    await Promise.all(['700 26px Amiri', '400 13px "IBM Plex Sans Arabic"', '700 13px "IBM Plex Sans Arabic"'].map(f => document.fonts.load(f, "تقرير"))).catch(() => {});
    const host = document.createElement("div"); host.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;background:#fff;z-index:-1"; const el = src.cloneNode(true); el.removeAttribute("id"); el.classList.add("srp-a4"); host.appendChild(el); document.body.appendChild(host);
    const cv = await html2canvas(el, { scale:2, width:794, windowWidth:794, backgroundColor:"#ffffff", useCORS:true, logging:false }).finally(() => host.remove());
    const { jsPDF } = window.jspdf, pdf = new jsPDF({ unit:"mm", format:"a4", compress:true }), pw = 210, k = pw / cv.width, pagePx = Math.floor(297 / k);
    /* صفحة واحدة غالبًا: إن زاد الطول قليلًا (حتى 12%) يُصغَّر ليتسع، وإلا يُقسَّم على صفحات */
    if (cv.height <= pagePx * 1.12) { const s = Math.min(1, pagePx / cv.height); pdf.addImage(cv.toDataURL("image/jpeg", .92), "JPEG", (pw - pw * s) / 2, 0, pw * s, cv.height * k * s); }
    else for (let y = 0, i = 0; y < cv.height; y += pagePx, i++) { const h = Math.min(pagePx, cv.height - y), c = document.createElement("canvas"); c.width = cv.width; c.height = h; c.getContext("2d").drawImage(cv, 0, y, cv.width, h, 0, 0, cv.width, h); if (i) pdf.addPage(); pdf.addImage(c.toDataURL("image/jpeg", .92), "JPEG", 0, 0, pw, h * k); }
    return new File([pdf.output("blob")], `Sermon-Report-${String(r.id).padStart(5, "0")}.pdf`, { type:"application/pdf" }); }

  document.addEventListener("click", async ev => { const t = ev.target.closest("[data-srp-open],[data-srp-pdf],[data-srp-rev]"); if (!t) return; ev.preventDefault(); const D = t.dataset;
    if (D.srpOpen) return srpView(D.srpOpen);
    if (D.srpPdf) { const old = t.innerHTML; t.disabled = true; t.textContent = "يجهّز PDF…";
      try { const f = await srpPdf(D.srpPdf); if (!f) throw new Error(); const u = URL.createObjectURL(f), a = document.createElement("a"); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast("نُزّل ملف PDF"); }
      catch (_) { toast("تعذّر تجهيز PDF"); } finally { t.disabled = false; t.innerHTML = old; } return; }
    if (D.srpRev) { const op = $("#srp-op")?.value.trim() || ""; if (D.srpRev === "ملاحظة" && op.length < 3) { $("#srp-op")?.focus(); return toast("اكتب الملاحظة في «رأي المشرف» أولًا"); }
      t.disabled = true; const { data, error } = await sb.rpc("staff_sreport_review", { p_id:+D.id, p_status:D.srpRev, p_opinion:op }); t.disabled = false; if (error) return writeFail(error);
      const r = srpRow(D.id); if (r) { r.status = D.srpRev; r.review = data; } toast(D.srpRev === "معتمد" ? "اعتُمد التقرير" : "أُرسلت الملاحظة للمنسق"); srpView(D.id); render(); } });
  document.addEventListener("change", async ev => { if (ev.target.id !== "srp-m" || !/^\d{4}-\d{2}$/.test(ev.target.value)) return; S.srp.m = ev.target.value; await srpLoad(); render(); });
}
