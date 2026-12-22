/* ================= v351 (طلب يوسف 14/12/2026): طلب المنسق واضح من أول نظرة =================
   1) «مسار الطلب» في أعلى كل طلب: ١ الاستلام (زر «تم الاستلام» يصل المنسق: تم استلام طلبكم وجاري عمل اللازم)،
      ٢ المسؤول عن الطلب (إسناد لموظف؛ يظهر في «صندوق عملي» عنده)، ٣ الإنجاز («تم عمل اللازم» أو تأكيد الحجز/الاعتذار).
   2) الفصل بين ما كتبه المنسق وما في النظام: عنوان «ما كتبه المنسق»، وفي «تحديث بيانات» جدول مقارنة الفريق المرسل
      مع «المنسقون» في النظام (جديد، تغيّر الهاتف، مطابق، مكرر، ناقص، وفي النظام ولم يُذكر).
   3) زر «اعتماد وإضافة الأنشطة للنظام» لا يظهر لطلب بلا أنشطة (تحديث بيانات، حجز قاعة). */
const RQ340_DONE = ["معتمد", "مرفوض", "مكتمل", "ملغى"];
const ph340 = p => String(p || "").replace(/\D/g, "").slice(-8);
const nm340 = s => String(s || "").replace(/[ً-ٰٟ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
function rq340Owner(r){ const o = r.data?.owner; return o?.id ? o : null; }
/* The request is the source of truth; these are not additional tasks or database writes. */
function rq340TaskRows(rows, user, dept){
  if (!user || !dept) return [];
  const open = new Map();
  for (const r of rows || []) {
    const owner = rq340Owner(r);
    if (!r.id || !owner || String(owner.id) !== String(user) || r.dept && r.dept !== dept) continue;
    if (RQ340_DONE.includes(r.status) || r.data?.done || r.data?.deleted_at) continue;
    open.set(String(r.id), r);
  }
  return [...open.values()].sort((a,b)=>String(b.data.owner.at || "").localeCompare(String(a.data.owner.at || "")));
}
function rq340Tasks(user=S.me?.id){
  if (!S.me?.id || S.reqLoadedScope !== reqAccountScope()) return [];
  return rq340TaskRows(S.reqs,user,jlSec());
}
function rq340TaskCards(rows){
  return rows.map(r=>`<button type="button" class="tk" data-jl-assigned-open="${esc(String(r.id))}">
    <span class="tk-h"><span class="chip">${esc(rqNo(r))}</span><span class="chip warn">طلب مسند · يحتاج إجراء</span></span>
    <b>${esc(r.data?.subj || r.data?.kind || "متابعة طلب منسق")}</b><span class="s">فتح الطلب</span></button>`).join("");
}
const rq340NoticeKey = r => JSON.stringify([String(r.id),r.data.owner.id,r.data.owner.at || ""]);
function rq340NoticeRead(rows){
  const scope=reqAccountScope(); if(!scope)return;
  const k="jl-req-assignment-seen:"+scope;
  try {
    const prior=new Set(JSON.parse(localStorage.getItem(k) || "[]"));
    for (const r of rows) prior.add(rq340NoticeKey(r));
    localStorage.setItem(k,JSON.stringify([...prior].slice(-300)));
  } catch (_) { /* badge can still follow the outstanding request */ }
}
function rq340Notices(){
  let seen;
  try { seen=new Set(JSON.parse(localStorage.getItem("jl-req-assignment-seen:"+reqAccountScope()) || "[]")); }
  catch (_) { seen=new Set(); }
  return rq340Tasks().map(r=>({ r, unread:!seen.has(rq340NoticeKey(r)) }));
}
function rq340NoticeHtml(heading){
  const rows=rq340Notices();
  if(!rows.length)return "";
  const head=heading ? '<div class="nt-h">طلبات مسندة إليك</div>' : "";
  return head + '<div class="nt-l">' + rows.map(({r,unread})=>`<button type="button" class="nt-i${unread ? " new" : ""}" data-jl-assigned-notice="${esc(String(r.id))}" style="--c:var(--gold)">
    <span class="nt-ic"><svg><use href="#i-inbox"/></svg></span>
    <span class="nt-b"><span class="nt-t">أُسند إليك الطلب ${esc(rqNo(r))}</span><span class="nt-d">${esc([r.data?.kind || "طلب منسق", r.data?.comm].filter(Boolean).join("، "))}</span><span class="nt-m"><span class="nt-cta">فتح الطلب ‹</span></span></span>${unread ? `<i class="nt-dot" aria-label="غير مقروء"></i>` : ""}</button>`).join("") + '</div>';
}
document.addEventListener("click", ev=>{
  const b=ev.target.closest?.("[data-jl-assigned-open],[data-jl-assigned-notice]");
  if (!b) return;
  const personal=b.dataset.jlAssignedNotice !== undefined;
  const id=b.dataset.jlAssignedNotice || b.dataset.jlAssignedOpen;
  const rows=personal ? rq340Tasks() : (S.f.tkt || (tkMgr() ? "team" : "mine")) === "team" ? tkPeople().flatMap(p=>rq340Tasks(p.id)) : rq340Tasks();
  const r=rows.find(x=>String(x.id)===id);
  if (!r) return toast("هذا الطلب غير مسند حاليًا أو أُنجز.");
  if (personal) { rq340NoticeRead([r]); $("#bell-pop")?.remove(); $("#nc-scrim")?.remove(); bellRefresh(); }
  return openNoticeRequest(id);
});
function ibSaveFollowup(user,dept,key,undo){
  const tbl=sb.from("personal_work_followup");
  return undo ? tbl.delete().eq("user_id",user).eq("dept",dept).eq("request_key",key)
    : tbl.upsert({user_id:user,dept,request_key:key},{onConflict:"user_id,dept,request_key",ignoreDuplicates:true});
}
function rq340Flow(r){
  const d = r.data || {}, ack = d.ack, own = rq340Owner(r), done = RQ340_DONE.includes(r.status) || d.done, k = d.kind || "جديد";
  const st = (n, on, t, body) => `<li class="rf-s ${on ? "ok" : ""}"><span class="rf-n">${on ? "✓" : n}</span><div><b>${t}</b>${body}</div></li>`;
  const who = id => esc(pname(id) || "—");
  const people = (S.profiles || []).filter(p => p.id && p.active !== false);
  const s1 = st(1, !!ack, "الاستلام", ack ? `<span class="rf-m">استُلم ${ack.at ? fmt(String(ack.at).slice(0, 10)) : ""}${ack.by ? ` بواسطة ${who(ack.by)}` : ""}، والمنسق يرى: «تم استلام طلبكم، وجاري عمل اللازم»</span>`
    : (S.canWrite && !done ? `<span class="rf-m">لم يُبلَّغ المنسق بعد</span><button type="button" class="btn btn-primary" data-rf340="ack">تم الاستلام</button>` : `<span class="rf-m">—</span>`));
  const s2 = st(2, !!own, "المسؤول عن الطلب", (own ? `<span class="rf-m">${who(own.id)}${own.by && own.by !== own.id ? `، أسنده ${who(own.by)}` : ""}</span>` : `<span class="rf-m">لم يُسند لأحد</span>`)
    + (S.canWrite && !done && (!own || S.admin) ? `<span class="rf-a"><select class="f" data-rf340own aria-label="إسناد الطلب"><option value="">${own ? "تغيير المسؤول…" : "إسناد إلى…"}</option>${people.map(p => `<option value="${esc(p.id)}">${esc(p.name || p.username || "")}${p.id === S.me.id ? " (أنا)" : ""}</option>`).join("")}</select></span>` : ""));
  const s3 = st(3, !!done, "الإنجاز", done ? `<span class="rf-m">${esc(r.status === "مرفوض" ? "اعتُذر عن الطلب" : "تم عمل اللازم")}${d.done?.at ? ` في ${fmt(String(d.done.at).slice(0, 10))}` : ""}${d.done?.by ? ` بواسطة ${who(d.done.by)}` : ""}</span>`
    : `<span class="rf-m">${k === "حجز قاعة" ? "بعد التنفيذ: «تأكيد الحجز» أو «اعتذار» في بطاقة الحجز" : r.status === "بانتظار الموافقة" ? "تم عمل اللازم، بانتظار الموافقة" : "بعد التنفيذ اضغط «تم عمل اللازم» أسفل التفاصيل"}</span>`);
  return `<section class="rf340" aria-label="مسار الطلب"><div class="rf-h"><b>مسار الطلب</b><span class="chip ${RQ_C?.[r.status] || ""}">${esc(r.status || "جديد")}</span></div><ol>${s1}${s2}${s3}</ol></section>`;
}
/* مقارنة الفريق المرسل بما في النظام */
function rq340Team(r){
  const d = r.data || {}, sent = (d.team || []).filter(t => t && (t.name || t.phone)); if (!sent.length) return "";
  const comm = commBase(String(d.comm || "").split(" - ")[0]);
  const sys = (S.coords || []).filter(c => commBase(String(c.comm || "").split(" - ")[0]) === comm && c.status !== "سابق");
  const seen = new Set(), used = new Set(), rows = [];
  sent.forEach(t => { const key = nm340(t.name) + "|" + ph340(t.phone);
    if (seen.has(nm340(t.name)) && !ph340(t.phone)) { rows.push([t, null, "dup", "مكرر في الطلب (بلا هاتف)"]); return; }
    if (seen.has(key)) { rows.push([t, null, "dup", "مكرر في الطلب"]); return; } seen.add(key); seen.add(nm340(t.name));
    const m = sys.find(c => nm340(c.name) === nm340(t.name)) || (ph340(t.phone) && sys.find(c => ph340(c.phone) === ph340(t.phone)));
    if (m) used.add(m);
    if (!ph340(t.phone)) rows.push([t, m, "warn", "الهاتف غير مكتوب"]);
    else if (!m) rows.push([t, null, "new", "جديد، غير موجود في النظام"]);
    else if (ph340(m.phone) !== ph340(t.phone)) rows.push([t, m, "chg", `تغيّر الهاتف (في النظام ${m.phone || "—"})`]);
    else if (nm340(m.name) !== nm340(t.name)) rows.push([t, m, "chg", `الاسم في النظام: ${m.name}`]);
    else rows.push([t, m, "same", "مطابق للنظام"]); });
  const miss = sys.filter(c => !used.has(c));
  const nNew = rows.filter(x => x[2] === "new").length, nChg = rows.filter(x => x[2] === "chg").length;
  return `<section class="tc340"><div class="tc-h"><b>الفريق: ما أرسله المنسق مقارنة بالنظام</b><span class="tc-sum">${arCount(nNew, "اسم جديد")}، ${arCount(nChg, "تعديل")}${miss.length ? `، ${arCount(miss.length, "اسم")} في النظام لم يُذكر` : ""}</span></div>
    <div class="tc-w"><table class="tc-t"><thead><tr><th>الاسم كما كتبه المنسق</th><th>الصفة</th><th>الهاتف</th><th>النتيجة</th></tr></thead><tbody>${
      rows.map(([t, m, c, why]) => `<tr class="tc-${c}"><td>${esc(t.name || "—")}</td><td>${esc(t.role || "")}</td><td><bdi dir="ltr">${esc(t.phone || "—")}</bdi></td><td><span class="tc-b">${esc(why)}</span></td></tr>`).join("")}${
      miss.map(c => `<tr class="tc-miss"><td>${esc(c.name || "")}</td><td>${esc(c.role || "")}</td><td><bdi dir="ltr">${esc(c.phone || "—")}</bdi></td><td><span class="tc-b">في النظام ولم يذكره المنسق</span></td></tr>`).join("")}</tbody></table></div>
    <p class="tc-n">الطلب لا يغيّر النظام وحده. بعد المراجعة عدّل «المنسقون» ثم اضغط «تم عمل اللازم».</p>
    <div class="br-acts"><button type="button" class="btn" data-go="coords">فتح «المنسقون»</button></div></section>`;
}
const _reqForm340 = reqForm;
reqForm = async function(id){ await _reqForm340(id); const r = S.reqs.find(x => x.id === id); if (!r || S.form?.id !== id) return;
  const b = $(".drawer-b"); if (!b) return; b.querySelector(".rf340")?.remove(); b.querySelector(".tc340")?.remove();
  const top = b.querySelector(".rq339"); if (top) top.insertAdjacentHTML("afterend", rq340Flow(r)); else b.insertAdjacentHTML("afterbegin", rq340Flow(r));
  /* ما كتبه المنسق */
  const sm = b.querySelector(".rqd summary b"); if (sm) sm.textContent = `ما كتبه المنسق في الطلب ${rqNo(r)}`;
  const tc = rq340Team(r); if (tc) { const rqd = b.querySelector(".rqd"); rqd?.querySelectorAll(".rqd-n").forEach(n => { if (/بيانات الفريق المرسلة/.test(n.querySelector("span")?.textContent || "")) n.remove(); });
    (rqd || b.querySelector(".rf340")).insertAdjacentHTML("afterend", tc); }
  if (!(r.data?.acts || []).length && ["تحديث بيانات", "حجز قاعة"].includes(r.data?.kind)) document.querySelector(".drawer-f [data-rqapprove]")?.setAttribute("hidden", "");
  /* بطاقة «معاملة نشاط جالية» تخص طلبات الأنشطة فقط */
  if (["تحديث بيانات", "حجز قاعة"].includes(r.data?.kind)) b.querySelector(":scope > .pc-bar")?.remove();
};
async function rq340SetOwner(id, uid){ const r = S.reqs.find(x => x.id === id); if (!r) return; const now = new Date().toISOString();
  const data = { ...r.data, owner:uid ? { id:uid, by:S.me.id, at:now } : null };
  const { error } = await sb.from("requests").update({ data, updated_at:now }).eq("id", r.id); if (error) return writeFail(error);
  Object.assign(r, { data }); bellRefresh(); ibBadges(true); toast(uid ? `أُسند الطلب إلى ${pname(uid)}، ويظهر في «صندوق عملي» عنده` : "أُلغي الإسناد"); reqForm(r.id); render(); }
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-rf340]"); if (!t) return;
  if (t.dataset.rf340 === "ack") { t.disabled = true; await rqAck(""); } });
document.addEventListener("change", ev => { const s = ev.target.closest && ev.target.closest("[data-rf340own]"); if (!s || !s.value || !S.form?.id) return; rq340SetOwner(S.form.id, s.value); });


/* صندوق عملي: الطلبات المسندة إليّ */
if (typeof ibCollect === "function") {
  const _ibCollect340 = ibCollect;
  ibCollect = function(...a){ const L = _ibCollect340(...a); if (!Array.isArray(L) || !S.me?.id) return L;
    for (const r of S.reqs || []) { const o = rq340Owner(r); if (!o || o.id !== S.me.id || RQ340_DONE.includes(r.status) || L.some(x => x.k === "req" && x.id === r.id)) continue;
      L.push({ base:(typeof IB_BASE === "object" && IB_BASE.req) || 2, k:"req", id:r.id, key:`req:${r.id}`, t:r.data?.subj || r.data?.comm || "طلب منسق", s:[r.no ? `ط-${r.no}` : "", r.data?.comm || "", "مسند إليك"], due:null, at:o.at, open:() => openLink("req:" + r.id) }); }
    return L; };
}
