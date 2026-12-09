/* v250 (P0 أمني، بموافقة المالك 10/12/2026): تضييق الصلاحيات في الخادم (docs/migrations/2026-12-10_p0_*.sql) وتوافق الواجهة معه.
   - الإعدادات تُكتب عبر settings_set/settings_del المحروستين (لا كتابة مباشرة على settings)، والمفاتيح الحساسة لا تُقرأ من المتصفح.
   - النسخ: الحالة عبر backup_status، والمحتوى عبر backup_get لمديري الإدارة العامة فقط (مع تسجيل الاطلاع).
   - مبالغ المكافآت عبر reward_amounts للمخولين، وغيرهم يرى «محجوب».
   - أسماء الموظفين خارج القسم عبر profile_names (الاسم فقط).
   كل نداء جديد يرجع للمسار القديم إن لم تكن الدالة مطبّقة في الخادم بعد (PGRST202)، فلا يتعطل شيء بين نشر الواجهة وتطبيق الترحيلات. */
const p0Missing = e => !!e && (e.code === "PGRST202" || e.status === 404 || /Could not find the function/i.test(e.message || ""));
async function setSave(key, value){
  const r = await sb.rpc("settings_set", { p_key:key, p_value:value });
  if (!p0Missing(r.error)) return r;
  return sb.from("settings").upsert({ key, value });
}
async function setDel(key){
  const r = await sb.rpc("settings_del", { p_key:key });
  if (!p0Missing(r.error)) return r;
  return sb.from("settings").delete().eq("key", key);
}
/* L2: الملفات الكاملة لقسمك فقط؛ بقية الموظفين بالاسم (لعرض «من عدّل» والمحادثة والمهام) ولا يظهرون في صفحة المستخدمين */
const _loadProfiles250 = loadProfiles;
loadProfiles = async function(){
  await _loadProfiles250();
  try { const { data, error } = await sb.rpc("profile_names"); if (error || !Array.isArray(data)) return;
    const have = new Set((S.profiles || []).map(p => p.id)); let n = 0;
    for (const p of data) if (!have.has(p.id)) { S.profiles.push({ id:p.id, name:p.name || "", active:!!p.active, role:null, title:"", _ext:true }); n++; }
    if (n) renderOnline();
  } catch (e) { logErr("add250", e); } };
const _vUsers250 = vUsers;
vUsers = function(){ const all = S.profiles; S.profiles = (all || []).filter(p => !p._ext); try { return _vUsers250(); } finally { S.profiles = all; } };
