/* ================= v760: تغطية التسجيل =================
   التسجيل شرط لاحتساب الخطبة من 1/1/2027، ولم يكن في النظام ما يقول من لم يسجّل. لكل جمعة: كم مسجدًا سجّل، ومن بقي عند كل منسق، ورسالة واتساب جاهزة يرسلها الموظف بيده.
   المصدر kh_id الذي يربطه الخادم (rec_kh_find). ما لم يُربط بمسجد في كشف الخطباء يظهر وحده، فلا يضيع على صاحبه. لا قرار هنا ولا احتساب. */
const REC_MIN = 300;   /* أقصر من خمس دقائق تجربة لا خطبة */
/* قراءة خفيفة كاملة لثلاث جمع: القائمة الظاهرة محدودة بـ300 تسجيل، فلا يُبنى عليها «لم يسجّل» */
const RCV = { k:"", rows:null, un:[], at:0, busy:false, err:false };
async function recLoad(){ const k = jlSec(); if (RCV.busy || (RCV.k === k && Date.now() - RCV.at < 6e4)) return; RCV.busy = true;
  try { const since = recFris()[2], [{ data, error, complete }, U] = await Promise.all([sbAll("sermon_recs", { select:"id,fri,mosque,khatib,secs,kh_id,kind,proof", filter:q => q.eq("kind", "sermon").eq("dept", k).neq("comm", "__test__").gte("fri", since) }), sb.rpc("staff_rec_unsent", { p_since:since }).then(x => x, error => ({ error }))]); if (U?.error) logErr("recLoad:unsent", U.error);
    RCV.at = Date.now(); const bad = !!error || complete === false; if (bad) logErr("recLoad", error || new Error("قراءة ناقصة")); if (RCV.k !== k) RCV.rows = null; RCV.k = k; RCV.err = bad; RCV.un = Array.isArray(U?.data) ? U.data : []; if (!bad) RCV.rows = data || []; if (S.view === "sermrec" && $("#drawer").hidden) render(); }
  finally { RCV.busy = false; } }
const recOf = fri => (RCV.rows || []).filter(r => r.fri === fri && !r.proof?.withdrawn && (r.secs || 0) >= REC_MIN);
function recCover(fri){ const R = recOf(fri), has = new Set(R.map(r => r.kh_id).filter(Boolean)), K = [...S.khatibs].filter(([, k]) => k.mosque), miss = K.filter(([id]) => !has.has(id)), by = new Map();
  for (const [id, k] of miss) { const c = k.comm || "بلا منسق"; if (!by.has(c)) by.set(c, []); by.get(c).push({ id, k }); }
  return { n:K.length, ok:K.length - miss.length, by:[...by].sort((a, b) => b[1].length - a[1].length), loose:R.filter(r => !r.kh_id) }; }
/* v805: رُفع ملف خطبته ولم يضغط «إرسال» (أربع خطب يوم 25/12/2026). البوابة تقبل الإرسال المتأخر 7 أيام، فيُذكَّر صاحبها برسالة يرسلها الموظف بيده */
const recUnMsg = u => waMsg({ t:"تسجيل خطبة الجمعة", who:waTo(u.name), s:`سجّلت خطبة الجمعة ${fmt(u.fri)} في ${waMos(u.mosque)}، ولم تُرسل للقسم بعد.`, x:["افتح البوابة من الجوال نفسه، واضغط «إرسال الآن» في التنبيه الظاهر أعلى الصفحة."], l:["البوابة", recPubURL().split("#")[0]], end:WA_W });
const recUnRow = u => { const ph = waNum(u.phone), late = Date.now() - new Date(u.at) > 6048e5;   /* الخادم لا يقبل ما مضى عليه 7 أيام */ return `<div class="rcv-r"><div><b>${esc(u.name)}</b><span class="s">${esc(`${waMos(u.mosque)} · سجّل نحو ${arCount(Math.max(1, Math.round(u.secs / 60)), "دقيقة")} ولم يضغط «إرسال»`)}</span></div><span class="chip warn">${late ? "انتهت مهلة الإرسال" : "لم تُرسل"}</span>${late ? "" : ph ? `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${esc(ph)}?text=${esc(encodeURIComponent(recUnMsg(u)))}">${icon("i-wa")} تذكير</a>` : `<span class="s">لا هاتف مسجل</span>`}</div>`; };
/* آخر جمعة مضى وقت خطبتها، ثم التي قبلها */
const recFris = () => { const n = nextFri(), last = n === TODAY && kwNow().getHours() >= 13 ? n : addDays(n, -7); return [last, addDays(last, -7), addDays(last, -14)]; };
const recMsg = (co, fri, L) => waMsg({ t:"تسجيل خطبة الجمعة", who:waTo(co?.name), s:`لم يصلنا تسجيل خطبة الجمعة ${fmt(fri)} من ${L.length > 1 ? "المساجد الآتية" : "المسجد الآتي"}.`, x:L.map(x => `• ${waMos(x.k.mosque, x.k.area)}${x.k.pri ? `، الخطيب: ${x.k.pri}` : ""}`), l:["رابط التسجيل", recPubURL()], n:`التسجيل مطلوب كل جمعة ابتداءً من ${fmt("2027-01-01")}. من لا حساب له ينشئه من الرابط باسمه ورقم هاتفه.`, end:WA_W });
function recPanel(){ if (S.view === "sermrec") void recLoad(); if (!S.khatibs?.size || RCV.k !== jlSec()) return "";
  const rcvBad = RCV.err ? `<div class="check warn"><b>تعذّر تحديث «من لم يسجّل الخطبة»</b><span>${RCV.rows ? "المعروض آخر قراءة مكتملة." : "لا يُعرض عدد من قراءة ناقصة."}</span><button type="button" class="btn" data-rcvgo>إعادة المحاولة</button></div>` : ""; if (!RCV.rows) return rcvBad;
  const F = recFris(), fri = F.includes(S.f.rcfri) ? S.f.rcfri : F[0], C = recCover(fri), left = C.n - C.ok, U = RCV.un.filter(u => u.fri === fri);
  const rcvRow = ([cm, L]) => { const co = coFor(cm).find(c => c.role === "منسق") || coFor(cm)[0], ph = waNum(co?.phone);
    return `<div class="rcv-r"><div><b>${esc(cm)}</b><span class="s">${esc(L.map(x => waMos(x.k.mosque, x.k.area)).join(" · "))}</span></div><span class="chip warn">${esc(arCount(L.length, "مسجد"))}</span>${ph ? `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${esc(ph)}?text=${esc(encodeURIComponent(recMsg(co, fri, L)))}">${icon("i-wa")} رسالة للمنسق</a>` : `<span class="s">لا هاتف مسجل للمنسق</span>`}</div>`; };
  return rcvBad + `<details class="panel rcv"${S.f.rcop ? " open" : ""} data-rcv><summary><b>من لم يسجّل الخطبة</b><span class="chip${left ? " warn" : " ok"}">${esc(`سجّل ${C.ok} من ${C.n}`)}</span>${C.loose.length ? `<span class="chip bad">${esc(`${arCount(C.loose.length, "تسجيل")} بلا مسجد في الكشف`)}</span>` : ""}${U.length ? `<span class="chip warn">${esc(`${arCount(U.length, "خطبة")} لم تُرسل`)}</span>` : ""}</summary>
    <div class="toolbar"><label class="fld"><span>الجمعة</span><select class="f" data-rcfri>${F.map(f => `<option value="${esc(f)}"${f === fri ? " selected" : ""}>${esc(fmt(f))}</option>`).join("")}</select></label></div>
    ${C.loose.map(r => `<div class="check warn"><b>${esc(`${r.khatib || "خطيب"}، ${r.mosque || "مسجد غير مكتوب"}`)}</b><span>وصل تسجيله، وهذا المسجد ليس في كشف الخطباء، فلا يُحتسب حتى يُضاف المسجد أو يُصحح اسمه.</span></div>`).join("")}
    ${U.map(recUnRow).join("")}
    ${left ? C.by.map(rcvRow).join("") : `<div class="empty">كل المساجد سجّلت خطبة هذه الجمعة</div>`}</details>`; }
document.addEventListener("click", ev => { const t = ev.target.closest?.("[data-rcvgo]"); if (!t) return; t.disabled = true; RCV.at = 0; void recLoad(); });
document.addEventListener("toggle", ev => { if (ev.target.dataset?.rcv !== undefined) S.f.rcop = ev.target.open ? 1 : ""; }, true);
document.addEventListener("change", ev => { if (ev.target.dataset?.rcfri === undefined) return; S.f.rcfri = ev.target.value; const y = scrollY; render(); scrollTo(0, y); });
