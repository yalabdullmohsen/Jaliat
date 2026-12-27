/* ================= v761 (أمر يوسف 27/12/2026): التحديث إجباري =================
   لا خيار للبقاء على نسخة سابقة. عند صدور نسخة: الصفحة المتاحة تتحدث فورًا، ومن يكتب في نموذج يُمهل ثلاث دقائق (وعشرًا إن أرفق ملفًا لأن الملف لا يُستعاد)
   بعدّاد ظاهر بلا زر إلغاء، ثم تتحدث الصفحة ويعود ما كتبه من الخزنة (add455). ولا يُقطع حفظ جارٍ. */
const UPD = { at:0, t:0, go:false, last:0, w:0, wAt:0 };
/* كل كتابة إلى أي خادم (القاعدة والملفات وOneDrive): عمل من خطوات متتابعة لا يُقطع بينها، فتُشترط خمس ثوانٍ هادئة بعد آخرها */
{ const send = window.fetch; window.fetch = function(u, o){ const m = String(o?.method || u?.method || "GET").toUpperCase(), p = send.apply(this, arguments);
    if (m !== "GET" && m !== "HEAD" && !isRead(String(u?.url || u), o || {})) { UPD.w++; const updEnd = () => { UPD.w--; UPD.wAt = Date.now(); }; p.then(updEnd, updEnd); } return p; }; }
const updSaving = () => UPD.w > 0 || Date.now() - UPD.wAt < 5000;
const updFiles = () => [...document.querySelectorAll("input[type=file]")].some(x => x.files?.length);
const updAsk = () => [...document.querySelectorAll("dialog[open] textarea,dialog[open] input:not([type=checkbox],[type=radio])")].some(x => x.value !== x.defaultValue);   /* نص نافذة السؤال لا يدخل الخزنة */
const updEditing = () => $("#drawer")?.hidden === false || !!document.querySelector("dialog[open]") ||
  [...document.querySelectorAll("#view input:not([type=checkbox],[type=radio],[type=search],[type=file]),#view textarea")].some(x => x.value !== x.defaultValue) ||
  updFiles() || [...document.querySelectorAll("audio,video")].some(x => !x.paused);
function updBar(html){ let b = $("#upd-bar"); if (!b) { b = document.createElement("div"); b.id = "upd-bar"; b.className = "upd-bar"; b.setAttribute("role", "status"); document.body.appendChild(b); } if (b.innerHTML !== html) b.innerHTML = html; }
function updTick(){ if (UPD.go) return;
  const files = updFiles(), left = UPD.at + (files || updAsk() ? 10 : 3) * 6e4 - Date.now(), edit = updEditing();
  if (edit && left > 0) { const s = Math.ceil(left / 1000), mm = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    return updBar(`<b>تحديث إجباري خلال <span class="num" dir="ltr">${esc(mm)}</span>، احفظ الآن</b>${files ? "<span>الملف المرفق يُرفق من جديد إن لم يُحفظ</span>" : ""}`); }
  if (updSaving() && left > -6e5) return updBar("<b>يُحفظ عملك، ثم يتحدث إنجاز</b>");   /* حتى عشر دقائق: رفع نسخة كبيرة أو عمل من خطوات كثيرة */
  clearInterval(UPD.t); UPD.go = true; updBar("<b>جارٍ تحديث إنجاز إلى آخر نسخة</b>"); try { sessionStorage.setItem("upd-at", String(Date.now())); } catch (_) { /* التخزين غير متاح */ }
  setTimeout(() => location.reload(), edit ? 900 : 150); }   /* 900: مهلة حفظ آخر ما كُتب في الخزنة */
/* تحديثان في خمس دقائق على الأكثر واحد: لا دوران إن اختلفت خوادم النشر لحظة، والثاني يُطبَّق بعدها لا يُترك */
function updForce(){ if (UPD.at || UPD.go) return; let was = 0; try { was = +sessionStorage.getItem("upd-at") || 0; } catch (_) { /* التخزين غير متاح */ }
  UPD.at = Date.now(); const updGo = () => { UPD.at = Date.now(); UPD.t = setInterval(updTick, 1000); updTick(); }, wait = was + 3e5 - Date.now(); if (wait > 0 && wait <= 3e5) setTimeout(updGo, wait); else updGo(); }
if ("serviceWorker" in navigator) {
  /* أول تثبيت على الجهاز ليس تحديثًا، وما بعده تحديث. العلامة لصفحة فُتحت بتحديث قسري: لا عامل يتحكم فيها وهو مثبّت من قبل */
  const worker = navigator.serviceWorker, updSeen = on => { try { if (on) localStorage.setItem("sw-on", "1"); return localStorage.getItem("sw-on") === "1"; } catch (_) { return false; } }; let had = !!worker.controller || updSeen(); if (had) updSeen(true);
  worker.addEventListener("controllerchange", () => { if (had) updForce(); had = true; updSeen(true); });
  const updCheck = async () => {
    if (Date.now() - UPD.last < (document.hidden ? 10 * 6e4 : 6e4)) return; UPD.last = Date.now();
    try { const r = await worker.getRegistration(); if (!r) return; await r.update(); r.waiting?.postMessage({ type:"ACTIVATE_APP_UPDATE" }); } catch (_) { /* لا اتصال: يُعاد الفحص لاحقًا، وفتح النظام لا يعتمد عليه */ } };
  setTimeout(updCheck, 4000); setInterval(updCheck, 2 * 6e4);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void updCheck(); }); addEventListener("online", updCheck);
}
