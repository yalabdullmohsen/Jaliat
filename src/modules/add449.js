/* ================= v669 (أمر يوسف 23/12/2026): منصة أوضح وأوحد =================
   1) howBox: الشرح الطويل أسفل الشاشات يُطوى تحت سؤال واحد بدل فقرة تزاحم العمل.
   2) arFix: نص الخادم بعدّ سليم وتاريخ مقروء («خلال 1 يوم» ← «خلال يوم واحد»، «2026-12-25» ← «25/12/2026»).
   3) «الملف الشامل» يُبحث فيه من شاشته مباشرة (خطيب أو منسق أو جالية أو مسجد)، لا من لوحة الأوامر وحدها. */
/* يفتح <details> فقط: يُغلقه المستدعي بعد نصه */
const howBox = q => `<details class="how-b"><summary>${esc(q)}</summary>`;

const AR_FIX = [["يوم", "يوم"], ["نشاط", "نشاط"], ["حجز", "حجز"], ["طلب", "طلب"], ["خطبة", "خطبة"], ["كتاب", "كتاب"]];
function arFix(v){ let s = String(v ?? "").replace(/(^|[^\d-])(\d{4}-\d{2}-\d{2})(?![\d-])/g, (m, a, d) => a + fmt(d));
  for (const [w, n] of AR_FIX) s = s.replace(new RegExp(`(^|[^\\d.,/])((?:خلال|بعد|بـ|لـ|في) )?(\\d+) ${w}(?![\\u0621-\\u0652])`, "g"), (m, a, p, d) => { const c = arCount(+d, n, { acc:!!p });
    return a + (p === "لـ " && /^[^\d]/.test(c) ? "ل" + c : (p || "") + c); });
  return s; }

/* ---------- الملف الشامل: بحث واختيار ---------- */
function pfAll(){ const L = [];
  for (const c of S.comms || []) L.push({ k:"comm", id:c.name, t:c.name, s:P3_K.comm });
  (S.coords || []).forEach((c, i) => c.status !== "سابق" && L.push({ k:"co", id:i, t:c.name, s:[P3_K.co, c.comm].filter(Boolean).join("، ") }));
  for (const m of S.mosques || []) L.push({ k:"mos", id:m.id, t:"مسجد " + m.name, s:[P3_K.mos, m.area].filter(Boolean).join("، ") });
  if (p3Fri()) p3KhPeople(() => true).forEach(p => L.push({ k:"kh", id:p.id, t:p.name, s:P3_K.kh }));
  return L.filter(x => x.t); }
function pfList(q){ const W = nkey(q || "").split(/\s+/).filter(Boolean); if (!W.length) return "";
  const L = pfAll().filter(x => { const h = nkey(x.t + " " + x.s); return W.every(w => h.includes(w)); });
  return L.length ? `<p class="s">${esc(L.length > 30 ? "أول 30 نتيجة، أكمل الاسم لتضييقها" : arCount(L.length, "نتيجة"))}</p><div class="pf-l">` + L.slice(0, 30).map(x => p3Chip({ k:x.k, id:x.id, l:x.t, why:x.s })).join("") + `</div>` : `<div class="empty">لا نتيجة بهذا الاسم.</div>`; }
function pfPick(){ return `<div class="panel pf-b"><h3>ابحث عن ملف</h3><p class="s">كل ما يخص خطيبًا أو منسقًا أو جالية أو مسجدًا في صفحة واحدة: البيانات والأنشطة والتصاريح والخطب والمهام.</p>
  <div class="search"><svg aria-hidden="true"><use href="#i-search"/></svg><input class="f" id="pf-q" type="search" placeholder="اكتب الاسم…" aria-label="ابحث عن خطيب أو منسق أو جالية أو مسجد" value="${esc(P3.q || "")}"></div><div id="pf-r">` + pfList(P3.q) + `</div></div>`; }
document.addEventListener("input", ev => { if (ev.target.id !== "pf-q") return; P3.q = ev.target.value; const r = $("#pf-r"); if (r) r.innerHTML = pfList(P3.q); });
