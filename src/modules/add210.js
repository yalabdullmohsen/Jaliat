/* ================= v210ب (طلب يوسف 09/12/2026): عمود «إجراءات» في جدول خطباء الجاليات إلى جهة اليسار (آخر عمود) بدل اليمين. */
function khActsLeft(){ const t = document.querySelector("table.kh-t"); if (!t) return;
  const h = t.querySelector("thead tr.kh-h1 th.kh-bh"); if (h && h !== h.parentElement.lastElementChild) h.parentElement.appendChild(h);
  t.querySelectorAll("tbody tr").forEach(tr => { const c = tr.querySelector(":scope > td.kh-bc"); if (c && c !== tr.lastElementChild) tr.appendChild(c); }); }
const _afterRender210 = afterRender;
afterRender = function(v){ _afterRender210(v); if (v === "khatibs") khActsLeft(); };
{ const st = document.createElement("style"); st.textContent = `.kt.kh-t td.kh-bc{border-inline-start:2px solid var(--kh-sep)!important}:root .kt.kh-t thead th.kh-bh{border-inline-start:2px solid rgba(255,255,255,.42)!important}`; document.head.appendChild(st); }
