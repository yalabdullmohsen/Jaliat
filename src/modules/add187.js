/* ===== v187 JL-PROFILE (طلب يوسف 2026-12-01): «تحديث البيانات» في صفحة البوابة =====
   الشيخ أو الخطيب يطلب من «حسابي» في البوابة تحديث اسمه أو هاتفه أو رقمه المدني، والآيبان للخطيب فقط.
   يصل هنا طلبًا (الحالي ← الجديد) في تبويب «تحديث البيانات»، ولا يُطبَّق إلا بموافقة موظف من القسم عبر staff_profile_decide
   (يحدّث حسابات البوابة، وللخطيب سجل الآيبان khatib_bank وكشف الخطباء). الهجرة: docs/migrations/2026-12-01_portal_profile_update.sql */
S.pupd = [];
async function puLoad(){ const { data, error } = await sb.rpc("staff_profile_requests");
  if (error) { S.pupd = []; if (!/غير مصرح/.test(error.message || "")) writeFail(error); return; } S.pupd = data || []; }
const _paLoad187 = paLoad;
paLoad = async function(){ await Promise.all([_paLoad187(), puLoad()]); };
/* قرار يوسف 2026-12-01 «جميع الموظفون»: كل موظف في قسم الجاليات يعتمد أو يرفض (الخادم: my_role() و dept_ok('com_m')) */
const puCan = () => !!S.me;
const PU_LB = { name:"الاسم", phone:"الهاتف", civil:"الرقم المدني", iban:"الآيبان" };
const PU_ST = { approved:["ok", "معتمد"], rejected:["bad", "مرفوض"], cancelled:["", "ألغاه صاحبه"] };
function puBody(){ const L = S.pupd || [];
  if (!L.length) return `<div class="empty">لا توجد طلبات تحديث بيانات. يقدّمها الشيخ أو الخطيب من «حسابي» في البوابة.</div>`;
  return `<div class="pv-list">${L.map(q => { const o = q.old || {}, n = q.new || {}, pend = q.status === "pending", st = PU_ST[q.status] || ["", q.status];
    return `<div class="pv-r pv-sg${pend ? " pv-new" : ""}"><div class="pv-n"><b>${esc(q.name)} <span class="chip ok">${q.khatib ? "خطيب" : "شيخ"}</span></b>
      <span>${esc(q.comm || "")} · <span dir="ltr">${esc(q.phone || "")}</span> · مدني <span dir="ltr">${esc(q.civil || "")}</span></span>
      ${Object.keys(n).map(k => `<span><b>${PU_LB[k] || esc(k)}:</b> <span dir="${k === "name" ? "auto" : "ltr"}" class="s">${esc(o[k] || "—")}</span> ← <b dir="${k === "name" ? "auto" : "ltr"}">${esc(n[k])}</b></span>`).join("")}
      ${q.reason ? `<span class="s">سبب الرفض: ${esc(q.reason)}</span>` : ""}<span class="s">${fmt(String(q.at).slice(0, 10))}</span>
      ${pend && puCan() ? `<div class="pv-dec"><input class="f" id="pu-r-${q.id}" placeholder="سبب الرفض (عند الرفض)"></div><div id="pu-p-${q.id}"></div>` : apDone("profile", q.id) + pfMark("profile", q.id)}</div>
      ${pend ? (puCan() ? `<div class="pv-b pv-bv"><button type="button" class="btn btn-primary" data-puok="${q.id}">موافقة وتطبيق</button><button type="button" class="btn btn-ghost bad-t" data-puno="${q.id}">رفض</button></div>` : `<span class="chip warn">بانتظار الموافقة</span>`)
        : `<span class="chip ${st[0]}">${st[1]}</span>`}</div>`; }).join("")}</div>`; }
const _vPortal187 = vPortal;
vPortal = function(){ const L = S.pupd || [], pend = L.filter(q => q.status === "pending").length, on = S.f.pvt === "upd";
  let h = _vPortal187();
  const btn = `<button type="button" class="${on ? "on" : ""}" data-pvt="upd">تحديث البيانات <span class="num">${pend || L.length}</span></button>`;
  h = /<div class="seg">[\s\S]*?data-pvt="sign">/.test(h) ? h.replace(/(<div class="seg">[\s\S]*?data-pvt="sign">[\s\S]*?<\/button>)/, "$1" + btn) : h.replace('<div class="seg">', '<div class="seg">' + btn);
  if (pend) h = h.replace('<div class="wq-tiles pv-t">', `<div class="wq-tiles pv-t"><button type="button" class="wq-tile bad" data-pvt="upd"><b>${pend}</b><span>طلب تحديث بيانات</span><small>بانتظار موافقتك</small></button>`);
  return on ? h + puBody() : h; };
const puMsg = (q, ok, rsn) => `السلام عليكم ورحمة الله وبركاته\nالشيخ الفاضل / ${q.new?.name || q.name}\n\n${ok ? "تم اعتماد تحديث بياناتكم في بوابة إنجاز." : `نعتذر، لم يُعتمد طلب تحديث بياناتكم في بوابة إنجاز${rsn ? `: ${rsn}` : ""}.`}\n\nوجزاكم الله خيرًا${SIGN}`;
document.addEventListener("click", async ev => { const t = ev.target.closest("[data-puok],[data-puno]"); if (!t) return;
  const id = t.dataset.puok || t.dataset.puno, ok = !!t.dataset.puok, q = (S.pupd || []).find(x => x.id === id), rsn = $("#pu-r-" + id)?.value.trim() || "";
  if (!ok && !rsn) { $("#pu-r-" + id)?.focus(); return toast("اكتب سبب الرفض أولًا"); }
  if (t.dataset.sure !== "1") { t.dataset.sure = "1"; t.textContent = ok ? "تأكيد الموافقة" : "تأكيد الرفض"; return; }
  t.disabled = true; const { error } = await sb.rpc("staff_profile_decide", { p_id:id, p_ok:ok, p_reason:rsn || null });
  if (error) { t.disabled = false; t.dataset.sure = ""; t.textContent = ok ? "موافقة وتطبيق" : "رفض"; return writeFail(error); }
  await paLoad(); if (ok) await loadPortal(); render();
  toast(ok ? "اعتُمد التحديث وطُبّق، أبلغ صاحبه" : "رُفض الطلب، أبلغ صاحبه");
  if (q) waOpen(ok ? (q.new?.phone || q.phone) : q.phone, puMsg(q, ok, rsn)); });
hookOn("priorities", P0 => { const P = P0; const n = (S.pupd || []).filter(q => q.status === "pending").length;
  if (n && puCan()) P.push({ w:87, k:"gold", t:`${arCount(n, "طلب", { tail:"تحديث بيانات" })} في بوابة إنجاز`, s:"شيخ أو خطيب بانتظار موافقتك", act:{ go:"portal", l:"مراجعة" } }); return P.sort((a, b) => b.w - a.w); }, "add187:_prio187");
