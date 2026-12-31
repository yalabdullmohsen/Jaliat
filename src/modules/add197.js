/* ================= JL-KHT: جدول خطباء الجاليات (طلب يوسف 2026-12-01) =================
   بحث فوري يتجاهل الهمزات والتاء المربوطة والألف المقصورة والتشكيل ويشمل كل الأعمدة مع إبراز المطابق،
   وتصفية بالمنطقة و«ناقص فقط»، وفرز بالضغط على رأس العمود، وشارة «ناقص» لكل خانة فارغة.
   قائمة الحقول الإلزامية KH_REQ هي نفسها في الخادم (kh_missing_keys في docs/migrations/2026-12-01_kh_missing_notify.sql)،
   وتُضاف صفوف الخطباء الناقصة إلى fixRows() فيبقى عدد «البيانات الناقصة» واحدًا في كل مكان. */
const KH_REQ = ["pri", "pph", "pid", "bak", "bph", "bid", "area"];
const KH_L = { pri:"اسم الخطيب الأساسي", pph:"هاتف الأساسي", pid:"مدني الأساسي", bak:"الخطيب الاحتياط", bph:"هاتف الاحتياط", bid:"مدني الاحتياط", area:"المنطقة" };
const khMiss = k => KH_REQ.filter(f => !String(k?.[f] ?? "").trim());
/* التطبيع حرفًا بحرف (ليُعرف موضع المطابقة في النص الأصلي فيُبرز) */
const KH_CH = { "أ":"ا", "إ":"ا", "آ":"ا", "ٱ":"ا", "ء":"ا", "ؤ":"و", "ئ":"ي", "ة":"ه", "ى":"ي" };
const khCh = c => /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/.test(c) ? "" : /[\u0660-\u0669]/.test(c) ? String(c.charCodeAt(0) - 0x660)
  : /[\u06F0-\u06F9]/.test(c) ? String(c.charCodeAt(0) - 0x6F0) : /\s/.test(c) ? " " : (KH_CH[c] || c.toLowerCase());
function khMap(s, digits){ s = String(s ?? ""); let n = ""; const ix = [];
  for (let i = 0; i < s.length; i++) { const c = khCh(s[i]); if (!c || (digits && !/\d/.test(c)) || (c === " " && (!n || n.endsWith(" ")))) continue; n += c; ix.push(i); }
  return { n, ix }; }
const khNorm = s => khMap(s).n.trim();
/* الاستعلام: نص مطبَّع، وأرقامه وحدها إن كان رقمًا (جزء من هاتف أو مدني يُقبل) */
const khQ = q => { const n = khNorm(q); return { n, d:/^[\d\s+\-]+$/.test(n) ? n.replace(/\D/g, "") : "" }; };
const KH_TXT = ["pri", "bak", "mosque", "comm", "label", "area", "gov", "note"], KH_NUM = ["pph", "pid", "bph", "bid"];
const khHit = (k, Q) => !Q.n || [...KH_TXT, ...KH_NUM].some(f => khNorm(k[f]).includes(Q.n)) || (!!Q.d && KH_NUM.some(f => khMap(k[f], true).n.includes(Q.d)));
/* النص مع <mark> حول المطابق (والنص مهرَّب) */
function khHl(s, Q, num){ s = String(s ?? ""); if (!Q || (!Q.n && !Q.d)) return esc(s); const R = [];
  const find = (m, q) => { if (!q) return; let p = m.n.indexOf(q); while (p >= 0) { R.push([m.ix[p], m.ix[p + q.length - 1] + 1]); p = m.n.indexOf(q, p + q.length); } };
  find(khMap(s), Q.n); if (num && Q.d) find(khMap(s, true), Q.d); if (!R.length) return esc(s);
  R.sort((a, b) => a[0] - b[0]); let out = "", at = 0;
  for (const [a, b] of R) { if (b <= at) continue; const a2 = Math.max(a, at); out += esc(s.slice(at, a2)) + `<mark class="kh-hl">${esc(s.slice(a2, b))}</mark>`; at = b; }
  return out + esc(s.slice(at)); }
/* الترتيب الافتراضي: المحافظة (بترتيب GOVS) ثم المنطقة ثم المسجد؛ والفرز بعمود يضع الفارغ آخرًا دائمًا */
const khCmp = (a, b) => String(a ?? "").localeCompare(String(b ?? ""), "ar", { numeric:true });
const khGi = g => { const i = GOVS.indexOf(g); return i < 0 ? 99 : i; };
const khCe = (a, b) => (!String(a ?? "").trim()) - (!String(b ?? "").trim()) || khCmp(a, b);
const khDef = (a, b) => khGi(a.gov) - khGi(b.gov) || khCe(a.gov, b.gov) || khCe(a.area, b.area) || khCe(a.mosque, b.mosque);
function khSort(L, col, dir){ return [...L].sort(([, a], [, b]) => { if (col) { const x = String((col === "comm" ? a.label || a.comm : a[col]) ?? "").trim(), y = String((col === "comm" ? b.label || b.comm : b[col]) ?? "").trim();
    if (!x !== !y) return x ? -1 : 1; const c = khCmp(x, y) * (dir < 0 ? -1 : 1); if (c) return c; } return khDef(a, b); }); }
/* الصفوف بعد كل التصفيات، وعدد الناقص قبل تصفية «ناقص فقط» */
function khRows(f){ const Q = khQ(f.kq || ""), all = [...S.khatibs.entries()];
  const areas = [...new Set(all.map(([, k]) => k).filter(k => !f.kgov || k.gov === f.kgov).map(k => String(k.area || "").trim()).filter(Boolean))].sort(khCmp);
  const area = areas.includes(f.karea) ? f.karea : "";
  const base0 = all.filter(([, k]) => (!f.kgov || k.gov === f.kgov) && (!f.kcomm || k.comm === f.kcomm) && (!area || String(k.area || "").trim() === area));
  const hits = base0.filter(([, k]) => khHit(k, Q)), base = hits.length || !Q.n || Q.d ? hits : base0.filter(([, k]) => qhasNear(KH_TXT.map(f => k[f] || "").join(" "), Q.n));
  const miss = base.filter(([, k]) => khMiss(k).length).length;
  return { Q, areas, area, miss, rows:khSort(f.kmiss ? base.filter(([, k]) => khMiss(k).length) : base, f.ksort, f.kdir) }; }
const KH_MISS = `<span class="kh-miss">ناقص</span>`;
/* أزرار الصف: تعديل بيانات المستفيد، والخطيب المؤقت وملاحظاته، والحذف لصاحب صلاحيته */
function khActs(id){ const t = ktActive(id, TODAY), up = !t && ktFor(id).some(x => x.d_from > TODAY), tip = t ? `خطيب مؤقت: ${t.name} حتى ${fmt(t.d_to)}` : "خطيب مؤقت وملاحظات";
  return `<button type="button" class="kh-ben" data-khben="${esc(id)}" title="تعديل بيانات المستفيد" aria-label="تعديل بيانات المستفيد">${icon("i-users")}</button><button type="button" class="kh-ben kh-kt${t ? " on" : up ? " up" : ""}" data-ktopen="${esc(id)}" title="${esc(tip)}" aria-label="خطيب مؤقت وملاحظات">${KT_ICON}</button>${canKhDel() ? `<button type="button" class="kh-ben kh-del" data-khdel="${esc(id)}" title="حذف" aria-label="حذف">${KH_DEL_ICON}</button>` : ""}`; }
const KH_DEL_ICON = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>`;
function khView(){ const f = S.f, { Q, areas, area, miss, rows } = khRows(f);
  const val = (k, c, num) => { const v = String(k[c] ?? "").trim();
    return !v ? (KH_REQ.includes(c) ? KH_MISS : "") : num ? `<bdi dir="ltr">${khHl(v, Q, true)}</bdi>` : khHl(v, Q); };
  const cell = (k, c, num, g) => `<td class="${(num ? "kh-n" : "kh-x") + (g ? " kh-g" : "")}">` + val(k, c, num) + "</td>";
  const th = (c, l, x) => { const on = f.ksort === c, d = on && f.kdir < 0 ? "descending" : "ascending";
    return `<th${x || ""}${on ? ` aria-sort="${d}"` : ""}><button type="button" class="kh-s${on ? " on" : ""}" data-ksort="${c}" title="فرز">${l}<i aria-hidden="true">${on ? (f.kdir < 0 ? "▼" : "▲") : "↕"}</i></button></th>`; };
  const detail = () => `<table class="kt kh-t" data-cards="م|الأساسي|هاتفه|مدنيه|الاحتياط|هاتف الاحتياط|مدني الاحتياط|الجالية|المسجد|المحافظة|المنطقة|ملاحظات"><thead><tr class="kh-h1"><th rowspan="2" class="kh-i">م</th><th colspan="3" class="kh-g">الخطيب الأساسي</th><th colspan="3" class="kh-g">الخطيب الاحتياط</th>
    ${th("comm", "الجالية", ' rowspan="2" class="kh-g"')}${th("mosque", "المسجد", ' rowspan="2"')}${th("gov", "المحافظة", ' rowspan="2"')}${th("area", "المنطقة", ' rowspan="2"')}${th("note", "ملاحظات", ' rowspan="2"')}${S.canWrite ? `<th rowspan="2" class="kh-bh">إجراءات</th>` : ""}</tr>
    <tr class="kh-h2">${th("pri", "الاسم", ' class="kh-g"')}${th("pph", "الهاتف")}${th("pid", "المدني")}${th("bak", "الاسم", ' class="kh-g"')}${th("bph", "الهاتف")}${th("bid", "المدني")}</tr></thead><tbody>
  ${rows.map(([id, k], i) => `<tr data-open="kh:${esc(id)}"${khMiss(k).length ? ' class="kh-gap"' : ""}><td class="n kh-i">${i + 1}</td>${cell(k, "pri", 0, 1)}${cell(k, "pph", 1)}${cell(k, "pid", 1)}${cell(k, "bak", 0, 1)}${cell(k, "bph", 1)}${cell(k, "bid", 1)}<td class="kh-x kh-g">${khHl(k.label || k.comm, Q)}</td>${cell(k, "mosque")}${cell(k, "gov")}${cell(k, "area")}<td class="kh-x kh-note">${khHl(k.note, Q)}</td>${S.canWrite ? `<td class="kh-bc">${khActs(id)}</td>` : ""}</tr>`).join("")}
  </tbody></table>`;
  const field = (n, body) => `<span data-kh-pdf="${esc(n)}">` + body + "</span>";
  const person = (k, backup) => {
    const names = backup ? ["bak", "bph", "bid"] : ["pri", "pph", "pid"], base = backup ? 4 : 1;
    return `<div class="kh-person"><strong class="kh-person-name">` + field(base, val(k, names[0])) +
      `</strong><div class="kh-person-meta"><span>الهاتف</span>` + field(base+1, val(k, names[1], true)) +
      `<span>المدني</span>` + field(base+2, val(k, names[2], true)) + "</div></div>"; };
  const compact = () => `<table class="kt kh-t kh-compact" data-cards="م|المسجد|الجالية|الخطيب الأساسي|الخطيب الاحتياط|ملاحظات|إجراءات"><thead><tr class="kh-h1"><th class="kh-i" scope="col">م</th>` +
    th("mosque", "المسجد والموقع") + th("comm", "الجالية") + th("pri", "الخطيب الأساسي", ' class="kh-g kh-primary-h"') +
    th("bak", "الخطيب الاحتياط", ' class="kh-g kh-backup-h"') + th("note", "ملاحظات") +
    (S.canWrite ? '<th class="kh-bh" scope="col">إجراءات</th>' : "") + "</tr></thead><tbody>" +
    rows.map(([id, k], i) => {
      const govStart = i > 0 && !f.ksort && rows[i-1][1].gov !== k.gov;
      return `<tr data-open="kh:${esc(id)}" class="${khMiss(k).length ? "kh-gap" : ""}${govStart ? " kh-gov-start" : ""}"><td class="n kh-i">` + field(0, i+1) +
        `</td><td class="kh-x kh-place"><div class="kh-place-name">` + field(8, val(k, "mosque")) +
        `</div><div class="kh-place-meta">` + field(9, val(k, "gov")) + field(10, val(k, "area")) +
        `</div></td><td class="kh-x kh-community">` + field(7, khHl(k.label || k.comm, Q)) + `</td><td class="kh-x kh-g kh-primary">` +
        person(k, false) + `</td><td class="kh-x kh-g kh-backup">` + person(k, true) +
        `</td><td class="kh-note">` + field(11, khHl(k.note,Q)) + "</td>" +
        (S.canWrite ? '<td class="kh-bc">' + khActs(id) + "</td>" : "") + "</tr>";
    }).join("") + "</tbody></table>";
  return `<div class="kh-head"><div class="toolbar kh-bar">
    <div class="search"><svg><use href="#i-search"/></svg><input type="search" id="kq" class="f" placeholder="اسم، هاتف، مدني، مسجد، جالية…" value="${esc(f.kq || "")}" data-fk="kq" autocomplete="off">${f.kq ? `<button type="button" class="kh-clr" data-kclr aria-label="مسح البحث" title="مسح البحث">✕</button>` : ""}</div>
    <select class="f" data-fk="kgov">${opts(GOVS, f.kgov, "كل المحافظات")}</select>
    <select class="f" data-fk="karea">${opts(areas, area, "كل المناطق")}</select>
    <select class="f" data-fk="kcomm">${opts(commNames, f.kcomm, "كل الجاليات")}</select></div>
  <div class="kh-row2"><button type="button" class="kh-cnt${miss ? "" : " ok"}${f.kmiss ? " on" : ""}" data-kmiss aria-pressed="${!!f.kmiss}">${miss ? `بيانات ناقصة: <b class="num">${miss}</b>` : "لا بيانات ناقصة"}</button>${f.kmiss ? `<span class="s">يظهر الآن الناقص فقط، اضغط مرة أخرى لعرض الكل</span>` : ""}<span class="count">${arCount(rows.length, "مسجد")}</span><span class="sp"></span>${f.ksort ? `<button type="button" class="btn" data-ksortreset>ترتيب حسب المحافظة</button>` : ""}<button type="button" class="btn" data-khdetail aria-pressed="${!!f.kdetail}">${f.kdetail ? "عرض مختصر" : "عرض مفصل"}</button><button type="button" class="btn" data-kprint>${icon("i-down")} طباعة / PDF</button>${S.canWrite ? `<button class="btn btn-primary" data-new="kh"><svg width="16" height="16"><use href="#i-plus"/></svg>إضافة خطيب</button>` : ""}</div></div>
  <div class="panel print-area kh-p" id="kh-sheet" style="overflow:hidden"><div class="kt-title">جدول خطباء الجاليات</div><div class="kt-sub">وزارة الشؤون الإسلامية · إدارة العلاقات الخارجية · ${esc(secName())}</div>
  <div class="table-wrap kh-wrap">` + (f.kdetail ? detail() : compact()) + `${rows.length ? "" : `<div class="empty">لا نتائج بهذا البحث أو التصفية.</div>`}</div></div>`; }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-ksort],[data-kmiss],[data-kclr],[data-kprint],[data-khdetail],[data-ksortreset]"); if (!t) return; const D = t.dataset, f = S.f;
  if (D.ksort) { if (f.ksort === D.ksort) f.kdir = f.kdir < 0 ? 1 : -1; else { f.ksort = D.ksort; f.kdir = 1; } return render(); }
  if (D.kmiss !== undefined) { f.kmiss = f.kmiss ? "" : "1"; return render(); }
  if (D.kclr !== undefined) { f.kq = ""; S.focus = "kq"; return render(); }
  if (D.ksortreset !== undefined) { f.ksort = ""; f.kdir = 1; return render(); }
  if (D.khdetail !== undefined) { f.kdetail = f.kdetail ? "" : "1"; return render(); }
  if (D.kprint !== undefined) return khOpenTablePdf(); });
/* «البيانات الناقصة»: صف لكل مسجد جمعة ينقصه شيء، ويفتح «تعديل» نموذج الخطيب على الحقل الناقص */
KH_REQ.forEach(c => { FX_K["kh_" + c] = { l:`${KH_L[c]} ناقص (خطب الجمعة)`, s:`${KH_L[c]} ناقص`, f:"k-" + c }; });
document.addEventListener("click", ev => { const t = ev.target.closest('[data-fxe="kh"]'); if (!t) return; khForm(t.dataset.fxkey); fxFocus(t.dataset.fxf); });
/* نوع الإشعار في إعدادات التنبيهات (يرسله الخادم عند ظهور نقص جديد) */
NK.push(["kh_missing", "نقص جديد في بيانات جدول خطباء الجاليات"]);
