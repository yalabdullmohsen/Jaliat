/* add373: مدة الخطبة المسموحة من 10 إلى 25 دقيقة (أمر يوسف 18/12/2026). الأقصر أو الأطول تنبيه ظاهر في بطاقة التسجيل. الدروس غير مشمولة. */
const SR_MIN = 600, SR_MAX = 1500;
function srDurWarn(r){ if (!r || r.kind === "lesson" || !r.secs) return "";
  const m = Math.round(r.secs / 60);
  return r.secs < SR_MIN ? `خطبة قصيرة: ${arCount(m, "دقيقة")}، والمسموح 10 دقائق على الأقل` : r.secs > SR_MAX ? `خطبة طويلة: ${arCount(m, "دقيقة")}، والمسموح 25 دقيقة على الأكثر` : ""; }
