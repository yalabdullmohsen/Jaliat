/* ================= v300 (B12-watheqa، أمر المالك 10/12/2026): مركز المراسلات الموحد ولوحة مراقبة التكامل =================
   داخل صفحة «وثيقة» القائمة (لا نظام موازٍ):
   1) مركز المراسلات: وارد، صادر، داخلي، ينتظر ردًا، موافقات، عدم موافقات، يحتاج إجراء، مرفقات، متأخرات، مرتبط بالأنشطة، للمراجعة، وبحث شامل.
      بعد تطبيق B12 تأتي الصفوف من الخادم (wqx_center) بنتيجة الرد المستخرجة ودرجة ثقتها وبحث داخل النص والمرفقات؛
      وقبلها تُحسب الصناديق نفسها من بيانات الصفحة (S.wq) دون نتيجة مستخرجة. الفحص بـ wqx_available مرة لكل جلسة.
   2) صفحة المعاملة (#wqc:<id>): تسلسل واحد: الطلب ← الرد ← المرفقات ← النتيجة ← الإجراء التالي، مع الحقول المستخرجة ومصدر كل حقل
      وصفحته، وتأكيد النتيجة بقرار موظف (الاستنتاج الآلي ليس قرارًا رسميًا)، وقرارات طابور المراجعة، والمسودات (المسار العكسي).
   3) لوحة مراقبة التكامل (للمحرر والمدير): حالة الاتصال، آخر اتصال ناجح، آخر كتاب، زمن الوصول المقيس، الطابور، الفاشل وأسبابه،
      غير المرتبط، المراجعة، فروقات المقارنة، عمر الرمز، والتنبيهات؛ والجزء الوحيد الباقي على جهاز الموظف.
   4) Realtime على wqx_events (تحترم RLS): حدث جديد يحدّث المركز فورًا، ويُعرض مرة واحدة لكل مفتاح حدث.
   لا شيء هنا يصدر تصريحًا أو يعتمد مكافأة أو يلغي نشاطًا أو يمس الحجوزات. الإرسال والتوقيع داخل وثيقة وحدها. */
const WQX = { avail:null, mode:"", box:"all", q:"", data:null, busy:false, err:"", at:0, seq:0, more:30, health:null, hAt:0, hBusy:false, tl:{}, ch:null, seen:new Set() };
const WQX_ORIGIN = "https://watheqa.awqaf.gov.kw";

/*WQX-PURE*/
const WQX_BOXES = [["all", "الكل"], ["in", "وارد"], ["out", "صادر"], ["internal", "داخلي"], ["awaiting", "ينتظر ردًا"], ["approvals", "موافقات"], ["refusals", "عدم موافقات"],
  ["action", "يحتاج إجراء"], ["attachments", "مرفقات"], ["overdue", "متأخرات"], ["linked", "مرتبط بالأنشطة"], ["review", "للمراجعة"]];
const WQX_TONE = { "موافقة":"ok", "موافقة جزئية":"warn", "تمديد":"ok", "مشروطة":"warn", "استكمال":"warn", "تعديل":"warn", "عدم موافقة":"bad", "إلغاء":"bad", "إحالة":"", "غير حاسم":"", "طلب":"", "داخلي":"" };
const WQX_OUTCOMES = ["موافقة", "موافقة جزئية", "مشروطة", "عدم موافقة", "استكمال", "تعديل", "تمديد", "إحالة", "إلغاء", "غير حاسم"];
const WQX_SRC = { subj:"الموضوع", body:"نص الكتاب", actions:"الإجراءات", att:"المرفق", structured:"بيانات وثيقة" };
const WQX_FIELDS = [["letter_no", "رقم الكتاب"], ["letter_date", "تاريخه"], ["entity", "الجهة"], ["refs", "المراجع"], ["expires", "انتهاء الموافقة"], ["start", "البداية"],
  ["duration", "المدة"], ["mosques", "المساجد"], ["communities", "الجاليات واللغات"], ["speakers", "المحاضرون"], ["days", "الأيام"], ["times", "الأوقات"], ["dates", "تواريخ مذكورة"], ["hijri", "تواريخ هجرية"], ["conditions", "الشروط"]];
/* «DD/MM/YYYY» → «YYYY-MM-DD» أو "" */
const wqxIso = s => { const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(String(s || "")); return m ? `${m[3]}-${m[2]}-${m[1]}` : ""; };
const wqxDays = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
/* صفوف المركز من بيانات الصفحة (قبل تطبيق B12): نفس شكل wqx_center بلا نتيجة مستخرجة */
function wqxLocalRows0(wq, actDocs){ const kids = new Map(), docs = new Map();
  for (const w of wq) if (w.parent) kids.set(w.parent, (kids.get(w.parent) || 0) + 1);
  for (const d of actDocs || []) if (d) docs.set(d, (docs.get(d) || 0) + 1);
  return wq.map(w => ({ id:String(w.id), no:w.no || "", doc_date:w.doc_date || "", d:wqxIso(w.doc_date), subj:w.subj || "", dir:w.dir || "", kind:w.kind || "", status:w.status || "",
    outcome:null, confidence:null, confirmed:null, att:Array.isArray(w.att_meta) ? w.att_meta.length : 0, parent:w.parent || null, replies:kids.get(w.id) || 0,
    acts:w.no ? docs.get(w.no) || 0 : 0, review:false, track:null, expires:null })); }
function wqxIn0(r, box, today, od){ const oc = r.confirmed || r.outcome, awaiting = r.dir === "out" && r.kind === "طلب" && !r.replies;
  switch (box) {
    case "all": return true; case "in": return r.dir === "in"; case "out": return r.dir === "out"; case "internal": return r.dir === "internal";
    case "awaiting": return awaiting; case "approvals": return ["موافقة", "موافقة جزئية", "مشروطة", "تمديد"].includes(oc) || r.kind === "موافقة";
    case "refusals": return oc === "عدم موافقة" || r.kind === "رفض"; case "action": return ["استكمال", "تعديل", "مشروطة", "موافقة جزئية"].includes(oc) || !!r.review || r.track === "follow";
    case "attachments": return r.att > 0; case "overdue": return awaiting && !!r.d && wqxDays(r.d, today) > od; case "linked": return r.acts > 0; case "review": return !!r.review;
    default: return false; } }
function wqxLocal(rows, box, q, today, od){ const base = rows.filter(r => qhas(`${r.no} ${r.subj}`, q)), counts = {};
  for (const [k] of WQX_BOXES) counts[k] = base.filter(r => wqxIn(r, k, today, od)).length;
  const list = base.filter(r => wqxIn(r, box, today, od)).sort((a, b) => (b.d || "").localeCompare(a.d || "") || String(b.id).localeCompare(String(a.id)));
  return { box, total:list.length, counts, rows:list, local:true }; }
/* التسلسل المحلي: الطلب الأصلي ثم ردوده المرتبطة (parent) */
function wqxLocalChain(wq, id){ const by = new Map(wq.map(w => [String(w.id), w])); let root = by.get(String(id)), g = 0;
  while (root && root.parent && by.has(root.parent) && g++ < 6) root = by.get(root.parent);
  if (!root) return null; const kids = wq.filter(w => w.parent === root.id && w.id !== root.id);
  return [root, ...kids, ...(kids.some(k => String(k.id) === String(id)) || String(root.id) === String(id) ? [] : [by.get(String(id))])].filter(Boolean); }
/* حالة الاتصال من آخر دفع ناجح */
function wqxConn(lastIso, nowMs, staleH){ if (!lastIso) return "unknown"; const h = (nowMs - Date.parse(lastIso)) / 36e5; return h < (staleH || 6) ? "ok" : h < 24 ? "late" : "down"; }
const WQX_CONN = { ok:["متصل", "ok"], late:["متأخر", "warn"], down:["متوقف", "bad"], unknown:["غير معروف", ""] };
/* الإجراء التالي محليًا (بلا استخراج الخادم) */
function wqxNextLocal0(chain){ const reply = chain.slice(1).find(w => ["موافقة", "رفض", "رد"].includes(w.kind));
  if (!reply) return chain[0]?.dir === "out" ? "بانتظار الرد: تابع الطلب" : "لا إجراء مطلوب";
  return reply.kind === "موافقة" ? "سجّل الموافقة ثم أصدر التصاريح وأبلغ المنسق" : reply.kind === "رفض" ? "أبلغ المنسق بعدم الموافقة" : "اقرأ الرد وحدد الإجراء"; }
/*WQX-PURE-END*/

const wqxOd = () => 14;
const wqxN = n => String(n ?? 0);
const wqxTile = (t, v, s, tone) => `<div class="wqx-k ${tone || ""}"><span>${t}</span><b>${v}</b>${s ? `<small>${s}</small>` : ""}</div>`;
const wqxWhen = iso => { if (!iso) return "—"; const d = new Date(iso); if (isNaN(d)) return "—"; const kw = new Date(d.getTime() + 3 * 36e5).toISOString();
  return `${fmt(kw.slice(0, 10))} · ${t12(kw.slice(11, 16))}`; };
const wqxNo = no => no ? `<bdi dir="ltr" class="num">${esc(no)}</bdi>` : "";
const wqxChip = (oc, conf, confirmed) => !oc || ["طلب", "داخلي"].includes(oc) ? "" :
  `<span class="chip ${WQX_TONE[oc] || ""}" title="${confirmed ? "مؤكدة من موظف" : "استنتاج آلي ليس قرارًا رسميًا"}">${esc(oc)}${confirmed ? ` ${ei("check")}` : conf != null ? ` <small class="num">${Math.round(conf * 100)}٪</small>` : ""}</span>`;
const wqxDirLbl = d => ({ in:"وارد", out:"صادر", internal:"داخلي" })[d] || "كتاب";

async function wqxProbe(){ if (WQX.avail !== null) return WQX.avail;
  try { const { data, error } = await sb.rpc("wqx_available"); WQX.avail = !error && !!data; WQX.mode = data?.mode || ""; } catch (e) { WQX.avail = false; logErr("wqx_probe", e); }
  if (WQX.avail) wqxLive(); return WQX.avail; }
async function wqxLoad0(){ const my = ++WQX.seq; WQX.busy = true;
  if (await wqxProbe()) {
    const { data, error } = await sb.rpc("wqx_center", { p_box:WQX.box, p_q:WQX.q || null, p_limit:200, p_offset:0 });
    if (my !== WQX.seq) return; WQX.busy = false; WQX.at = Date.now();
    if (error || !data || typeof data !== "object") { WQX.err = error?.code === "42501" ? "حدّد القسم أولًا لعرض مراسلاته" : "تعذّر تحميل مركز المراسلات الآن، وبقية الصفحة تعمل"; return; }
    WQX.err = ""; WQX.data = data; return; }
  if (my !== WQX.seq) return; WQX.busy = false; WQX.at = Date.now(); WQX.err = "";
  WQX.data = wqxLocal(wqxLocalRows(S.wq || [], [...(S.acts?.values?.() || [])].map(a => a?.doc)), WQX.box, WQX.q, TODAY, wqxOd()); }
/* المهلة تُحسب من آخر محاولة (WQX.at/hAt) لا من وجود نتيجة: نتيجة فارغة (null) من الخادم كانت تعيد الرسم ثم الطلب ثم الرسم بلا توقف
   (حلقة microtasks تجمّد الصفحة وتنهار بالذاكرة). الإبطال المقصود يصفّر at/hAt. */
function wqxEnsure(){ if (WQX.busy || (WQX.at && Date.now() - WQX.at < 6e4)) return; wqxLoad().then(() => { if (S.view === "watheqa" && $("#drawer").hidden) render(); }); }
async function wqxHealth(force){ if (!S.canWrite || WQX.hBusy || (!force && WQX.hAt && Date.now() - WQX.hAt < 6e4)) return;
  WQX.hBusy = true; try { if (await wqxProbe()) { const { data, error } = await sb.rpc("wqx_health_info"); WQX.health = error || !data || typeof data !== "object" ? { err:true } : data; } else WQX.health = { local:true }; }
  finally { WQX.hBusy = false; WQX.hAt = Date.now(); } if (S.view === "watheqa" && $("#drawer").hidden) render(); }

function wqxRow(r){ const sub = [wqxNo(r.no), r.doc_date ? fmt(wqxIso(r.doc_date)) : "", r.att ? `${ei("clip")}${r.att}` : "", r.replies ? `${arCount(r.replies, "رد", { acc:1 })}` : "",
    r.acts ? `${arCount(r.acts, "نشاط", { acc:1 })}` : "", r.expires ? `تنتهي ${esc(r.expires)}` : ""].filter(Boolean).join(" · ");
  return `<button type="button" class="wqx-r" data-wqxopen="${esc(r.id)}"><span class="chip wqx-d ${esc(r.dir || "")}">${wqxDirLbl(r.dir)}</span>
    <span class="wqx-t"><b>${esc(r.subj || "—")}</b><span class="s">${sub}</span></span>
    <span class="wqx-c">${wqxChip(r.confirmed || r.outcome, r.confidence, !!r.confirmed)}${r.review ? `<span class="chip warn">مراجعة</span>` : ""}</span></button>`; }
function wqxFillBox(){ if (typeof ACT_FILL_Q === "undefined" || !ACT_FILL_Q.size || !S.canWrite) return "";
  const L = [...ACT_FILL_Q.values()].slice(0, 20);
  return `<details class="wqx-fill"><summary><b>اقتراحات إكمال الأنشطة من كتبها</b> <span class="num">${ACT_FILL_Q.size}</span><span class="s">لا يُكتب شيء إلا باعتمادك</span></summary>
    ${L.map(q => { const a = S.acts.get(q.id) || {}; return `<div class="wqx-fi"><span><b>${esc(a.title || a.comm || q.id)}</b><span class="s">${esc(q.done)}: ${esc(Object.entries(q.p).filter(([k]) => !["gov", "daily"].includes(k)).map(([, v]) => Array.isArray(v) ? v.join("، ") : v).join(" · "))} · من ${wqxNo(q.no)}</span></span>
      <button type="button" class="btn" data-wqxfill="${esc(q.id)}">اعتماد</button><button type="button" class="btn btn-ghost" data-wqxfillx="${esc(q.id)}">تجاهل</button></div>`; }).join("")}</details>`; }
function wqxPanel(){ wqxEnsure(); const D = WQX.data, C = D?.counts || {}, L = D?.rows || [];
  const src = WQX.avail ? (WQX.mode === "primary" ? "من محرك الخادم" : "من محرك الخادم (وضع المقارنة)") : "من بيانات الصفحة؛ نتيجة الرد المستخرجة تظهر بعد تفعيل محرك الخادم";
  return `<details class="panel wqx" ${S.f.wqxc === "0" ? "" : "open"} data-wqxfold><summary class="panel-b"><b>${ei("inbox")}مركز المراسلات</b><span class="s">${src}</span></summary><div class="panel-b">
    <div class="wqx-tools"><div class="search"><svg aria-hidden="true"><use href="#i-search"/></svg><input type="search" class="f" data-wqxq value="${esc(WQX.q)}" placeholder="${WQX.avail ? "ابحث في الرقم والموضوع والنص والمرفقات" : "ابحث في الرقم والموضوع"}" aria-label="بحث في المراسلات"></div>
      ${S.canWrite ? `<button type="button" class="btn btn-ghost" data-wqxdraft="">${ei("note")}مسودة كتاب</button>` : ""}</div>
    ${wqxReplySeg()}<div class="seg wqx-seg" role="tablist">${WQX_BOXES.filter(([k]) => k !== "review" || WQX.avail).map(([k, t]) => `<button type="button" role="tab" aria-selected="${WQX.box === k}" class="${WQX.box === k ? "on" : ""}" data-wqxbox="${k}">${t} <span class="num">${C[k] ?? "…"}</span></button>`).join("")}</div>
    ${WQX.box === "action" ? wqxFillBox() : ""}
    ${WQX.err ? `<p class="s bad-t">${esc(WQX.err)}</p>` : !D ? `<p class="s">جارٍ التحميل…</p>` : L.length ? `<div class="wqx-list">${L.slice(0, WQX.more).map(wqxRow).join("")}</div>
      ${L.length > WQX.more ? `<button type="button" class="btn btn-ghost wqx-more" data-wqxmore>عرض المزيد (${L.length - WQX.more})</button>` : ""}` : `<p class="s">لا مراسلات في هذا الصندوق${WQX.q ? " بهذا البحث" : ""}.</p>`}
  </div></details>`; }

function wqxMonitor(){ if (!S.canWrite) return ""; wqxHealth(); const H = WQX.health; if (!H) return "";
  const sy = S.wqSync || {}, local = H.local || H.err, last = local ? (sy.last || null) : H.last_ok, st = local ? wqxConn(last, Date.now(), 6) : H.state, [stT, stC] = WQX_CONN[st] || WQX_CONN.unknown;
  const q = H.queue || {}, lat = H.latency || {}, sl = H.sync_latency || {}, sp = H.sync_pending || {};
  const tiles = local ? [wqxTile("حالة الاتصال", stT, last ? "آخر مزامنة " + wqxWhen(last) : "لم تُسجل مزامنة", stC), wqxTile("الكتب", wqxN(S.wq?.length || 0), "في إنجاز")]
    : [wqxTile("حالة الاتصال", stT, H.last_via === "user" ? "عبر جهاز موظف" : H.last_via === "key" ? "عبر المهمة الدورية" : "", stC),
       wqxTile("آخر اتصال ناجح", wqxWhen(H.last_ok), ""), wqxTile("آخر كتاب", H.last_doc ? wqxNo(H.last_doc.no) : "—", H.last_doc ? wqxWhen(H.last_doc.at) : ""),
       wqxTile("زمن الوصول", lat.n ? `${wqxN(lat.p50_min)} د` : "—", lat.n ? `الوسيط من ${wqxN(lat.n)} · 90٪ خلال ${wqxN(lat.p90_min)} د` : "يُقاس من آخر إجراء في وثيقة حتى وصوله"),
       wqxTile("تلبية «مزامنة الآن»", sl.n ? `${wqxN(sl.p50_h)} س` : "—", sl.n ? `الوسيط · الأقصى ${wqxN(sl.max_h)} س` : "", sl.p50_h > 6 ? "warn" : ""),
       wqxTile("طلبات مزامنة معلقة", wqxN(sp.n || 0), sp.n ? "أقدمها " + wqxWhen(sp.oldest) : "", sp.n ? "warn" : ""),
       wqxTile("الكتب", wqxN(H.docs || 0), `في الطابور ${wqxN((q.new || 0) + (q.retry || 0))}`), wqxTile("الفاشل", wqxN(q.dead || 0), "", q.dead ? "bad" : ""),
       wqxTile("غير المرتبط", wqxN(H.unlinked || 0), "ردود بلا طلب مؤكد"), wqxTile("للمراجعة", wqxN(Object.values(H.review || {}).reduce((a, b) => a + b, 0)), "قرار موظف", ""),
       wqxTile("المرفقات", wqxN(H.att?.with || 0), `لم تُقرأ صفحاتها ${wqxN(H.att?.unread || 0)} · نص منتظر ${wqxN(H.att?.text_pending || 0)}`),
       wqxTile("الوضع", H.mode === "primary" ? "أساسي" : "مقارنة", H.mode === "primary" ? "المحرك الجديد يكتب" : `فروقات المقارنة ${wqxN(H.compare?.n || 0)}`),
       wqxTile("عمر رمز المزامنة", H.key_age_days != null ? arCount(H.key_age_days, "يوم", { acc:1 }) : "—", H.key_age_days != null ? "التدوير كل 90 يومًا" : "لم يُسجل التدوير", H.key_age_days > 80 ? "warn" : "")];
  const dead = (H.dead || []).length ? `<div class="wqx-m-l"><b>أسباب الفشل</b>${H.dead.map(d => `<span class="s">${esc(d.reason)} · ${wqxN(d.n)}</span>`).join("")}</div>` : "";
  const al = (H.alerts || []).length ? `<div class="wqx-m-l"><b>آخر التنبيهات</b>${H.alerts.slice(0, 5).map(a => `<span class="s">${wqxWhen(a.at)} · ${esc(a.msg || a.kind)}</span>`).join("")}</div>` : "";
  const adm = S.admin && !local ? `<div class="wqx-m-a">${(q.dead || 0) ? `<button type="button" class="btn btn-ghost" data-wqxadm="requeue">إعادة الفاشل للطابور</button>` : ""}
      ${H.can_mode ? `<button type="button" class="btn btn-ghost" data-wqxadm="${H.mode === "primary" ? "shadow" : "primary"}">${H.mode === "primary" ? "العودة إلى وضع المقارنة" : "اعتماد المحرك الجديد"}</button>` : ""}</div>` : "";
  return `<details class="panel wqx-mon" ${st !== "ok" ? "open" : ""}><summary class="panel-b"><b>${ei("chart")}مراقبة تكامل وثيقة</b><span class="chip ${stC}">${stT}</span></summary><div class="panel-b">
    ${!local && H.sig && !H.sig.required ? `<p class="s bad-t wqx-sig">${ei("shield")}${esc(H.sig.warn || "توقيع HMAC غير إلزامي بعد")}</p>` : ""}<div class="wqx-kpis">${tiles.join("")}</div>${dead}${al}
    <p class="s wqx-bridge">${local ? "محرك الخادم غير مفعّل بعد؛ الأرقام من بيانات الصفحة." : ""} الجزء الوحيد الباقي على جهاز الموظف: ${esc(H.bridge_only || "قراءة الوارد وصفحات الكتب ومرفقاتها من وثيقة بجلسة الموظف وإرسالها كما هي إلى الخادم")}. كل ما بعده (المعالجة، الربط، الاستخراج، الإشعارات، المراقبة) على الخادم.</p>${adm}
  </div></details>`; }

/* ---------- صفحة المعاملة ---------- */
async function wqxOpen(id){ id = String(id || ""); if (!id) return;
  openDrawer("صفحة المعاملة", `<p class="s">جارٍ التحميل…</p>`);
  let T = null, err = "";
  if (await wqxProbe()) { const { data, error } = await sb.rpc("wqx_timeline", { p_doc:id }); if (error) err = error.code === "P0002" ? "الكتاب غير متاح لقسمك" : "تعذّر تحميل المعاملة الآن"; else T = data; }
  else { const ch = wqxLocalChain(S.wq || [], id); if (ch) T = { root:ch[0].id, focus:id, local:true, items:ch.map((w, i) => ({ id:w.id, no:w.no, date:w.doc_date, dir:w.dir, kind:w.kind, subj:w.subj, status:w.status,
      from:w.sender || w.signer, to:w.to_whom, role:i ? "reply" : "request", att:w.att_meta || [], att_state:w.att_meta == null ? "unread" : "ok" })), next:wqxNextLocal(ch), events:[], review:[], drafts:[], acts:[] }; else err = "الكتاب غير موجود"; }
  WQX.tl[id] = T; if ($("#drawer").hidden) return;
  openDrawer("صفحة المعاملة", err ? `<p class="s bad-t">${esc(err)}</p>` : wqxTimelineHTML(T), `<button type="button" class="btn" data-wq="${esc(id)}">فتح الكتاب</button>
    <a class="btn btn-ghost" href="${WQX_ORIGIN}/Documents/View?id=${encodeURIComponent(id)}" target="_blank" rel="noopener">فتح في وثيقة</a>
    ${S.canWrite && T ? `<button type="button" class="btn btn-ghost" data-wqxdraft="${esc(T.root)}">مسودة كتاب مرتبطة</button>` : ""}`); }
function wqxFieldHTML(f){ if (!f) return ""; const one = e => `<span class="wqx-v">${esc(e.v)}<small class="wqx-src" title="${esc(e.snip || "")}">${WQX_SRC[e.src] || esc(e.src || "")}${e.page ? ` ص${wqxN(e.page)}` : ""}${e.how === "derived" ? " · محسوب من البداية والمدة" : ""}</small></span>`;
  const rows = WQX_FIELDS.filter(([k]) => f[k]).map(([k, t]) => `<div class="wqx-f"><span>${t}</span><div>${(Array.isArray(f[k]) ? f[k] : [f[k]]).slice(0, 6).map(one).join("")}</div></div>`);
  return rows.length ? `<div class="wqx-fields"><b>ما استُخرج من الكتاب</b><span class="s">كل قيمة بمصدرها؛ لا قيمة بلا مصدر ولا تخمين</span>${rows.join("")}</div>` : ""; }
function wqxTimelineHTML(T){ const I = T.items || [], root = I.find(x => x.role === "request") || I[0], replies = I.filter(x => x !== root), focus = I.find(x => String(x.id) === String(T.focus)) || root;
  const decided = replies.find(r => r.confirmed || (r.outcome && !["غير حاسم", "طلب", "داخلي"].includes(r.outcome))) || null, atts = I.reduce((n, x) => n + (x.att || []).length, 0);
  const steps = [["الطلب", root ? wqxNo(root.no) || "موجود" : "—", !!root], ["الرد", replies.length ? arCount(replies.length, "رد", { acc:1 }) : "بانتظار الرد", replies.length > 0],
    ["المرفقات", atts ? wqxN(atts) : "لا مرفقات", atts > 0], ["النتيجة", decided ? (decided.confirmed || decided.outcome) + (decided.confirmed ? " (مؤكدة)" : " (استنتاج)") : T.local ? "حسب نوع الرد" : "لم تُحسم", !!decided], ["الإجراء التالي", T.next || "—", true]];
  const card = x => `<div class="wqx-i ${x === focus ? "on" : ""}"><div class="wqx-i-h"><span class="chip wqx-d ${esc(x.dir || "")}">${x.role === "request" ? "الطلب" : wqxDirLbl(x.dir)}</span>${wqxNo(x.no)}<span class="s">${x.date ? fmt(wqxIso(x.date)) : ""}</span>${wqxChip(x.confirmed || x.outcome, x.confidence, !!x.confirmed)}</div>
    <b>${esc(x.subj || "—")}</b><span class="s">${x.from ? "من: " + esc(x.from) : ""}${x.to ? ` · إلى: ${esc(x.to)}` : ""}${x.status ? ` · ${esc(x.status)}` : ""}</span>
    ${x.link ? `<span class="s">الربط: ${({ thread:"تسلسل وثيقة", ref:"رقم الكتاب والجهتان", sim:"تشابه (اقتراح)", human:"قرار موظف" })[x.link.method] || esc(x.link.method)} · ${x.link.state === "suggested" ? "مقترح" : "مؤكد"}</span>` : ""}
    ${(x.att || []).length ? `<div class="wqx-att">${x.att.map(a => `<span class="chip">${ei("clip")}${esc(a.name || "مرفق")}</span>`).join("")}${x.att_state === "pending" ? `<span class="s">النص قيد القراءة</span>` : ""}</div>` : x.att_state === "unread" ? `<span class="s">المرفقات لم تُقرأ بعد من وثيقة</span>` : ""}
    ${x.versions?.length > 1 ? `<span class="s">${arCount(x.versions.length, "إصدار", { acc:1 })}، آخرها ${wqxWhen(x.versions[x.versions.length - 1].at)}</span>` : ""}
    ${x === focus ? wqxFieldHTML(x.fields) : ""}
    ${S.canWrite && x === focus && x.dir === "in" && !T.local ? `<div class="wqx-conf"><span class="s">${x.confirmed ? "النتيجة مؤكدة: " + esc(x.confirmed) + ". يمكنك تعديلها" : "النتيجة استنتاج آلي ليس قرارًا رسميًا. أكّدها بعد قراءة الكتاب:"}</span>
      <select data-wqxoc="${esc(x.id)}" aria-label="نتيجة الرد">${WQX_OUTCOMES.map(o => `<option ${(x.confirmed || x.outcome) === o ? "selected" : ""}>${o}</option>`).join("")}</select>
      <button type="button" class="btn" data-wqxconf="${esc(x.id)}">تأكيد النتيجة</button></div>` : ""}</div>`;
  const rev = (T.review || []).length ? `<div class="wqx-rev"><b>يحتاج قرارك</b>${T.review.map(r => `<div class="wqx-fi"><span>${esc(r.reason)}${r.score != null ? ` <small class="num">${Math.round(r.score * 100)}٪</small>` : ""}</span>
      ${S.canWrite ? `<button type="button" class="btn" data-wqxrev="${r.id}" data-ok="1">${WQX_REV_OK[r.kind] || "تأكيد الربط"}</button>${r.kind === "bad_id" ? "" : `<button type="button" class="btn btn-ghost" data-wqxrev="${r.id}" data-ok="0">رفض</button>`}` : ""}</div>`).join("")}</div>` : "";
  const dr = (T.drafts || []).length ? `<div class="wqx-m-l"><b>مسودات إنجاز المرتبطة</b>${T.drafts.map(d => `<span class="s">${esc(d.subj)} · ${d.official_no ? "صدر برقم " + wqxNo(d.official_no) : d.status === "manual" ? "مسودة لم تصدر بعد" : esc(d.status)}</span>`).join("")}</div>` : "";
  const ev = (T.events || []).length ? `<details class="wqx-ev"><summary>سجل المتابعة (${wqxN(T.events.length)})</summary>${T.events.slice(-20).reverse().map(e => `<span class="s">${wqxWhen(e.at)} · ${esc(WQX_EV[e.kind] || e.kind)}${e.payload?.outcome ? " · " + esc(e.payload.outcome) : ""}</span>`).join("")}</details>` : "";
  return `<ol class="wqx-steps">${steps.map(([t, v, ok]) => `<li class="${ok ? "on" : ""}"><span>${t}</span><b>${v}</b></li>`).join("")}</ol>
    ${T.local ? `<p class="s">تسلسل من بيانات الصفحة؛ النتيجة المستخرجة ومصادرها تظهر بعد تفعيل محرك الخادم.</p>` : ""}
    ${rev}<div class="wqx-items">${I.map(card).join("")}</div>${(T.acts || []).length ? `<p class="s">مرتبط بـ ${arCount(T.acts.length, "نشاط", { acc:1 })}</p>` : ""}${dr}${ev}`; }
const WQX_EV = { doc_new:"وصل الكتاب", approval:"موافقة", refusal:"عدم موافقة", conditional:"موافقة مشروطة", needs_completion:"طلب استكمال", needs_change:"طلب تعديل", cancelled:"إلغاء",
  extension:"تمديد", referral:"إحالة", att_new:"مرفق جديد", status_change:"تغيّرت الحالة في وثيقة", expiring:"تقترب من الانتهاء", official_no:"صدر رقم رسمي", booking_suggested:"اقتراح على حجز قاعة (بانتظار قرار)" };
// زر القبول لكل نوع مراجعة. booking_sync: اقتراح على الحجوزات من وثيقة لا يُطبَّق إلا بقرار محرر أو مدير القسم (B12 1.0.1)
const WQX_REV_OK = { official_no:"نعم هو", booking_sync:"اعتماد التغيير على الحجز", bad_id:"اطّلعت", outcome:"تأكيد" };

/* ---------- المسار العكسي: مسودة كتاب (الإرسال والتوقيع داخل وثيقة فقط) ---------- */
function wqxDraftForm(origin){ const o = origin ? (S.wq || []).find(w => String(w.id) === String(origin)) : null;
  openDrawer("مسودة كتاب لوثيقة", `<p class="s">تُحفظ في إنجاز وتُنسخ إلى وثيقة. الإرسال والتوقيع والاعتماد للموظف المخوّل داخل وثيقة فقط، والرقم الرسمي يصل بعد صدوره.</p>
    <div class="fld"><label for="wqxd-to">الجهة المخاطبة</label><input class="f" id="wqxd-to" data-wqxd="to_whom" value="${esc(o?.dir === "out" ? o.to_whom || "" : o?.sender || "")}" required></div>
    <div class="fld"><label for="wqxd-subj">الموضوع</label><input class="f" id="wqxd-subj" data-wqxd="subj" value="${esc(o ? "إلحاقًا بكتابنا: " + (o.subj || "") : "")}" required></div>
    <div class="fld"><label for="wqxd-body">النص</label><textarea class="f" id="wqxd-body" data-wqxd="body" rows="8"></textarea></div>
    ${o ? `<p class="s">مرتبطة بالمعاملة ${wqxNo(o.no)}</p>` : ""}`,
    `${WQX.avail ? `<button type="button" class="btn" data-wqxdsave="${esc(origin || "")}">حفظ المسودة</button>` : ""}<button type="button" class="btn btn-ghost" data-wqxdcopy>نسخ للصق في وثيقة</button>
     <a class="btn btn-ghost" href="${WQX_ORIGIN}/Documents/Compose" target="_blank" rel="noopener">فتح إنشاء كتاب في وثيقة</a>`);
  const a = document.querySelector(`.drawer-f a[href$="/Documents/Compose"]`); if (!a || !S.canWrite) return;
  a.outerHTML = `<button type="button" class="btn btn-ok" data-wqxdq="${esc(origin || "")}">${ei("send")}إنشاء الكتاب في وثيقة تلقائيًا</button>`; }
const wqxDraftVals = () => Object.fromEntries([...document.querySelectorAll("[data-wqxd]")].map(e => [e.dataset.wqxd, e.value.trim()]));

/* ---------- Realtime ---------- */
function wqxLive(){ if (WQX.ch || !sb.channel) return;
  WQX.ch = sb.channel("wqx").on("postgres_changes", { event:"INSERT", schema:"public", table:"wqx_events" }, p => { const e = p.new || {};
    if (!e.event_key || WQX.seen.has(e.event_key)) return; WQX.seen.add(e.event_key); WQX.at = 0; WQX.hAt = 0;
    if (WQX_EV[e.kind] && !["doc_new", "status_change"].includes(e.kind)) toast(`وثيقة: ${WQX_EV[e.kind]}${e.payload?.no ? " · " + e.payload.no : ""}`);
    wqxSoon(); }).subscribe(); }
/* مزامنة دفعة كتب تصل حدثًا لكل كتاب: قراءة واحدة كل خمس ثوانٍ على الأكثر، ولا تبدأ وأخرى جارية (27/12 11:40 ص: 12 قراءة معًا، فشل منها 7) */
function wqxSoon(){ if (WQX.soon) return; WQX.soon = setTimeout(() => { WQX.soon = 0; if (S.view !== "watheqa" || !$("#drawer").hidden) return; if (WQX.busy) return wqxSoon(); wqxLoad().then(() => render()); }, Math.max(1500, 5000 - (Date.now() - (WQX.lv || 0)))); WQX.lv = Date.now(); }

/* ---------- الربط بالصفحة ---------- */
hookOn("vWatheqa", h => { const top = wqxMonitor() + wqxPanel(), i = h.indexOf('<div class="wqk panel">');
  return i < 0 ? top + h : h.slice(0, i) + top + h.slice(i); }, "add300:vWatheqa");
linkOn("wqc", id => { if (S.view !== "watheqa") go("watheqa"); return wqxOpen(id); });
hookOn("boot9", () => { setTimeout(() => wqxProbe().catch(e => logErr("wqx_probe", e)), 2500); }, "add300:_boot9300");

let wqxQT = 0;
document.addEventListener("input", ev => { const t = ev.target.closest?.("[data-wqxq]"); if (!t) return; clearTimeout(wqxQT);
  wqxQT = setTimeout(() => { WQX.q = t.value; WQX.more = 30; wqxLoad().then(() => { render(); const n = $("[data-wqxq]"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }); }, 350); });
document.addEventListener("toggle", ev => { if (ev.target.matches?.("[data-wqxfold]")) S.f.wqxc = ev.target.open ? "1" : "0"; }, true);
document.addEventListener("click", async ev => { const shut = drawerNow();
  const b = ev.target.closest("[data-wqxbox],[data-wqxopen],[data-wqxmore],[data-wqxconf],[data-wqxrev],[data-wqxdraft],[data-wqxdsave],[data-wqxdcopy],[data-wqxadm],[data-wqxfill],[data-wqxfillx]"); if (!b) return;
  if (b.dataset.wqxbox != null) { WQX.box = b.dataset.wqxbox; WQX.more = 30; if (WQX.avail) { WQX.data = WQX.data && { ...WQX.data, rows:null }; render(); await wqxLoad(); } else await wqxLoad(); return render(); }
  if (b.dataset.wqxopen != null) return wqxOpen(b.dataset.wqxopen);
  if (b.dataset.wqxmore != null) { WQX.more += 30; return render(); }
  if (b.dataset.wqxfill != null) { b.disabled = true; const ok = await actFillApply(b.dataset.wqxfill); toast(ok ? "اعتُمد الإكمال وسُجلت الملاحظة" : "لم يُعتمد: الحقول عُبئت أو تعذّر الحفظ"); return render(); }
  if (b.dataset.wqxfillx != null) { ACT_FILL_Q.delete(b.dataset.wqxfillx); return render(); }
  if (b.dataset.wqxconf != null) { const id = b.dataset.wqxconf, oc = $(`[data-wqxoc="${CSS.escape(id)}"]`)?.value; b.disabled = true;
    const { error } = await sb.rpc("wqx_outcome_confirm", { p_doc:id, p_outcome:oc }); toast(error ? "تعذّر التأكيد" : "سُجّل تأكيدك للنتيجة"); WQX.at = 0; return wqxOpen(id); }
  if (b.dataset.wqxrev != null) { b.disabled = true; const { data, error } = await sb.rpc("wqx_review_decide", { p_id:+b.dataset.wqxrev, p_accept:b.dataset.ok === "1", p_note:null, p_outcome:null });
    toast(error ? "تعذّر حفظ القرار" : "حُفظ قرارك"); WQX.at = 0; WQX.hAt = 0;
    /* الكتاب لا يحمل اسم الجالية: يُطلب فورًا، وإلا بقي الحجز بلا صاحب (28/12/2026) */
    if (!error && data?.hall === "booked") { await loadBks(); const n = S.bks.filter(x => x.data?.src === "watheqa" && !x.data.comm && Date.now() - new Date(x.created_at) < 6e5).at(-1); if (n) { shut(); go("halls"); bkForm(n.id); return toast("سُجّل الحجز. اختر الجالية ثم احفظ"); } }
    const f = Object.keys(WQX.tl).pop(); return f ? wqxOpen(f) : shut(); }
  if (b.dataset.wqxdraft != null) return wqxDraftForm(b.dataset.wqxdraft);
  if (b.dataset.wqxdcopy != null) { const v = wqxDraftVals(); try { await navigator.clipboard.writeText(`${v.subj}\n\n${v.body}`); toast("نُسخ الموضوع والنص؛ الصقهما في وثيقة"); } catch (e) { logErr("wqx_copy", e); toast("تعذّر النسخ، انسخ النص يدويًا"); } return; }
  if (b.dataset.wqxdsave != null) { const v = wqxDraftVals(); if (!v.to_whom || !v.subj) return toast("الجهة والموضوع مطلوبان");
    b.disabled = true; const { data, error } = await sb.rpc("wqx_draft_save", { p_id:null, p:{ to_whom:v.to_whom, subj:v.subj, html:esc(v.body).replace(/\n/g, "<br>"), origin_doc:b.dataset.wqxdsave || undefined } });
    if (error) { b.disabled = false; return toast("تعذّر حفظ المسودة"); }
    try { await navigator.clipboard.writeText(`${v.subj}\n\n${v.body}`); await sb.rpc("wqx_draft_mark", { p_id:data, p_what:"copied" }); } catch (e) { logErr("wqx_copy", e); }
    toast("حُفظت المسودة ونُسخ نصها؛ أنشئ الكتاب في وثيقة، والرقم الرسمي يصل بعد صدوره"); return; }
  if (b.dataset.wqxadm != null) { const op = b.dataset.wqxadm;
    if (op === "requeue") { const { error } = await sb.rpc("wqx_admin", { p_op:"requeue", p:{ ids:[] } }); toast(error ? "تعذّر" : "أُعيد الفاشل للطابور"); }
    else { if (!(await uiConfirm(op === "primary" ? "اعتماد المحرك الجديد كاتبًا وحيدًا لكتب وثيقة؟ يمكن العودة في أي وقت." : "العودة إلى وضع المقارنة (المسار القديم يكتب)؟"))) return;
      const { error } = await sb.rpc("wqx_admin", { p_op:"mode", p:{ mode:op } }); toast(error ? "تعذّر تغيير الوضع" : "تغيّر الوضع"); WQX.mode = op; }
    return wqxHealth(true); }
});
