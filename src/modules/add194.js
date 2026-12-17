/* ================= v194 (JL-PV-INBOX): «ما ينتظرك» في صفحة بوابة إنجاز (طلب يوسف 1/12/2026: سهّل ووضّح استقبال الطلبات للموظفين)
   بدل المربعات المتفرقة: بطاقة واحدة أعلى الصفحة تجمع كل ما وصل من البوابة ويحتاج إجراء الموظف، كل نوع في سطر
   بعدده وشرح قصير وزر «فتح» يذهب لتبويبه مباشرة. وعند فتح الصفحة يُفتح تلقائيًا أول نوع فيه شيء جديد. ================= */
const pvInbox194 = () => { const n = (f, d) => { try { return f() || 0; } catch (_) { return d || 0; } };
  return [
    { k:"inbox", ic:"i-inbox", t:"طلبات المنسقين", s:"أنشطة وتجديد وتغيير، ونسيان الرقم السري، وقرارات لم يُبلَّغ أصحابها", n:n(() => (S.pin || []).length) },
    { k:"sign", ic:"i-users", t:"طلبات حساب جديد", s:"منسق أو شيخ طلب دخول البوابة، وافق أو ارفض", n:n(() => (S.psign || []).filter(g => g.status === "pending").length) },
    { k:"upd", ic:"i-edit", t:"طلبات تحديث بيانات", s:"المنسق عدّل بيانات جاليته أو فريقه، راجع ووافق", n:n(() => (S.pupd || []).filter(q => q.status === "pending").length) },
    { k:"srec", ic:"i-mic", t:"تسجيلات خطب ودروس جديدة", s:"استمع واطّلع، والترجمة العربية جاهزة", n:n(() => (S.srecs || []).filter(r => !r.reviewed_at).length) },
    { k:"sermr", ic:"i-doc", t:"تقارير خطب جديدة", s:"تقرير المنسق عن خطبة الجمعة، أبدِ رأيك", n:n(() => (S.srp?.rows || []).filter(r => r.status === "جديد").length) },
    { k:"reps", ic:"i-doc", t:"تقارير المنسقين الشهرية", s:"تقارير لم تُقرأ بعد", n:n(() => (S.creps || []).filter(r => !r.seen_at).length) },
  ]; };
const pvInboxCard194 = L => { const P = L.filter(x => x.n > 0), tot = P.reduce((a, x) => a + x.n, 0);
  return `<div class="panel pvx"><div class="pvx-h"><b>${tot ? `ما ينتظرك من البوابة <span class="num pvx-t">${tot}</span>` : "لا يوجد شيء بانتظارك من البوابة"}</b>${tot ? "" : `<span class="s">كل الطلبات والتسجيلات تمت مراجعتها ✓</span>`}</div>
    ${P.map(x => `<button type="button" class="pvx-r${S.f.pvt === x.k ? " on" : ""}" data-pvt="${x.k}"><span class="pvx-n num">${x.n}</span><span class="pvx-tx"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span><span class="btn btn-primary pvx-go">فتح</span></button>`).join("")}</div>`; };
const _vPortal194 = vPortal;
vPortal = function(){ const L = pvInbox194();
  if (!S.f.pvt) { const f = L.find(x => x.n > 0); S.f.pvt = f ? f.k : "comms"; }
  let h = _vPortal194();
  /* المربعات القديمة تُستبدل بالبطاقة، وأزرار التبويبات تبقى للوصول لكل شيء */
  h = /<div class="wq-tiles pv-t">[\s\S]*?<\/div>/.test(h) ? h.replace(/<div class="wq-tiles pv-t">[\s\S]*?<\/div>/, pvInboxCard194(L)) : pvInboxCard194(L) + h;
  return h; };
