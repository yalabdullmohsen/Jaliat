// جدولة مزامنة وثيقة الذاتية (B17، settings.wq_sync_schedule): دالة نقية يشترك فيها الجسر 3.0.1 (الخلفية) ولوحة المراقبة في «إنجاز»
// (src/modules/add312.js نسخة مطابقة للدالة plan يفحص تطابقها tools/tests/bridge-301.test.js). لا شبكة ولا تخزين.
// الفترة: work_every_min في أيام العمل (work_days، الأحد = 0) بين work_from وwork_to بتوقيت tz، وإلا off_every_min. معطّلة ما لم تكن enabled = true.
const WQSCHED = (() => {
  const hm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || "")); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
  // فرق المنطقة الزمنية بالدقائق عند اللحظة t (الكويت +180 ثابت؛ Intl للعموم)
  const offMin = (tz, t) => { try { const p = {}; for (const x of new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(t))) p[x.type] = x.value;
    return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - Math.floor(t / 60000) * 60000) / 60000); } catch (_) { return 180; } };
  const every = (s, t, off) => { const L = new Date(t + off * 60000), day = L.getUTCDay(), m = L.getUTCHours() * 60 + L.getUTCMinutes(), a = hm(s.work_from), b = hm(s.work_to);
    const work = (Array.isArray(s.work_days) ? s.work_days : []).map(Number).includes(day) && a != null && b != null && m >= a && m < b;
    return Math.max(5, Math.min(1440, Math.round(+(work ? s.work_every_min : s.off_every_min)) || (work ? 15 : 60))); };
  // { enabled, due, next }: الموعد القادم أول دقيقة t بعد آخر مزامنة يكون فيها (t − آخر مزامنة) ≥ فترة الجدولة السارية عند t
  function plan(s, lastIso, now) {
    if (!s || typeof s !== "object" || s.enabled !== true) return { enabled: false, due: false, next: null };
    // 3.0.2: daily_at «HH:MM» مرة واحدة في أيام العمل (work_days)، ولا شيء في غيرها؛ وتعويض في اليوم نفسه إن فات الموعد (الجهاز نائم)
    const dm = hm(s.daily_at);
    if (dm != null) {
      const dn = Date.parse(lastIso || ""), lastOk = dn > 0 && dn <= now + 3600e3 ? dn : 0, off0 = offMin(s.tz || "Asia/Kuwait", now), L = new Date(now + off0 * 60000);
      const days = (Array.isArray(s.work_days) ? s.work_days : []).map(Number), mid = k => Date.UTC(L.getUTCFullYear(), L.getUTCMonth(), L.getUTCDate() + k);
      const slot = k => mid(k) - off0 * 60000 + dm * 60000, isDay = k => days.includes(new Date(mid(k)).getUTCDay());
      const today = isDay(0) && slot(0) <= now ? slot(0) : null, due = today != null && lastOk < today;
      let next = null; for (let k = 0; k < 8 && next == null; k++) if (isDay(k) && slot(k) > now) next = slot(k);
      return { enabled: true, due, next: due ? now : next };
    }
    const last = Date.parse(lastIso || "");
    if (!(last > 0) || last > now + 3600e3) return { enabled: true, due: true, next: now };
    const off = offMin(s.tz || "Asia/Kuwait", now), end = last + 2 * 864e5;
    let t = last + 5 * 60000;
    while (t < end && t - last < every(s, t, off) * 60000) t += 60000;
    return { enabled: true, due: now >= t, next: t };
  }
  return { plan, hm };
})();
if (typeof module !== "undefined") module.exports = WQSCHED;
