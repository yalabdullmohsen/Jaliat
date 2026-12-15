/* add346 (v362، طلب يوسف 15/12/2026):
   1) زر «تم تأكيد الطلب» (add341، كان «تم طلب التجديد»): البند يخرج من «طلبات البوابة» ويُحفظ في السجل الداخلي، وحالته عند الموظفين
      «تم تأكيد الطلب، بانتظار موافقة إدارة المساجد»، وعند المنسق في البوابة «جاري عمل اللازم» (renew_answers.staff_state).
   2) تبويب «المعاملات المرسلة» في بوابة المنسقين (للموظفين): كل ما أُكّد، مع الجالية والموافقة ومن أكّده ومتى، وما يراه المنسق،
      وزر «إرجاع» يعيده إلى «طلبات البوابة». البنود المحذوفة من القائمة (add343) لا تظهر هنا. */
const SENT346_STAFF = "تم تأكيد الطلب، بانتظار موافقة إدارة المساجد";
const SENT346_COORD = "جاري عمل اللازم";
const sent346 = () => Object.entries(RRM.marks || {}).filter(([, m]) => m && m.kind !== "حذف من القائمة").sort((a, b) => String(b[1].at).localeCompare(String(a[1].at)));
/* حالة يراها المنسق: على رد «نعم» للموافقة نفسها */
async function sent346Coord(key, on){ if (!key.startsWith("doc:")) return;
  const { error } = await sb.from("renew_answers").update(on ? { staff_state:SENT346_COORD, staff_at:new Date().toISOString() } : { staff_state:null, staff_at:null }).eq("doc_no", key.slice(4)).eq("answer", "نعم");
  if (error) logErr("add346", error); }
const _rrmMark346 = rrmMark;
rrmMark = async function(k, comm, kind){ await _rrmMark346.apply(this, arguments); if (!kind) await sent346Coord(k, true); };
/* التبويب */
function sent346Body(){ const L = sent346();
  if (!L.length) return `<div class="empty">لا توجد معاملات مرسلة بعد. عند الضغط على «تم تأكيد الطلب» تنتقل المعاملة إلى هنا.</div>`;
  return `<div class="panel"><div class="table-wrap"><table class="stbl"><thead><tr><th>م</th><th>الجالية</th><th>المعاملة</th><th>الحالة عند الموظفين</th><th>يراها المنسق</th><th>أكّدها</th><th></th></tr></thead><tbody>
    ${L.map(([k, m], i) => { const doc = k.startsWith("doc:") ? k.slice(4) : "", r = k.startsWith("req:") ? (S.reqs || []).find(x => x.id === k.slice(4)) : null;
      return `<tr><td class="n">${i + 1}</td><td>${esc(m.comm || r?.data?.comm || "—")}</td><td>${doc ? `تجديد الموافقة <bdi dir="ltr">${esc(doc)}</bdi>` : r ? `طلب ${esc(r.data?.kind || "")} <span class="num">ط-${esc(r.no ?? "")}</span>` : "طلب تجديد"}</td>
        <td><span class="chip warn">${SENT346_STAFF}</span></td><td><span class="chip">${SENT346_COORD}</span></td>
        <td>${esc(pname(m.by) || "—")}<br><span class="s">${esc(fmtTime(m.at))}</span></td>
        <td>${S.canWrite ? `<button type="button" class="btn btn-ghost" data-sent346back="${esc(k)}">إرجاع</button>` : ""}</td></tr>`; }).join("")}
    </tbody></table></div></div>`; }
const _vPortal346 = vPortal;
vPortal = function(){ const on = S.f.pvt === "sent", n = sent346().length; let h = _vPortal346();
  h = h.replace(/(<button type="button" class="[^"]*" data-pvt="inbox">[\s\S]*?<\/button>)/, `$1<button type="button" class="${on ? "on" : ""}" data-pvt="sent">المعاملات المرسلة <span class="num">${n}</span></button>`);
  return on ? h + sent346Body() : h; };
document.addEventListener("click", async ev => { const t = ev.target.closest("[data-sent346back]"); if (!t) return; ev.preventDefault();
  if (!t.dataset.armed) { t.dataset.armed = "1"; t.textContent = "اضغط مرة ثانية"; setTimeout(() => { if (t.isConnected && !t.disabled) { delete t.dataset.armed; t.textContent = "إرجاع"; } }, 4000); return; }
  t.disabled = true; const key = t.dataset.sent346back, marks = { ...RRM.marks }; delete marks[key];
  try { await T.put("notes", RRM_ID, { title:"سجل داخلي: تم طلب التجديد (للموظفين فقط)", status:"مغلقة", sys:true, marks }); RRM.marks = marks; S.notes.delete(RRM_ID); await sent346Coord(key, false); }
  catch (e) { t.disabled = false; return writeFail(e); }
  toast("أُرجعت إلى «طلبات البوابة»"); if (typeof pinLoad === "function") await pinLoad(); render(); });
