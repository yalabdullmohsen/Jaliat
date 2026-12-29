/* ================= v383 (طلبا يوسف 16/12/2026) =================
   1) استبدال الخطيب من البوابة ← المكافآت: الطلب يفتح على بطاقة فيها المسجد والأساسي والبديل والجمع ونتيجة المطابقة،
      و«اعتماد الاستبدال» (subst_approve) يكتب البديل في جدول الجمعة (khatib_swaps). يظهر كمقترح في المكافآت بلا تسجيل أو استحقاق تلقائي.
   2) «نسخ نص الكتاب» لا يغيب: شريطه ثابت أعلى الطلب عند التمرير، ومعه زر «نسخ الكتاب» على بطاقة الطلب في القائمة (جديد، تجديد، نشاط غير مسجل). */
const SB353 = { open:s => !["معتمد", "مرفوض", "مكتمل", "ملغى"].includes(s), m:null };
/* بطاقة قرار واحدة واضحة. البيانات مطابقة: زر «استلام واعتماد الاستبدال» (الاعتماد يبلّغ المنسق بنفسه).
   غير مطابقة: خانات «أكمل قبل الاعتماد»، وبجانب الرفض زر الاستلام وحده. وزر الاعتماد مقفل حتى يرد الخادم بالصلاحية */
function sb353Card(r, m, may){ const a = (r.data?.acts || [])[0] || {}, open = SB353.open(r.status), F = (m.fridays || []).map(fmt), must = open && (m.issues || []).join("؛ "), fix = sb353Fix(m, open), stuck = must && !fix;
  const rows = [["المسجد", m.mosque ? `${m.mosque}${m.area ? ` (${m.area})` : ""}` : a.mosque || a.mosRaw], ["الخطيب الأساسي", m.pri], ["البديل", a.sub], ["هاتف البديل", a.subPhone],
    ["الرقم المدني", m.cid4 ? `ينتهي بـ ${m.cid4}${m.known ? "، مطابق لقاعدة الخطباء" : "، جديد على القاعدة"}` : ""], ["السبب", a.reason], [`الجمع (${F.length})`, F.join("، ")]].filter(x => x[1]);
  return `<div class="rn2 rn2-hall sb353" data-why="${esc((m.issues || []).join("، "))}"><div class="rn2-h"><b>قرار الاستبدال</b>${r.status === "معتمد" ? `<span class="chip ok">معتمد</span>` : ""}${open && !must ? `<span class="chip ok">البيانات مطابقة وجاهزة للاعتماد</span>` : ""}</div>
    <dl class="rn2-dl">${rows.map(x => `<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join("")}</dl>
    ${must ? rnNote((fix ? "السبب: " : "لا يمكن الاعتماد بهذا البديل: ") + must) : ""}${fix ? `<p class="rq445-t">أكمل هذه الخانات ثم اعتمد</p>` : ""}<div class="sb353-fix">${fix}</div>
    ${m.cid4 && !m.bank ? rnNote("لا حساب بنكي مسجل للبديل: إذا تأكّد إلقاؤه وسُجّل، يلزم إضافة حسابه قبل اعتماد كشف الشهر") : ""}
    ${open && S.canWrite ? `<div class="rn2-act">${stuck ? "" : `<button type="button" class="btn btn-ok" data-sb353="ok"${may ? "" : " disabled"}>${must ? "اعتماد الاستبدال" : "استلام واعتماد الاستبدال"}</button>`}<button type="button" class="btn btn-ghost bad-t" data-sb353="no">رفض الطلب</button>${must && rd5CanAck(r) ? `<button type="button" class="btn btn-ghost" data-rf340="ack">إبلاغ المنسق داخل إنجاز</button>` : ""}</div>` : ""}
    <span class="s">${stuck ? "ارفض الطلب ليرسل المنسق بديلًا آخر، أو غيّر البديل من «تعديل الطلب» بعد الاتفاق معه." : "بعد الاعتماد يصل المنسق القرار، ويظهر البديل في جدول الجمعة."}</span></div>`; }
/* ما يكمله الموظف حين لا يطابق الطلب كشف الخطباء */
function sb353Fix(m, open){ if (!open || !S.canWrite) return "";
  const khs = [...S.khatibs].map(([id, k]) => [id, `${k.mosque || "—"}${k.area ? ` (${k.area})` : ""}`]).sort((x, y) => x[1].localeCompare(y[1], "ar"));
  const pick = m.need_kh ? `<label class="fld"><span>المسجد في كشف الخطباء</span><select class="f" id="sb353-kh"><option value="">اختر المسجد</option>${khs.map(x => `<option value="${esc(x[0])}">${esc(x[1])}</option>`).join("")}</select></label>` : "";
  const cid = m.need_cid ? `<label class="fld"><span>الرقم المدني للبديل</span><input class="f num" id="sb353-cid" dir="ltr" inputmode="numeric" maxlength="12" autocomplete="off"></label>` : "";
  return pick + cid; }
async function sb353Ok(r, t){ const shut = drawerNow(); if (!(await rqApprovalAllowed(r)) || !t.isConnected || S.form?.id !== r.id) return; const kh = $("#sb353-kh"), c = $("#sb353-cid"), cid = (c?.value || "").replace(/\s/g, "");
  if (kh && !kh.value) return toast("اختر المسجد من كشف الخطباء"); if (c && !/^\d{12}$/.test(cid)) return toast("اكتب الرقم المدني للبديل (12 رقمًا)");
  t.disabled = true; const { data, error } = await sb.rpc("subst_approve", { p_req:r.id, p_kh:kh?.value || null, p_cid:cid || null });
  if (error) { t.disabled = false; return toast(arFail("تعذّر اعتماد الاستبدال", error)); }
  Object.assign(r, data || { status:"معتمد" }); srInvalidateSubstitutes();
  shut(); render(); toast("✓ اعتُمد الاستبدال وأُبلغ المنسق. يظهر البديل كمقترح في المكافآت");
  Promise.all([ksLoad(), srLoad()]).then(() => { if ($("#drawer").hidden) render(); }, e => logErr("add353:reload", e)); }
/* خانة السبب قبل زر الرفض: للاستبدال وتعديل النشاط وإيقافه */
const rqNoBox = (set, pre) => `<div class="fld sb353-why"><label for="sb353-why">سبب الرفض (يصل للمنسق)</label>${whyChips(set, "sb353-why")}<textarea class="f" id="sb353-why" rows="3">${esc(pre || "")}</textarea></div>`;
/* الرفض بسبب مكتوب (21/12/2026): أول ضغطة تُظهر خانة السبب معبّأة بالملاحظة، والثانية ترسله للمنسق في الرد */
async function sb353No(r, t){ const shut = drawerNow(); const card = t.closest(".sb353");
  if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "تأكيد الرفض وإرسال السبب";
    const pre = (card?.dataset.why || "").trim() || ($("#rq-reply")?.value || "").trim();
    t.closest(".rn2-act").insertAdjacentHTML("beforebegin", rqNoBox("swap", pre)); return; }
  const why = ($("#sb353-why")?.value || "").trim(); if (!why) { $("#sb353-why")?.focus(); return toast("اختر سبب الرفض أو اكتبه"); } t.disabled = true;
  const data = { ...r.data, reject_reason:why, reply:`نعتذر عن اعتماد استبدال الخطيب المطلوب، والسبب: ${why.replace(/[.،\s]+$/, "")}. ويمكنكم تقديم طلب ببديل آخر.` };
  if (!(await rqPatch(r, data, "مرفوض"))) { t.disabled = false; return; }
  shut(); render(); toast("رُفض الطلب وأُبلغ المنسق"); }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-sb353]"); if (!t || t.disabled) return; const r = S.reqs.find(x => x.id === S.form?.id); if (r) return t.dataset.sb353 === "ok" ? sb353Ok(r, t) : sb353No(r, t); });

/* ---- نسخ الكتاب من القائمة بلا فتح الطلب ---- */
const LT353 = ["جديد", "تجديد", "نشاط غير مسجل", "حجز قاعة"];
const lt353Ok = r => LT353.includes(r?.data?.kind || "جديد") && !["معتمد", "مرفوض", "مكتمل", "ملغى"].includes(r.status);
const lt353Hit = ev => { const t = ev.target.closest && ev.target.closest("[data-lt353],[data-lt353t]"); if (!t) return; ev.preventDefault(); ev.stopPropagation();
  const r = S.reqs.find(x => x.id === (t.dataset.lt353 || t.dataset.lt353t)), L = r ? lt339For(r, lt339Data(r)) : [];
  if (!L.length) return toast("لا أنشطة في الطلب، افتحه وأضف النشاط أولًا");
  if (t.dataset.lt353t) return void cpCopy(L.map(x => x.subj).join("\n")).then(ok => toast(ok ? "نُسخ عنوان الطلب" : "تعذّر النسخ"));
  if (L.length > 1) return void reqForm(r.id).then(() => letterOpen("req"));   /* كتاب لكل محافظة */
  return void lt339Copy(L[0].html, lt339Plain(L[0].html), r); };
window.addEventListener("click", lt353Hit, true);
window.addEventListener("keydown", ev => { if ((ev.key === "Enter" || ev.key === " ") && ev.target.closest && ev.target.closest("[data-lt353],[data-lt353t]")) lt353Hit(ev); }, true);
