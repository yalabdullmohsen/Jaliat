/* ================= v180: بلا «جسر إنجاز» — واتساب يفتح في تطبيق واتساب مباشرة (طلب يوسف 28/11/2026)
   - أُلغيت كل بطاقات وأزرار تركيب الجسر وتنزيله وتحديثه في كل الصفحات.
   - كل زر واتساب في النظام يفتح تطبيق واتساب مباشرة (whatsapp://) والرسالة جاهزة؛ على الجوال wa.me يفتح التطبيق نفسه.
   - الإرسال المتتابع (next) يبقى بشريط «التالي» الصغير كما في v99.
   ملفات الجسر في المستودع باقية كما هي (لم يُطلب حذفها). ================= */
function waApp(n, text){ const t = text ? encodeURIComponent(text) : "";
  if (isTouchDev()) return window.open(`https://wa.me/${n}${t ? "?text=" + t : ""}`, "_blank", "noopener");
  const a = document.createElement("a"); a.href = `whatsapp://send?phone=${n}${t ? "&text=" + t : ""}`; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); }
function waInside(phone, text, next, name){ const n = waNum(phone); if (!n) return toast("رقم الهاتف غير صحيح. اكتبه مع رمز الدولة إن كان خارج الكويت.");
  waApp(n, text);
  $("#wa-next")?.remove(); if (typeof next !== "function") return;
  document.body.insertAdjacentHTML("beforeend", `<div id="wa-next" class="wa-next" role="status"><span>فُتح واتساب${name ? ` إلى ${esc(name)}` : ""}. بعد الإرسال:</span><button type="button" class="btn btn-primary" data-wanext>التالي</button><button type="button" class="btn btn-ghost" data-wastop>إنهاء</button></div>`);
  window.__waNext = next; }
function waGo(phone, text, next, name) { return waInside(phone, text, next, name); }

/* أي رابط واتساب مكتوب داخل الصفحات (wa.me أو واتساب ويب) يفتح التطبيق مباشرة */
document.addEventListener("click", ev => { const a = ev.target.closest('a[href*="wa.me/"],a[href*="web.whatsapp.com"],a[href*="api.whatsapp.com"]'); if (!a) return;
  try { const u = new URL(a.href); const n = (u.pathname.match(/\d{8,}/) || [])[0] || u.searchParams.get("phone") || ""; if (!n) return;
    ev.preventDefault(); ev.stopPropagation(); waApp(n, u.searchParams.get("text") || ""); } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ } }, true);

/* بطاقة «ركّب الجسر» في الرئيسية: أُلغيت */
function bridgeCard() { return ""; }

/* صفحة «واتساب القسم»: فتح التطبيق مباشرة، أو مراسلة رقم */
function vWhatsApp(){
  return `<div class="panel wa180"><div class="panel-b"><span class="wa180-i">${ei("wa")}</span><div><b>واتساب القسم</b><span class="s">يفتح في تطبيق واتساب مباشرة.</span></div>
    <button type="button" class="btn btn-primary" data-wa180open>${ei("wa")}فتح تطبيق واتساب</button></div>
    <form class="wa180-f" data-wa180><input class="f" name="p" inputmode="tel" dir="ltr" placeholder="رقم الهاتف" autocomplete="off"><input class="f" name="t" placeholder="الرسالة (اختياري)"><button class="btn" type="submit">مراسلة</button></form></div>`; }
document.addEventListener("click", ev => { if (ev.target.closest("[data-wa180open]")) { ev.preventDefault(); location.href = isTouchDev() ? "https://wa.me/" : "whatsapp://"; } });
document.addEventListener("submit", ev => { const f = ev.target.closest("[data-wa180]"); if (!f) return; ev.preventDefault(); waOpen(f.p.value, f.t.value); });

