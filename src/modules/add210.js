/* ================= v210ب (طلب يوسف 09/12/2026): عمود «إجراءات» في جدول خطباء الجاليات إلى جهة اليسار (آخر عمود) بدل اليمين. */
function khActsLeft(){ const t = document.querySelector("table.kh-t"); if (!t) return;
  const h = t.querySelector("thead tr.kh-h1 th.kh-bh"); if (h && h !== h.parentElement.lastElementChild) h.parentElement.appendChild(h);
  t.querySelectorAll("tbody tr").forEach(tr => { const c = tr.querySelector(":scope > td.kh-bc"); if (c && c !== tr.lastElementChild) tr.appendChild(c); }); }
/* ARC-02: سجل hooks بدل الغلاف (_afterRender210) */
hookOn("afterRender:chain", function(v){ if (v === "khatibs") khActsLeft(); }, "add210:ar1");
{ const st = document.createElement("style"); st.textContent = `.kt.kh-t td.kh-bc{border-inline-start:1px solid var(--color-border)!important}:root .kt.kh-t thead th.kh-bh{border-inline-start:2px solid rgba(255,255,255,.42)!important}`; document.head.appendChild(st); }

/* ================= v210ج (طلب يوسف 09/12/2026): إلغاء قسم «خطباء الاحتياط لكل لغة» من صفحة الخطباء، وترتيب رأس الصفحة.
   القسم يُخفى فقط (بياناته في khatib_reserve هي «المعتمدون بلا مسجد» في قاعدة الخطباء، ولا تُحذف).
   الرأس صفّان: البحث والتصفية، ثم الحالة (العدد والبيانات الناقصة) والإجراءات (طباعة، إضافة خطيب) في جهة واحدة.
   زر «ناقص فقط» المكرر يُخفى لأن شارة «بيانات ناقصة» تؤدي العمل نفسه. */
function khHeadTidy(){ const head = document.querySelector(".kh-head"); if (!head || head.dataset.tidy) return; head.dataset.tidy = "1";
  const bar = head.querySelector(".kh-bar"), top = head.querySelector(".kh-top"); if (!bar) return;
  const row = document.createElement("div"); row.className = "kh-row2";
  const cnt = bar.querySelector(".count"), pr = bar.querySelector("[data-kprint]"), add = bar.querySelector('[data-new="kh"]');
  if (top) [...top.children].forEach(c => row.appendChild(c)); if (cnt) row.appendChild(cnt);
  const sp = document.createElement("span"); sp.className = "sp"; row.appendChild(sp); if (pr) row.appendChild(pr); if (add) row.appendChild(add);
  bar.querySelector(".kh-only")?.remove(); top?.remove(); bar.after(row); }
/* ARC-02: سجل hooks بدل الغلاف (_afterRender210c) */
hookOn("afterRender:chain", function(v){ if (v === "khatibs") khHeadTidy(); }, "add210:ar2");
{ const st = document.createElement("style"); st.textContent = `
.ks-res{display:none!important}
.kh-head{gap:12px}
.kh-head .kh-bar{display:grid;grid-template-columns:minmax(240px,1fr) repeat(3,minmax(130px,190px));gap:10px;align-items:center}
.kh-head .kh-bar .search{min-width:0}.kh-head .kh-bar select{width:100%}
.kh-row2{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.kh-row2 .sp{flex:1}.kh-row2 .count{color:var(--muted);font-size:13px}
.kh-row2 .btn{white-space:nowrap}
@media (max-width:820px){.kh-head .kh-bar{grid-template-columns:1fr 1fr}.kh-head .kh-bar .search,.kh-head .kh-bar select:last-of-type{grid-column:1/-1}.kh-row2 .btn{flex:1}}
@media print{.kh-row2{display:none}}`; document.head.appendChild(st); }
