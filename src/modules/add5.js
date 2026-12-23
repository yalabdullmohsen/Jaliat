/* اسم العرض «copilot» يفتح «مساعد إنجاز» (add290). النسخ إلى الحافظة دالة عامة */
TITLES.copilot = "Copilot";

async function cpCopy(text){
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) { const t = document.createElement("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand("copy"); } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ } t.remove(); return ok; }
}

