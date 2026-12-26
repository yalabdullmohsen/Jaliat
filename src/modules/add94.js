/* ================= v94: صفحة الموافقات مرتبة (طلب يوسف «حطه في مكان خاص في الموافقات المنتهية، خل كل شيء مرتب») ================= */
/* ثلاثة أقسام بعددها: سارية، ثم تنتهي خلال 30 يومًا، ثم منتهية. المنتهية في مكانها الخاص فقط (لا تظهر في السارية)،
   وغير المجدَّدة وحدها، مرتبة من الأحدث انتهاءً، ولكل واحدة الجالية والمنسق وتاريخ الانتهاء وعدد أنشطتها.
   الإشعار المؤرشف تلقائيًا للمنتهية يبقى كما هو (لا إشعار جديد هنا). */
const AP_SOON = WARN_DAYS;
const apCat = d => !d.end ? "valid" : d.end < TODAY ? "expired" : diffDays(TODAY, d.end) <= AP_SOON ? "soon" : "valid";
const apComm = d => d.comm || S.E.find(e => e.doc === d.no)?.comm || "";
/* جُدِّدت: موافقة أحدث للجالية نفسها سارية، تبدأ قرب انتهاء هذه أو بعده */
const apRenewed = d => { const c = apComm(d); return !!c && S.docs.some(x => x !== d && x.end && x.end >= TODAY && apComm(x) === c && (x.start || x.date || "") >= addDays(d.end, -60)); };
function apGroups(){ const G = { valid:[], soon:[], expired:[], renewed:0 };
  for (const d of S.docs) { const k = apCat(d); if (k === "expired" && apRenewed(d)) { G.renewed++; continue; } G[k].push(d); }
  G.expired.sort((a, b) => (b.end || "").localeCompare(a.end || "")); return G; }
function apExpired(G){ if (!G.expired.length) return `<div class="empty">لا موافقات منتهية غير مجدَّدة ✓${G.renewed ? ` (${G.renewed} منتهية جُدِّدت بموافقة أحدث)` : ""}</div>`;
  return `<div class="panel ap-exp"><div class="panel-h"><h3>موافقات منتهية لم يصل تجديدها</h3><span class="s">من الأحدث انتهاءً${G.renewed ? ` · لا تشمل ${G.renewed} جُدِّدت بموافقة أحدث` : ""}</span></div><div class="pv-list">${G.expired.map(d => {
    const x = rtBuild(d), c = x.coords[0], n = x.acts.length;
    return `<div class="pv-r"><div class="pv-n"><b>${esc(x.comm || "جالية غير محددة")} · الموافقة <bdi dir="ltr">${esc(d.no)}</bdi></b>
      <span>${c ? `${esc(c.name)} · <bdi dir="ltr">${esc(c.phone)}</bdi>` : "لا يوجد رقم منسق لهذه الجالية"}</span>
      <span class="s">انتهت ${fmt(d.end)} (${arAgoDays(-diffDays(TODAY, d.end))}) · ${n ? `${arCount(n, "نشاط", { adj:"مرتبط" })}` : "بلا أنشطة مرتبطة"}</span></div>
      <div class="pv-b"><button type="button" class="btn btn-ghost" data-open="doc:${esc(d.no)}">التفاصيل</button></div></div>`; }).join("")}</div></div>`; }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-aptab]"); if (t) { S.f.aptab = t.dataset.aptab; render(); } });
