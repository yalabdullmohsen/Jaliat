/* v213 (ENJ-ARC-05، حرج مالي): جلب كامل على دفعات بدل الحدود الثابتة.
   السبب المثبت: الخادم يعيد 1000 صف حدًا أقصى لأي طلب مهما كان limit (Content-Range: 0-999/*)، فكانت كشوف المكافآت (2284 صفًا)
   تُعرض منها 1000 فقط بصمت. sbAll يطلب العدد الكامل (count=exact) ويجلب على دفعات بترتيب ثابت (مع مفتاح فريد) حتى يكتمل،
   ويعيد complete=false إن لم يطابق المجلوب العدد، فلا تُحسب إجماليات مالية أو تُعتمد كشوف أو تُصدَّر تقارير على بيانات ناقصة.
   لا يعتمد على رفع Max Rows: يعمل مع أي حد للخادم (يتقدم بعدد ما وصل فعلًا لا بحجم الدفعة). */
async function sbAllOnce(table, o){
  const select = o.select || "*", key = o.key || "id", page = o.page || 1000, max = o.max || 200000, tries = o.tries ?? 2;
  const order = [...(o.order || [])]; if (!order.some(x => x[0] === key)) order.push([key, true]);
  const seen = new Map(); let total = null, from = 0, unstable = false;
  while (from < max) {
    let res = null;
    for (let t = 0; t <= tries; t++) {
      let q = sb.from(table).select(select, { count:"exact" });
      if (o.filter) q = o.filter(q);
      for (const [c, asc] of order) q = q.order(c, { ascending:asc !== false });
      res = await q.range(from, Math.min(from + page, max) - 1);
      if (!res.error) break;
      if (t < tries) await new Promise(r => setTimeout(r, (o.delay ?? 400) * (t + 1)));
    }
    if (res.error) return { data:[...seen.values()], error:res.error, complete:false, count:total };
    if (typeof res.count === "number") { if (total == null) total = res.count; else if (res.count !== total) unstable = true; }
    const rows = res.data || []; for (const r of rows) { const k = r[key]; if (seen.has(k)) unstable = true; seen.set(k, r); }
    from += rows.length;
    if (!rows.length || (total != null && from >= Math.min(total, max))) break;
  }
  const data = [...seen.values()], want = total == null ? null : Math.min(total, max);
  const complete = want == null ? null : !unstable && data.length === want && total <= max;
  return { data, error:null, complete, count:total, unstable };
}
/* محاولتان كاملتان: إن تغيّرت البيانات أثناء الترقيم (إضافة/حذف) أو اختلف العدد تُعاد القراءة مرة؛ وإلا يُعلَّم الناتج غير مكتمل */
async function sbAll(table, opt){
  const o = opt || {}; let r = await sbAllOnce(table, o);
  if (r.complete === false && !r.error && !(o.max && r.count > o.max)) r = await sbAllOnce(table, o);
  if (r.complete === false && typeof logErr === "function") logErr("sbAll", new Error(`${table}: ${r.data.length}/${r.count}${r.unstable ? " unstable" : ""}${r.error ? " | " + String(r.error.message || r.error.code || r.error).slice(0, 160) : ""}`));
  if (table === "sermons") SR.complete = !r.error && r.complete !== false;
  return r;
}
/* حارس مالي: لا إجمالي ولا اعتماد ولا تصدير لكشوف المكافآت إن كان الجلب ناقصًا */
function rhGuard(){ if (RH.complete === false) { toast("بيانات المكافآت لم تكتمل في الجلب؛ لا يمكن الاحتساب أو الاعتماد أو التصدير. أعد التحميل"); return false; } return true; }
