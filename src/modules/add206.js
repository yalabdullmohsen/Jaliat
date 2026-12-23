/* v206: «حفظ نسخة من بياناتي» لكل موظف (لا للمدير وحده): إكسل بكل ما يتيحه له النظام وفق صلاحياته.
   الخادم: my_export() بصلاحيات المستدعي، فتطبَّق سياسات الصفوف والأقسام نفسها التي تحكم ما يراه في الشاشات. */
const MYX_NAMES = { acts:"الأنشطة", khatibs:"خطباء الجمعة", khatib_bank:"الحسابات البنكية", khatib_reserve:"الخطباء الاحتياط", khatib_swaps:"تبديل الخطباء",
  khatib_links:"روابط الخطباء", bookings:"حجوزات القاعات", halls:"القاعات", notes:"الملاحظات", my_notes:"ملاحظاتي", tasks:"المهام", task_replies:"ردود المهام",
  permits:"التصاريح", permit_grants:"منح التصاريح", requests:"الطلبات", sermons:"الخطب", watheqa_docs:"كتب وثيقة", coord_links:"روابط المنسقين",
  coord_reports:"تقارير المنسقين", decisions:"القرارات", questions:"الأسئلة", awards:"المكافآت", recommendations:"التوصيات", counter_docs:"عداد علمني الإسلام",
  friday_topics:"مواضيع الجمعة", depts:"الأقسام", dept_items:"عناصر الأقسام", visits:"الزيارات", renew_reminders:"تذكيرات التجديد", refs:"القوائم المرجعية" };
let MYX_BUSY = false;
async function myExport(){
  if (MYX_BUSY) return; MYX_BUSY = true; toast("جارٍ تجهيز نسختك…");
  try {
    await loadXLSX();
    const { data, error } = await sb.rpc("my_export"); if (error) return writeFail(error);
    const wb = XLSX.utils.book_new(); wb.Workbook = { Views:[{ RTL:true }] }; let n = 0;
    const cell = v => v == null ? "" : typeof v === "object" ? JSON.stringify(v).slice(0, 32000) : v;
    for (const [t, rows] of Object.entries(data || {})) {
      if (!Array.isArray(rows) || !rows.length) continue;
      const flat = rows.map(r => { const o = {}; for (const [k, v] of Object.entries(r)) { if (k === "data" && v && typeof v === "object" && !Array.isArray(v)) { for (const [k2, v2] of Object.entries(v)) o[k2] = cell(v2); } else o[k] = cell(v); } return o; });
      const ws = XLSX.utils.json_to_sheet(flat); ws["!cols"] = Object.keys(flat[0]).map(() => ({ wch:18 }));
      XLSX.utils.book_append_sheet(wb, ws, (MYX_NAMES[t] || t).slice(0, 31)); n += rows.length;
    }
    if (!wb.SheetNames.length) return toast("لا توجد بيانات متاحة لحسابك");
    const out = XLSX.write(wb, { type:"array", bookType:"xlsx" });
    const url = URL.createObjectURL(new Blob([out], { type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a"); a.href = url; a.download = `إنجاز-نسخة-${(S.me?.name || "بياناتي").replace(/[\\/:*?"<>|]/g, "")}-${TODAY}.xlsx`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast(`حُفظت نسختك: ${wb.SheetNames.length} أوراق، ${arCount(n, "سجل")}`);
  } catch (e) { toast("تعذّر تجهيز النسخة، أعد المحاولة"); }
  finally { MYX_BUSY = false; }
}
function vBackups(){ return hookPipe("vBackups", vBackups0); }
function vBackups0(){
  /* v206 + v211 + v216: بطاقات المدير (صحة النظام ثم مفتاح سكربت سهل) تتقدم بطاقة نسخ بياناتي ثم الأصل */
  return (S.admin ? `<div class="panel" style="margin-bottom:12px"><div class="toolbar" style="margin:0"><span class="count">صحة النظام: المهام المجدولة والنسخ والأخطاء والتنبيهات.</span><button type="button" class="btn btn-ghost" data-health>فتح صحة النظام</button></div></div>` : "") + (S.admin ? `<div class="panel" style="margin-bottom:12px"><div class="toolbar" style="margin:0"><span class="count">مفتاح شخصي لسكربت سهل (عداد علمني الإسلام والإحالة للجنة).</span><button type="button" class="btn btn-ghost" data-edgetok>إصدار مفتاح</button></div></div>` : "") + `<div class="panel" style="margin-bottom:12px"><div class="toolbar" style="margin:0"><span class="count">احفظ على جهازك نسخة إكسل من كل البيانات المتاحة لحسابك (وفق صلاحياتك).</span><button class="btn btn-primary" type="button" data-myx>${icon("i-down")} حفظ نسخة من بياناتي</button></div></div>` + vBackupsBase();
};
hookOn("palAll", A0 => { const A = A0; A.unshift({ g:"إجراءات", t:"حفظ نسخة من بياناتي (إكسل)", s:"كل البيانات المتاحة لحسابك", ic:"i-down", run:myExport, txt:"حفظ نسخه بياناتي تصدير اكسل excel تنزيل نسخ احتياطي" }); return A; }, "add206:_palAll206");
document.addEventListener("click", ev => { if (ev.target.closest("[data-myx]")) { ev.preventDefault(); myExport(); } });
