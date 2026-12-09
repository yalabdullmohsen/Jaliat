/* v213 (ENJ-ARC-05، حرج مالي): جلب كامل على دفعات بدل الحدود الثابتة.
   السبب المثبت: الخادم يعيد 1000 صف حدًا أقصى لأي طلب مهما كان limit (Content-Range: 0-999/*)، فكانت كشوف المكافآت (2284 صفًا)
   تُعرض منها 1000 فقط بصمت. sbAll يطلب العدد الكامل (count=exact) ويجلب على دفعات بترتيب ثابت (مع مفتاح فريد) حتى يكتمل،
   ويعيد complete=false إن لم يطابق المجلوب العدد، فلا تُحسب إجماليات مالية أو تُعتمد كشوف أو تُصدَّر تقارير على بيانات ناقصة.
   لا يعتمد على رفع Max Rows: يعمل مع أي حد للخادم (يتقدم بعدد ما وصل فعلًا لا بحجم الدفعة). */
async function sbAll(table, opt){
  const o = opt || {}, select = o.select || "*", key = o.key || "id", page = o.page || 1000, max = o.max || 200000;
  const order = [...(o.order || [])]; if (!order.some(x => x[0] === key)) order.push([key, true]);
  const out = []; let total = null, from = 0;
  while (from < max) {
    let q = sb.from(table).select(select, from === 0 ? { count:"exact" } : undefined);
    if (o.filter) q = o.filter(q);
    for (const [c, asc] of order) q = q.order(c, { ascending:asc !== false });
    const { data, error, count } = await q.range(from, Math.min(from + page, max) - 1);
    if (error) return { data:out, error, complete:false, count:total };
    if (from === 0 && typeof count === "number") total = count;
    const n = (data || []).length; out.push(...(data || [])); from += n;
    if (!n || (total != null && out.length >= Math.min(total, max))) break;
  }
  const want = total == null ? null : Math.min(total, max);
  const complete = want == null ? null : out.length === want && total <= max;
  if (complete === false && typeof logErr === "function") logErr("sbAll", new Error(`${table}: ${out.length}/${total}`));
  return { data:out, error:null, complete, count:total };
}
/* حارس مالي: لا إجمالي ولا اعتماد ولا تصدير لكشوف المكافآت إن كان الجلب ناقصًا */
function rhGuard(){ if (RH.complete === false) { toast("بيانات المكافآت لم تكتمل في الجلب؛ لا يمكن الاحتساب أو الاعتماد أو التصدير. أعد التحميل"); return false; } return true; }
