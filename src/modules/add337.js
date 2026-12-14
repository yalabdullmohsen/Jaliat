/* v345 (طلب المالك 14/12/2026: «سهّل النظام ورتّبه»): على الجوال (≤700) لوحة «مساعد إنجاز» تغطي الشاشة كلها،
   وكانت تبقى مفتوحة بعد الانتقال لشاشة أخرى فتُخفيها. القاعدة العامة: أي انتقال على الجوال يغلق اللوحة أولًا. */
const _go337 = go;
go = function(...a){
  try { if (typeof iaMobile === "function" && iaMobile() && typeof IA === "object" && IA && IA.open) iaToggle(false); }
  catch (e) { logErr("add337:ia", e); }
  return _go337(...a);
};
