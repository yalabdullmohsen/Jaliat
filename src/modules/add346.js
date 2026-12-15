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
/* v371: الطلبات المؤكدة من «طلبات المنسقين»: استُلمت (تم الاستلام) أو «بانتظار الموافقة» ولم تُنجز بعد */
const SENT346_REQ = r => !["معتمد", "مرفوض", "مكتمل", "ملغى"].includes(r.status) && (r.status === "بانتظار الموافقة" || !!r.data?.ack);
function sent346Reqs(){ const L = (S.reqs || []).filter(r => SENT346_REQ(r) && (S.f.snt !== "m" || (r.data?.ack?.by || "") === S.me?.id)).sort((a, b) => String(b.updated_at || b.created_at || "").localeCompare(String(a.updated_at || a.created_at || "")));
  if (!L.length) return "";
  return `<div class="panel"><div class="panel-h"><h3>طلبات المنسقين المؤكدة</h3><span class="s">المنسق يرى «جاري عمل اللازم»</span></div><div class="table-wrap"><table class="stbl"><thead><tr><th>م</th><th>الجالية</th><th>الطلب</th><th>الحالة عند الموظفين</th><th>يراها المنسق</th><th>أكّده</th><th></th></tr></thead><tbody>
    ${L.map((r, i) => { const wait = r.status === "بانتظار الموافقة", a = r.data?.ack || {};
      return `<tr><td class="n">${i + 1}</td><td>${esc(r.data?.comm || "—")}</td><td>${esc(r.data?.kind || "طلب")} <span class="num">ط-${esc(r.no ?? "")}</span><br><span class="s">${esc(r.data?.subj || "")}</span></td>
        <td><span class="chip warn">${wait ? SENT346_STAFF : "تم الاستلام، وجاري العمل"}</span></td><td><span class="chip">${wait ? "تم تأكيد الطلب، وجاري عمل اللازم" : "تم استلام طلبكم، وجاري عمل اللازم"}</span></td>
        <td>${esc(pname(a.by) || "—")}<br><span class="s">${a.at ? esc(fmtTime(a.at)) : ""}</span></td>
        <td><button type="button" class="btn btn-ghost" data-sent346open="${esc(r.id)}">فتح</button></td></tr>`; }).join("")}
    </tbody></table></div></div>`; }
/* التبويب */
function sent346Body(){ return sent346Reqs() + sent346Renew(); }
function sent346Renew(){ const L = sent346();
  if (!L.length) return (S.reqs || []).some(SENT346_REQ) ? "" : `<div class="empty">لا توجد معاملات مؤكدة بعد. عند «تم الاستلام» أو «تم تأكيد الطلب» تنتقل المعاملة إلى هنا ويرى المنسق «جاري عمل اللازم».</div>`;
  return `<div class="panel"><div class="panel-h"><h3>طلبات التجديد المؤكدة</h3></div><div class="table-wrap"><table class="stbl"><thead><tr><th>م</th><th>الجالية</th><th>المعاملة</th><th>الحالة عند الموظفين</th><th>يراها المنسق</th><th>أكّدها</th><th></th></tr></thead><tbody>
    ${L.map(([k, m], i) => { const doc = k.startsWith("doc:") ? k.slice(4) : "", r = k.startsWith("req:") ? (S.reqs || []).find(x => x.id === k.slice(4)) : null;
      return `<tr><td class="n">${i + 1}</td><td>${esc(m.comm || r?.data?.comm || "—")}</td><td>${doc ? `تجديد الموافقة <bdi dir="ltr">${esc(doc)}</bdi>` : r ? `طلب ${esc(r.data?.kind || "")} <span class="num">ط-${esc(r.no ?? "")}</span>` : "طلب تجديد"}</td>
        <td><span class="chip warn">${SENT346_STAFF}</span></td><td><span class="chip">${SENT346_COORD}</span></td>
        <td>${esc(pname(m.by) || "—")}<br><span class="s">${esc(fmtTime(m.at))}</span></td>
        <td>${S.canWrite ? `<button type="button" class="btn btn-ghost" data-sent346back="${esc(k)}">إرجاع</button>` : ""}</td></tr>`; }).join("")}
    </tbody></table></div></div>`; }
const _vPortal346 = vPortal;
vPortal = function(){ const on = S.f.pvt === "sent", n = sent346().length + (S.reqs || []).filter(SENT346_REQ).length; let h = _vPortal346();
  h = h.replace(/(<button type="button" class="[^"]*" data-pvt="inbox">[\s\S]*?<\/button>)/, `$1<button type="button" class="${on ? "on" : ""}" data-pvt="sent">المعاملات المرسلة <span class="num">${n}</span></button>`);
  return on ? h + sent346Body() : h; };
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
  const nM = (S.reqs || []).filter(r => SENT346_REQ(r) && (r.data?.ack?.by || "") === S.me?.id).length;
  $("#view").innerHTML = `<div class="seg rq346"><button type="button" data-snt="" class="${S.f.snt === "m" ? "" : "on"}">كل المؤكدة</button><button type="button" data-snt="m" class="${S.f.snt === "m" ? "on" : ""}">أكّدتها أنا <span class="num">${esc(nM)}</span></button></div><div class="check"><b>المعاملات اللي أكّدها الموظفون وما زالت قيد العمل</b><span>المنسق يرى في البوابة «جاري عمل اللازم». عند الإنجاز تخرج من هنا تلقائيًا.</span></div>` + sent346Body();
  if (typeof afterRender === "function") afterRender("sent"); };
document.addEventListener("click", ev => { const t = ev.target.closest("[data-sent346open]"); if (!t) return; ev.preventDefault(); openLink("#req:" + t.dataset.sent346open); });
/* v373: خانة «المؤكدة» في «طلبات المنسقين» + «أكّدتها أنا»، وعلامة «مؤكد» على كل طلب مؤكد */
function sent346By(r){ const a = r.data?.ack || {}; const nm = (r.data?.ack?.by || "") === S.me?.id ? "أنا" : String(pname(a.by) || "").replace(/^—$/, ""); return nm ? " · " + nm : ""; }
const SENT346_MINE = r => (r.data?.ack?.by || "") === S.me?.id;
const _vInbox346 = vInbox;
vInbox = function(){ const all = S.reqs || [], f = S.f.rqc || "";
  if (f) S.reqs = all.filter(r => SENT346_REQ(r) && (f === "c" || SENT346_MINE(r)));
  let h; try { h = _vInbox346(); } finally { S.reqs = all; }
  for (const r of all) { if (!SENT346_REQ(r)) continue; const a = r.data?.ack || {};
    h = h.replace(`data-rq="${r.id}"><div class="rq-h">`, `data-rq="${r.id}"><div class="rq-h"><span class="chip ok" title="${esc(a.at ? fmtTime(a.at) : "")}">✓ مؤكد${esc(sent346By(r))}</span>`); }
  const nC = all.filter(SENT346_REQ).length, nM = all.filter(r => SENT346_REQ(r) && SENT346_MINE(r)).length;
  const bar = `<div class="seg rq346"><button type="button" data-rqc="" class="${f ? "" : "on"}">كل الطلبات</button><button type="button" data-rqc="c" class="${f === "c" ? "on" : ""}">المؤكدة <span class="num">${esc(nC)}</span></button><button type="button" data-rqc="m" class="${f === "m" ? "on" : ""}">أكّدتها أنا <span class="num">${esc(nM)}</span></button></div>`
    + (f && !(f === "c" ? nC : nM) ? `<div class="empty">لا توجد طلبات ${f === "m" ? "أكّدتها أنت" : "مؤكدة"} قيد العمل.</div>` : "");
  const j = h.indexOf('<div class="toolbar">'); return j < 0 ? bar + h : h.slice(0, j) + bar + h.slice(j); };
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rqc]"); if (!t) return; S.f.rqc = t.dataset.rqc; render(); });
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-snt]"); if (!t) return; S.f.snt = t.dataset.snt; render(); });
