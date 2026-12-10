/* ================= v243: «المزيد من الرئيسية» =================
   الرئيسية الجديدة (add230: ماذا عليّ اليوم، إحاطة اليوم، اختصاراتي، حالة القسم) صارت فوق البطاقات القديمة
   التي تؤدي الوظيفة نفسها. لا يُحذف شيء: تُنقل البطاقات القديمة المكررة وظيفيًا إلى قسم واحد قابل للطي،
   مطوي افتراضيًا، وحالته محفوظة على الجهاز. ما ليس مكررًا (الأيام السبعة، حسب النوع، المتصلون، آخر التعديلات) يبقى ظاهرًا.
   لا طلبات شبكة جديدة؛ نقل عناصر DOM المرسومة أصلًا فقط (المستمعات بالتفويض على document فتبقى تعمل). */
const HM_KEY = "home-more-open";
/* [المحدِّد داخل #view، المحدِّد بعد النقل، الاسم الظاهر في سطر الملخص] بترتيب الظهور داخل القسم */
const HM_ITEMS = [
  [":scope > .ai-card", ".ai-card", "ملخص اليوم"],
  [":scope > .home > .hx", ".hx", "الترحيب"],
  [":scope > .home > .ht-stats", ".ht-stats", "الأرقام"],
  [":scope > .home > .ht-duo", ".ht-duo", "أولويات اليوم"],
  [":scope > .home > .nf-card", ".nf-card", "ما الجديد"],
  [":scope > .home .home-grid .panel[data-hm-insight]", ".panel[data-hm-insight]", "رؤى ذكية"]
];
function hmOpen(){ try { const v = localStorage.getItem(HM_KEY); return v === "1"; } catch (_) { return false; } }
function homeMore(){
  const V = document.getElementById("view"); if (!V || !V.querySelector(":scope > .ws-top")) return;   // بلا الرئيسية الجديدة: لا شيء مكرر
  const H = V.querySelector(":scope > .home");
  /* «رؤى ذكية» لوحة داخل أعمدة الشبكة بلا صنف خاص: تُعلَّم بعنوانها */
  H?.querySelectorAll(".home-grid .panel").forEach(p => { if ((p.querySelector(":scope > .panel-h h3")?.textContent || "").trim() === "رؤى ذكية") p.dataset.hmInsight = "1"; });
  let D = V.querySelector(":scope > details.hm");
  const found = HM_ITEMS.map(([sel]) => V.querySelector(sel)).filter(el => el && !el.closest("details.hm"));
  if (!D && !found.length) return;
  if (!D) {
    D = document.createElement("details"); D.className = "hm"; D.open = hmOpen();
    D.innerHTML = `<summary class="hm-s"><span class="hm-t"><b>المزيد من الرئيسية</b><small class="hm-l"></small></span><span class="chip hm-n"></span><svg class="hm-c" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></summary><div class="hm-b"></div>`;
    D.addEventListener("toggle", () => { try { localStorage.setItem(HM_KEY, D.open ? "1" : "0"); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } });
    if (H) V.insertBefore(D, H); else V.appendChild(D);
  }
  const B = D.querySelector(".hm-b");
  found.forEach(el => B.appendChild(el));
  /* ترتيب ثابت داخل القسم مهما تأخر رسم بعض البطاقات */
  const order = el => HM_ITEMS.findIndex(x => el.matches(x[1]));
  [...B.children].sort((a, b) => order(a) - order(b)).forEach(el => B.appendChild(el));
  const names = HM_ITEMS.filter(x => [...B.children].some(el => el.matches(x[1]))).map(x => x[2]);
  if (B.querySelector(".mw")) names.splice(names.indexOf("أولويات اليوم") + 1, 0, "لوحتي");
  D.querySelector(".hm-l").textContent = names.join("، ");
  D.querySelector(".hm-n").textContent = String(B.children.length);
  D.hidden = !B.children.length;
}
/* ARC-02: سجل hooks بدل الغلاف (_afterRender243) */
hookOn("afterRender:chain", function(v){ if (v !== "home") return;
  try { homeMore(); } catch (e) { console.warn("homeMore", e); }
  /* بعض بطاقات الرئيسية تُرسم بعد اكتمال التحميل: إعادة تطبيق آمنة (لا تكرر شيئًا) */
  [400, 1500].forEach(ms => setTimeout(() => { if (document.body.dataset.view === "home") try { homeMore(); } catch (e) { logErr("add243:46", e); } }, ms)); }, "add243:ar1");
