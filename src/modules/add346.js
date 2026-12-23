/* add346 (v362، طلب يوسف 15/12/2026):
   1) زر «تم تأكيد الطلب» (add341، كان «تم طلب التجديد»): البند يخرج من «طلبات البوابة» ويُحفظ في السجل الداخلي، وحالته عند الموظفين
      «تم تأكيد الطلب، بانتظار موافقة إدارة المساجد»، وعند المنسق في البوابة «جارٍ عمل اللازم» (renew_answers.staff_state).
   2) تبويب «المعاملات المؤكدة» في بوابة المنسقين (للموظفين): كل ما أُكّد، مع الجالية والموافقة ومن أكّده ومتى، وما يراه المنسق،
      وزر «إرجاع» يعيده إلى «طلبات البوابة». البنود المحذوفة من القائمة (add343) لا تظهر هنا. */
const SENT346_STAFF = "تم تأكيد الطلب، بانتظار موافقة إدارة المساجد";
const SENT346_COORD = "جاري عمل اللازم";
const sent346 = () => Object.entries(RRM.marks || {}).filter(([, m]) => m && m.kind !== "حذف من القائمة").sort((a, b) => String(b[1].at).localeCompare(String(a[1].at)));
/* حالة يراها المنسق: على رد «نعم» للموافقة نفسها */
async function sent346Coord(key, on){ if (!key.startsWith("doc:")) return;
  const { error } = await sb.from("renew_answers").update(on ? { staff_state:SENT346_COORD, staff_at:new Date().toISOString() } : { staff_state:null, staff_at:null }).eq("doc_no", key.slice(4)).eq("answer", "نعم");
  if (error) logErr("add346", error); }
/* v371: الطلبات المؤكدة من «طلبات المنسقين»: استُلمت (تم الاستلام) أو «بانتظار الموافقة» ولم تُنجز بعد */
const SENT346_MINE = r => (r.data?.ack?.by || "") === S.me?.id;
const SENT346_REQ = r => !["معتمد", "مرفوض", "مكتمل", "ملغى"].includes(r.status) && (r.status === "بانتظار الموافقة" || !!r.data?.ack);
function sent346Reqs(){ const L = (S.reqs || []).filter(r => SENT346_REQ(r) && (S.f.snt !== "m" || SENT346_MINE(r))).sort((a, b) => String(b.updated_at || b.created_at || "").localeCompare(String(a.updated_at || a.created_at || "")));
  if (!L.length) return "";
  return sent346Table("طلبات المنسقين المؤكدة", "", L.map((r, i) => { const wait = r.status === "بانتظار الموافقة", a = r.data?.ack || {}, c = sent443Cell("", r);
    return sent346Row(i, r.data?.comm, `${esc(r.data?.kind || "طلب")} <span class="num">ط-${esc(r.no ?? "")}</span>`, [r.data?.subj, rqAt(r)],
      wait ? [SENT346_STAFF, "تم تأكيد الطلب، وجاري عمل اللازم"] : ["تم الاستلام، وجاري العمل", "تم استلام طلبكم، وجاري عمل اللازم"], c.cell, a, c.act + `<button type="button" class="btn" data-sent346open="${esc(r.id)}">فتح</button>`); })); }
/* صف قصير يتسع لعرض الشاشة بلا سحب أفقي، وأزراره مجتمعة في آخره. الحالة الواحدة لكل الصفوف تُكتب مرة في رأس القائمة (st فارغة) */
function sent346Row(i, comm, what, sub, st, cell, by, act){ const t = sub.filter(Boolean).join(" · ");
  return `<tr><td class="n">${i + 1}</td><td><div><b class="snt-l">${esc(comm || "—")}</b>` + what + (t ? `<span class="snt-m">${esc(t)}</span>` : "") + `</div></td>` + (st ? `<td><div><span class="chip warn">${esc(st[0])}</span><span class="snt-m">يراها المنسق: ${esc(st[1])}</span></div></td>` : "")
    + `<td>` + cell + `</td><td><div>${esc(pname(by.by) || "—")}<span class="snt-m snt-d">${by.at ? esc(fmtTime(by.at)) : ""}</span></div></td><td><div class="snt-act">` + act + `</div></td></tr>`; }
const sent346Table = (h, note, rows) => `<div class="panel"><div class="panel-h"><h3>${esc(h)} <span class="num">${rows.length}</span></h3>${note ? `<span class="snt-m">${esc(note)}</span>` : ""}</div><div class="table-wrap"><table class="stbl snt-t"><thead><tr><th>م</th><th>المعاملة</th>${note ? "" : "<th>الحالة</th>"}<th>الكتاب والموافقة</th><th>أكّدها</th><th></th></tr></thead><tbody>` + rows.join("") + `</tbody></table></div></div>`;
/* التبويب */
function sent346Body(){ return sent346Reqs() + sent346Renew(); }
function sent346Renew(){ const L = sent346();
  if (!L.length) return (S.reqs || []).some(SENT346_REQ) ? "" : `<div class="empty">لا توجد معاملات مؤكدة بعد. عند «تم الاستلام» أو «تم تأكيد الطلب» تنتقل المعاملة إلى هنا ويرى المنسق «جارٍ عمل اللازم».</div>`;
  return sent346Table("طلبات التجديد المؤكدة", `${SENT346_STAFF}. يراها المنسق: ${SENT346_COORD}`, L.map(([k, m], i) => { const doc = k.startsWith("doc:") ? k.slice(4) : "", r = k.startsWith("req:") ? (S.reqs || []).find(x => x.id === k.slice(4)) : null, c = sent443Cell(k, r);
    return sent346Row(i, m.comm || r?.data?.comm, doc ? `تجديد الموافقة <bdi dir="ltr">${esc(doc)}</bdi>${S.renewAns.get(doc)?.no ? ` <span class="num">ط-${esc(S.renewAns.get(doc).no)}</span>` : ""}` : r ? `طلب ${esc(r.data?.kind || "")} <span class="num">ط-${esc(r.no ?? "")}</span>` : "طلب تجديد", [], null, c.cell, m,
      c.act + (S.canWrite ? `<button type="button" class="btn" data-sent346back="${esc(k)}">إرجاع</button>` : "")); })); }
document.addEventListener("click", async ev => { const t = ev.target.closest("[data-sent346back]"); if (!t) return; ev.preventDefault();
  if (!t.dataset.armed) { t.dataset.armed = "1"; t.textContent = "اضغط مرة ثانية"; setTimeout(() => { if (t.isConnected && !t.disabled) { delete t.dataset.armed; t.textContent = "إرجاع"; } }, 4000); return; }
  t.disabled = true; const key = t.dataset.sent346back, marks = { ...RRM.marks }; delete marks[key];
  try { await T.put("notes", RRM_ID, { title:"سجل داخلي: تم طلب التجديد (للموظفين فقط)", status:"مغلقة", sys:true, marks }); RRM.marks = marks; S.notes.delete(RRM_ID); await sent346Coord(key, false); }
  catch (e) { t.disabled = false; return writeFail(e); }
  toast("أُرجعت إلى «طلبات البوابة»"); if (typeof pinLoad === "function") await pinLoad(); render(); });

/* v371: أيقونة مستقلة في القائمة الجانبية «المعاملات المؤكدة» تحت «بوابة المنسقين» */
TITLES.sent = "المعاملات المؤكدة";
if (typeof NAV339_TOP !== "undefined" && !NAV339_TOP.includes("sent")) NAV339_TOP.splice(NAV339_TOP.indexOf("portal") + 1, 0, "sent");
function sent346Nav(){ const nav = $("#nav"); if (!nav || nav.querySelector('[data-nav="sent"]')) return; const a = nav.querySelector('button[data-nav="portal"]'); if (!a) return;
  a.insertAdjacentHTML("afterend", `<button data-nav="sent"${a.hidden ? " hidden" : ""}><svg><use href="#i-badge"/></svg><span>المعاملات المؤكدة</span></button>`); }
hookOn("afterRender:pre", function(){ sent346Nav(); }, "add346:nav");
const _render346 = render;
render = function(){ if (S.view !== "sent") return _render346.apply(this, arguments);
  $("#title").textContent = TITLES.sent; $("#add-act").hidden = true;
  const nM = (S.reqs || []).filter(r => SENT346_REQ(r) && SENT346_MINE(r)).length;
  $("#view").innerHTML = `<div class="snt-top"><div class="seg rq346"><button type="button" data-snt="" class="${S.f.snt === "m" ? "" : "on"}">كل المؤكدة</button><button type="button" data-snt="m" class="${S.f.snt === "m" ? "on" : ""}">أكّدتها أنا <span class="num">${esc(nM)}</span></button></div><p class="s">معاملات أكّدها الموظفون وما زالت قيد العمل، وتخرج من هنا تلقائيًا عند إنجازها.</p></div>` + sent346Body();
  if (typeof afterRender === "function") afterRender("sent"); };
document.addEventListener("click", ev => { const t = ev.target.closest("[data-sent346open]"); if (!t) return; ev.preventDefault(); openLink("#req:" + t.dataset.sent346open); });
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-snt]"); if (!t) return; S.f.snt = t.dataset.snt; render(); });
