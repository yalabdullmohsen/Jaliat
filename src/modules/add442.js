/* صفحة البيانات: حزمة تشخيص محلية ببيانات اصطناعية؛ النسخة الرسمية منفصلة ويحميها الخادم. */
TITLES.datacenter = "البيانات";
const dcStaff = () => !!S.me?.id && S.me.active === true;
const dcBackupAllowed = () => dcStaff() && !!S.admin && S.me.role === "admin" && S.me.dept === "all";
let dcBackupBusy = false;
function dcBuildInfo(){
  for (const s of document.scripts) {
    const match = /^(?:\.\/)?app\.js\?v=([0-9a-f]{10})$/.exec(s.getAttribute("src") || "");
    if (match) return match[1];
  }
  return null;
}
function dcDiagnostic(){
  // لا تقرأ S أو التخزين المحلي أو السجلات أو أسماء المرفقات. المسموح تقني ومحدد الحقول.
  const buildId = dcBuildInfo();
  return {
    format:"injaz-diagnostics", version:1, generated_at:new Date().toISOString(),
    release:{ asset:"app.js", build_id:buildId },
    privacy:{ synthetic_examples_only:true, personal_data:false, credentials:false, raw_logs:false, attachments:false },
    runtime:{ online:navigator.onLine === true, service_worker_supported:"serviceWorker" in navigator, blob_download_supported:typeof URL.createObjectURL === "function" },
    checks:[
      { id:"version-marker", area:"deployment", expected:"build_id matches the release to reproduce", observed:buildId ? "available" : "unavailable" },
      { id:"permit-view", area:"permits", expected:"A dedicated control opens the chosen permit; preview and attachment links stay separate." },
      { id:"notes-filter", area:"notes", expected:"Search and status filter updates preserve access scope." },
      { id:"backup-separation", area:"data", expected:"Diagnostics read no records; internal backup uses existing authenticated audited server method." }
    ],
    schemas:{
      activity_example:{ fields:{ record_id:"string (synthetic key)", status:"string", has_permit:"boolean" } },
      permit_example:{ fields:{ permit_id:"string (synthetic key)", activity_id:"string (synthetic foreign key)", status:"string", has_attachment:"boolean" } },
      issue_to_add:{ fields:{ area:"string", steps:"array of non-sensitive steps", expected:"string", actual:"string" } }
    },
    examples:{ activities:[{record_id:"EX-ACT-01",status:"قائم",has_permit:true}], permits:[{permit_id:"EX-PER-01",activity_id:"EX-ACT-01",status:"ساري",has_attachment:false}] },
    readme:"ملف تشخيص لا نسخة من قاعدة البيانات. حلّل تحقق البناء والأمثلة الاصطناعية، واقترح خطوات إعادة إنتاج وفحوصًا. لا تفترض وجود خلل من مجرد وصف الفحص. أضف الأعراض والخطوات المتوقعة والفعلية بدون أي معلومات شخصية."
  };
}
function dcDownload(payload, filename){
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2) + "\n"], { type:"application/json;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a);
  try { a.click(); } finally { a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); }
}
async function dcLatestBackup(button){
  if (!dcBackupAllowed() || dcBackupBusy) return;
  const owner = S.me.id;
  dcBackupBusy = true; button.disabled = true; button.setAttribute("aria-busy", "true");
  toast("جارٍ تجهيز آخر نسخة داخلية محفوظة…");
  try {
    // لا fallback عبر select: الخادم هو مَن يقيّد القسم ويسجل كل تنزيل.
    const { data, error } = await sb.rpc("backup_get", { p_id:null });
    if (S.me?.id !== owner || !dcBackupAllowed()) return;
    if (error?.code === "42501") return toast("تنزيل النسخة الداخلية لمدير الإدارة العامة فقط");
    if (error || !data?.at || !data?.data || typeof data.data !== "object") return toast("تعذّر تنزيل النسخة المحفوظة. راجع النسخ الاحتياطية.");
    const counts = {};
    for (const [key, value] of Object.entries(data.data)) if (Array.isArray(value)) counts[key] = value.length;
    dcDownload({system:"إنجاز",dept:"قسم الجاليات",at:data.at,format:2,counts,data:data.data}, bk342Name(data.at, "json"));
    toast("نُزّلت آخر نسخة محفوظة للاستخدام الداخلي");
  } catch (_) { toast("تعذّر تنزيل النسخة المحفوظة. حاول مرة أخرى."); }
  finally { dcBackupBusy = false; button.disabled = false; button.removeAttribute("aria-busy"); }
}
function vDataCenter(){
  if (!dcStaff()) return '<div class="empty">سجّل الدخول بحساب موظف مفعّل لفتح هذه الصفحة.</div>';
  return `<section class="panel"><div class="panel-h"><h3>حزمة تشخيص آمنة</h3></div>
  <div class="panel-b"><p>ملف JSON واحد: معرّف النسخة العاملة على جهازك، فحوص تقنية، مخططات مبسّطة وأمثلة اصطناعية. لا يحتوي أرقامًا مدنية، أسماء أشخاص، سجلات حقيقية، سجلات أخطاء خام، مفاتيح أو مرفقات.</p>
  <button class="btn btn-primary" type="button" data-dc-diagnose>تنزيل حزمة التشخيص</button></div></section>
  <section class="panel"><div class="panel-h"><h3>النسخة الداخلية الكاملة المحفوظة</h3></div>
  <div class="panel-b"><p>آخر لقطة محفوظة لقاعدة البيانات، وليست سجلًا لحظيًا أو نسخة من المرفقات وملفات التخزين. ستجد توقيت اللقطة داخل الملف. قد تحتوي أرقامًا مدنية وبيانات سرية؛ لا ترفعها لأدوات ذكاء اصطناعي خارجية.</p>
  ${dcBackupAllowed() ? `<button class="btn" type="button" data-dc-backup${dcBackupBusy ? " disabled" : ""}>تنزيل آخر نسخة داخلية</button><button class="btn btn-ghost" type="button" data-dc-backups>إدارة النسخ الاحتياطية</button>` : "<p>التنزيل الداخلي مخصص لمدير الإدارة العامة.</p>"}</div></section>`;
}
document.addEventListener("click", ev => {
  const control = ev.target.closest?.("[data-dc-diagnose],[data-dc-backup],[data-dc-backups]");
  if (!control || !dcStaff() || S.view !== "datacenter") return;
  if (control.hasAttribute("data-dc-backups")) { if (dcBackupAllowed()) go("backups"); return; }
  if (control.hasAttribute("data-dc-backup")) { void dcLatestBackup(control); return; }
  try {
    const report = dcDiagnostic();
    dcDownload(report, "injaz-diagnostics-" + report.generated_at.slice(0, 10) + ".json");
    toast("نُزّلت حزمة التشخيص");
  } catch (_) { toast("تعذّر تنزيل حزمة التشخيص. حاول مرة أخرى."); }
});
