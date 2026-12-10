/* v218 (OPS-01): مركز صحة النظام للمدير: المهام المجدولة (آخر نجاح وفشل ومدة)، المهام الدورية في المتصفح، والأحداث المفتوحة بخطورتها وإجراءها.
   المصدر health_summary() في الخادم؛ health_check() يعمل كل ساعة ويُشعر المدير مرة لكل حدث حرج. */
const hcT = t => t ? fmtTime(t) : "—";
async function healthOpen(){
  if (!S.admin) return toast("للمدير فقط");
  const { data:h, error } = await sb.rpc("health_summary"); if (error) return writeFail(error);
  if (h && h.scope === "dept") return openDrawer("صحة النظام", `<div class="panel"><p class="s">تفاصيل صحة النظام (المهام المجدولة والأحداث) لمديري الإدارة العامة؛ مؤشرات قسمك في غرفة التحكم أدناه.</p></div>`, `<button class="btn btn-ghost" data-close>إغلاق</button>`);
  const ev = (h.events || []), open = ev.filter(e => e.status === "مفتوح");
  const sev = s => s === "حرج" ? "chip warn" : s === "تحذير" ? "chip" : "chip ok";
  const evRows = ev.map(e => `<tr><td><span class="${sev(e.severity)}">${esc(e.severity)}</span></td><td>${esc(e.source)}</td><td>${esc(e.message)}<div class="s">${esc(e.action || "")}</div></td><td>${esc(e.status)}</td><td>${e.hits}</td><td><span style="white-space:nowrap">${esc(hcT(e.last_seen))}</span></td></tr>`).join("");
  const jobRows = (h.jobs || []).map(j => { const bad = j.last_fail && (!j.last_ok || j.last_fail > j.last_ok);
    return `<tr><td dir="ltr">${esc(j.name)}</td><td dir="ltr">${esc(j.schedule)}</td><td>${esc(hcT(j.last_ok))}</td><td>${bad ? `<span class="chip warn">${esc(hcT(j.last_fail))}</span>` : esc(hcT(j.last_fail))}</td><td>${j.last_ms ?? "—"}</td></tr>`; }).join("");
  const lsRows = (h.leases || []).map(l => `<tr><td dir="ltr">${esc(l.name)}</td><td>${esc(hcT(l.last_ok))}</td><td>${l.last_err ? esc(l.last_err) : "—"}</td><td>${l.runs}</td></tr>`).join("");
  openDrawer("صحة النظام", `<div class="panel"><p><b>${open.length ? arCount(open.length, "حدث", { adj:"مفتوح" }) : "لا أحداث مفتوحة"}</b> · آخر فحص ${esc(hcT(h.checked_at))} · الإصدار ${esc(String(typeof CHANGELOG !== "undefined" ? CHANGELOG[0]?.[0] || "" : ""))}</p>
    <h3>الأحداث</h3><div style="overflow:auto"><table class="tbl"><thead><tr><th>الخطورة</th><th>المصدر</th><th>الحدث والإجراء</th><th>الحالة</th><th>التكرار</th><th>آخر ظهور</th></tr></thead><tbody>${evRows || `<tr><td colspan="6">لا أحداث</td></tr>`}</tbody></table></div>
    <h3>المهام المجدولة</h3><div style="overflow:auto"><table class="tbl"><thead><tr><th>المهمة</th><th>الجدولة</th><th>آخر نجاح</th><th>آخر فشل</th><th>المدة (م.ث)</th></tr></thead><tbody>${jobRows}</tbody></table></div>
    <h3>المهام الدورية في المتصفح</h3><div style="overflow:auto"><table class="tbl"><thead><tr><th>المهمة</th><th>آخر نجاح</th><th>آخر خطأ</th><th>التشغيلات</th></tr></thead><tbody>${lsRows || `<tr><td colspan="4">لا بيانات</td></tr>`}</tbody></table></div></div>`); }
const _vBackups216 = vBackups;
vBackups = function(){ const h = _vBackups216();
  return S.admin ? `<div class="panel" style="margin-bottom:12px"><div class="toolbar" style="margin:0"><span class="count">صحة النظام: المهام المجدولة والنسخ والأخطاء والتنبيهات.</span><button type="button" class="btn btn-ghost" data-health>فتح صحة النظام</button></div></div>` + h : h; };
const _palAll216 = palAll;
palAll = function(){ const A = _palAll216(); if (S.admin) A.push({ g:"إجراءات", t:"صحة النظام", s:"المهام المجدولة والتنبيهات", ic:"i-lock", run:healthOpen, txt:"صحة النظام مراقبة تنبيهات مهام مجدولة نسخ احتياطي اخطاء" }); return A; };
document.addEventListener("click", ev => { if (ev.target.closest("[data-health]")) { ev.preventDefault(); healthOpen(); } });
if (location.hash === "#health") setTimeout(() => { try { if (S.admin) healthOpen(); } catch (e) { logErr("add216:24", e); } }, 4000);
