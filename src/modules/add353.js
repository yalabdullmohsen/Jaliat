/* ================= v383 (طلبا يوسف 16/12/2026) =================
   1) استبدال الخطيب من البوابة ← المكافآت: الطلب يفتح على بطاقة فيها المسجد والأساسي والبديل والجمع ونتيجة المطابقة،
      و«اعتماد الاستبدال» (subst_approve) يكتب البديل في جدول الجمعة (khatib_swaps)، وبعد كل جمعة تُسجَّل له في سجل الخطب
      تلقائيًا (subst_sermons_sync كل ساعة) فيدخل كشف المكافآت بدل الأساسي. ما سجّله الموظف بيده لا يُمس، والكشف يبقى باعتماد المدير.
   2) «نسخ نص الكتاب» لا يغيب: شريطه ثابت أعلى الطلب عند التمرير، ومعه زر «نسخ الكتاب» على بطاقة الطلب في القائمة (جديد، تجديد، نشاط غير مسجل). */
const SB353 = { open:s => !["معتمد", "مرفوض", "مكتمل", "ملغى"].includes(s), m:null };
function sb353Card(r, m){
  const a = (r.data?.acts || [])[0] || {}, d = r.data || {}, open = SB353.open(r.status), F = (m.fridays || []).map(fmt), ok = !(m.issues || []).length;
  const rows = [["المنسق", d.coord], ["المسجد", m.mosque ? `${m.mosque}${m.area ? ` (${m.area})` : ""}` : a.mosque || a.mosRaw], ["الخطيب الأساسي", m.pri], ["البديل", a.sub], ["هاتف البديل", a.subPhone],
    ["الرقم المدني", m.cid4 ? `ينتهي بـ ${m.cid4}${m.known ? "، مطابق لقاعدة الخطباء" : "، جديد على القاعدة"}` : ""], ["السبب", a.reason], [`الجمع (${F.length})`, F.join("، ")], ["الحالة", r.status]].filter(x => x[1]);
  return { html:sb353Html(r, m, a, rows, open, ok), fix:sb353Fix(m, open) }; }
/* ما يكمله الموظف حين لا يطابق الطلب كشف الخطباء */
function sb353Fix(m, open){ if (!open || !S.canWrite) return "";
  const khs = [...S.khatibs].map(([id, k]) => [id, `${k.mosque || "—"}${k.area ? ` (${k.area})` : ""}`]).sort((x, y) => x[1].localeCompare(y[1], "ar"));
  const pick = m.need_kh ? `<label class="fld"><span>المسجد في كشف الخطباء</span><select class="f" id="sb353-kh"><option value="">اختر المسجد</option>${khs.map(x => `<option value="${esc(x[0])}">${esc(x[1])}</option>`).join("")}</select></label>` : "";
  const cid = m.need_cid ? `<label class="fld"><span>الرقم المدني للبديل</span><input class="f num" id="sb353-cid" dir="ltr" inputmode="numeric" maxlength="12" autocomplete="off"></label>` : "";
  return pick + cid; }
function sb353Html(r, m, a, rows, open, ok){
  return `<div class="rn2 rn2-hall sb353"><div class="rn2-h"><b>استبدال خطيب مؤقت</b><span class="chip ${r.status === "معتمد" ? "ok" : r.status === "مرفوض" ? "bad" : "warn"}">${esc(open ? "بانتظار قرارك" : r.status)}</span></div>
    <dl class="rn2-dl">${rows.map(x => `<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join("")}</dl>
    ${open && !ok ? `<div class="check warn"><b>يلزم قبل الاعتماد</b><span>${esc((m.issues || []).join("؛ "))}</span></div>` : ""}<div class="sb353-fix"></div>
    ${open && ok ? `<div class="check ok"><b>البيانات مطابقة وجاهزة للاعتماد</b></div>` : ""}
    ${m.cid4 && !m.bank ? `<div class="check warn"><b>لا حساب بنكي مسجل للبديل</b><span>تُسجَّل خطبه، ويلزم إضافة حسابه قبل اعتماد كشف الشهر</span></div>` : ""}
    ${open && S.canWrite ? `<div class="rn2-act"><button type="button" class="btn btn-ok" data-sb353="ok">اعتماد الاستبدال</button><button type="button" class="btn btn-ghost bad-t" data-sb353="no">رفض الطلب</button></div>` : ""}
    <span class="s">بعد الاعتماد يظهر البديل في جدول الجمعة، وتُسجَّل له كل جمعة بعد انتهائها فتدخل كشف المكافآت له بدل الأساسي. إن لم يخطب فعدّلها من سجل الخطب.</span></div>`; }
async function sb353Show(id){ const r = S.reqs.find(x => x.id === id); if (!isSubst(r)) return;
  const { data, error } = await sb.rpc("subst_preview", { p_req:id }); if (S.form?.id !== id) return; if (error || !data) return void logErr("add353:preview", error || new Error("بلا نتيجة"));
  const b = $(".drawer-b"); if (!b) return; b.querySelector(".sb353")?.remove(); const C = sb353Card(r, data); b.insertAdjacentHTML("afterbegin", C.html); b.querySelector(".sb353-fix").innerHTML = C.fix; b.querySelector(".sb-box")?.setAttribute("hidden", ""); b.scrollTop = 0; }
const _reqForm353 = reqForm;
reqForm = async function(id){ await _reqForm353(id); if (S.form?.id === id) await sb353Show(id); };
async function sb353Ok(r, t){ const kh = $("#sb353-kh"), c = $("#sb353-cid"), cid = (c?.value || "").replace(/\s/g, "");
  if (kh && !kh.value) return toast("اختر المسجد من كشف الخطباء"); if (c && !/^\d{12}$/.test(cid)) return toast("اكتب الرقم المدني للبديل (12 رقمًا)");
  t.disabled = true; const { data, error } = await sb.rpc("subst_approve", { p_req:r.id, p_kh:kh?.value || null, p_cid:cid || null });
  if (error) { t.disabled = false; return toast(/[\u0600-\u06FF]/.test(error.message || "") ? error.message : "تعذّر اعتماد الاستبدال، حاول مرة أخرى"); }
  Object.assign(r, data || { status:"معتمد" }); await Promise.all([ksLoad(), srLoad()]).catch(e => logErr("add353:reload", e));
  closeDrawer(); render(); toast("✓ اعتُمد الاستبدال وأُبلغ المنسق، وتدخل جمعه كشف المكافآت تلقائيًا"); }
async function sb353No(r, t){ if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "اضغط مرة أخرى لتأكيد الرفض"; return; } t.disabled = true;
  const data = { ...r.data, reply:"نعتذر عن اعتماد استبدال الخطيب المطلوب، ويمكنكم تقديم طلب ببديل آخر." };
  const { error } = await sb.from("requests").update({ data, status:"مرفوض", updated_at:new Date().toISOString() }).eq("id", r.id); if (error) { t.disabled = false; return writeFail(error); }
  Object.assign(r, { data, status:"مرفوض" }); closeDrawer(); render(); toast("رُفض الطلب وأُبلغ المنسق"); }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-sb353]"); if (!t || t.disabled) return; const r = S.reqs.find(x => x.id === S.form?.id); if (r) return t.dataset.sb353 === "ok" ? sb353Ok(r, t) : sb353No(r, t); });

/* ---- نسخ الكتاب من القائمة بلا فتح الطلب ---- */
const LT353 = ["جديد", "تجديد", "نشاط غير مسجل"];
const lt353Ok = r => LT353.includes(r?.data?.kind || "جديد") && !["معتمد", "مرفوض", "مكتمل", "ملغى"].includes(r.status);
{ const _v = vInbox; vInbox = function(){ let h = _v(); for (const r of S.reqs) if (lt353Ok(r)) h = h.replace(`data-rq="${r.id}"><div class="rq-h">`, `data-rq="${r.id}"><div class="rq-h"><span class="rq-dq lt353" role="button" tabindex="0" data-lt353="${esc(r.id)}">نسخ الكتاب</span>`); return h; }; }
const lt353Hit = ev => { const t = ev.target.closest && ev.target.closest("[data-lt353]"); if (!t) return; ev.preventDefault(); ev.stopPropagation();
  const r = S.reqs.find(x => x.id === t.dataset.lt353), L = r ? lt339For(r, lt339Data(r)) : [];
  if (!L.length) return toast("لا أنشطة في الطلب، افتحه وأضف النشاط أولًا");
  if (L.length > 1) return void reqForm(r.id).then(() => letterOpen("req"));   /* كتاب لكل محافظة */
  return void lt339Copy(L[0].html, lt339Plain(L[0].html)); };
window.addEventListener("click", lt353Hit, true);
window.addEventListener("keydown", ev => { if ((ev.key === "Enter" || ev.key === " ") && ev.target.closest && ev.target.closest("[data-lt353]")) lt353Hit(ev); }, true);
