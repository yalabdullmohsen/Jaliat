/* ================= إدارة الطلبات (v389، وشكلها الجديد v400 بطلب يوسف 16/12/2026) =================
   v655 (22/12/2026): تفتح على الطلبات نفسها فورًا. أربعة أقسام (v657): لم يُرد عليها، تم الرد ولم يكتمل، بانتظار الموافقة (استلمه القسم ورفعه للإدارة)، مكتملة.
   v807 (29/12/2026): المكان الوحيد للطلبات. كانت مكررة في «بوابة المنسقين» و«المعاملات المؤكدة»، والكتاب المرسل بلا طلب لم يكن يظهر في أي منها. الحالة الدقيقة داخل «تصفية».
   الضغط على الطلب يفتحه، والسهم يعرض تفاصيله مكانه. البحث برقم الطلب أو المنسق أو المسجد يشمل كل الحالات. لا حالة ولا صلاحية جديدة.
   الأصناف هنا تبدأ بـ rk- لأن rx- للوحة «نتيجة الرد» (add316). */
const RX_DONE = ["معتمد", "مكتمل"], RX_NO = ["مرفوض", "ملغى"];
const rq5Group = r => (RX_DONE.includes(r.status) || (PIN.inquiryAnswered(r) && !RX_NO.includes(r.status))) ? "معتمد" : RX_NO.includes(r.status) ? "مرفوض" : r.status || "جديد";
const rq5Open = r => !RX_DONE.includes(r.status) && !RX_NO.includes(r.status) && !PIN.inquiryAnswered(r), rq5Rep = r => rq5Open(r) && PIN.replied(r), rq5Act = r => rq5Open(r) && r.status !== "بانتظار الموافقة" && !rq5Rep(r), rq5Late = r => (rq5Act(r) || rq5Rep(r)) && rqAge(r) > 5;
/* الأقسام، وتحتها الحالة الدقيقة للتصفية */
const RX_T = [["act", "لم يُرد عليها", "hand", "act"], ["rep", "تم الرد", "chat", "wait"], ["بانتظار الموافقة", "بانتظار الموافقة", "hourglass", "wait"], ["done", "مكتملة", "checksq", "ok"]];
const RX_ST = [["جديد", "جديدة", "act"], ["قيد المراجعة", "قيد المعالجة", "act"], ["معتمد", "معتمدة", "done"], ["مرفوض", "مرفوضة", "done"], ["open", "كل المفتوحة", ""], ["all", "كل الطلبات", ""]];
const rq5In = (g, r) => g === "all" || (g === "open" ? rq5Open(r) : g === "act" ? rq5Act(r) : g === "rep" ? rq5Rep(r) : g === "done" ? !rq5Open(r) : rq5Group(r) === g);
/* ما اتُّخذ في الطلب بكلمة واحدة */
const rq5St = r => rq5Group(r) === "مرفوض" ? [r.status === "ملغى" ? "ملغى" : "اعتُذر عنه", "bad"] : !rq5Open(r) ? ["مكتمل", "ok"] : rq5Rep(r) ? ["تم الرد، لم يكتمل", "info"] : !rq5Act(r) ? ["بانتظار الموافقة", "info"] : r.data?.ack || r.status !== "جديد" ? ["قيد المعالجة", "warn"] : ["لم يُرد عليه", "warn"];
const RX_KI = { "جديد":"plus", "تجديد":"refresh", "استبدال خطيب":"users", "حجز قاعة":"hall", "تعديل":"note", "إيقاف":"ban", "نشاط غير مسجل":"clipb", "تحديث بيانات":"doc", "استفسار":"chat" };
const RX_KIND = { "جديد":"نشاط جديد", "تجديد":"تجديد موافقة", "استبدال خطيب":"استبدال خطيب", "حجز قاعة":"حجز قاعة", "تعديل":"تعديل نشاط", "إيقاف":"إيقاف نشاط", "نشاط غير مسجل":"نشاط غير مسجل", "تحديث بيانات":"تحديث بيانات", "استفسار":"استفسار" };
const rq5Kind = r => RX_KIND[rqKind(r)] || rqKind(r);

/* ---------- البيانات المنظمة لكل نشاط: كل حقل كتبه المنسق، بلا ملخص نصي ---------- */
const rq5Mos = a => { const m = mosBy[a.mosque]; return { name:m ? `مسجد ${lt339Mos(m.name)}` : a.mosRaw || a.mosque || "", area:m?.area || a.area || "", gov:a.gov || m?.gov || "" }; };
const rq5Days = a => actWhen(a);
const rq5Date = d => /^\d{4}-\d\d-\d\d/.test(String(d || "")) ? fmt(String(d).slice(0, 10)) : String(d || "");
const RX_KNOWN = new Set(["type", "title", "summary", "mosque", "mosRaw", "area", "gov", "days", "daily", "time", "lect", "lectOk", "people", "docNo", "start", "end", "fridays", "khatib", "sub", "subPhone", "subCid", "reason", "from", "to", "comm", "notes", "doc", "status", "id", "n", "rep", "alt", "spare"]);
function rq5Fields(a){ const m = rq5Mos(a), sub = a.type === "استبدال خطيب", F = [["النوع", sub ? "" : a.type], ["العنوان", a.title], ["النبذة", a.summary], ["المسجد أو الموقع", m.name], ["المنطقة", m.area], ["المحافظة", m.gov], ["الأيام", rq5Days(a)], ["الوقت", a.time], ["المحاضر", a.lect], ["المحاضر البديل", (a.alt || []).join("، ")], ["المحاضرون الاحتياط", (a.spare || []).join("، ")], ["اعتماد المحاضر", a.lectOk], ["الحضور المتوقع", a.people],
    ["الخطيب الأساسي", sub ? a.khatib || khByMosque(a.mosque)?.[1]?.pri : a.khatib], ["الخطيب البديل", a.sub], ["هاتف البديل", a.subPhone], ["الرقم المدني للبديل", a.subCid ? "ينتهي بـ " + String(a.subCid).slice(-4) : ""], ["السبب", a.reason], [`الجمع (${(a.fridays || []).length})`, (a.fridays || []).map(fmt).join("، ")],
    ["رقم الموافقة المذكور", a.docNo || a.doc], ["البداية", rq5Date(a.start)], ["النهاية", rq5Date(a.end)], ["ملاحظات", a.notes]];
  for (const [k, v] of Object.entries(a)) if (!RX_KNOWN.has(k) && v != null && v !== "" && typeof v !== "object") F.push([k, String(v)]);   /* حقل جديد في النموذج يظهر ولا يضيع */
  return F.filter(x => x[1]); }
/* ما ينقص الطلب قبل معالجته */
function rq5Miss(r){ const k = rqKind(r), A = r.data?.acts || [], out = []; if (!["جديد", "نشاط غير مسجل"].includes(k)) return out;
  if (!A.length) return ["لا نشاط في الطلب"]; const many = A.length > 1;
  A.forEach((a, i) => { const m = rq5Mos(a), L = [!m.name && "المسجد", m.name && !mosBy[a.mosque] && !m.area && "المنطقة", !rq5Days(a) && "اليوم", !a.time && "الوقت", !a.lect && "المحاضر", rfGovBad(a) && `المحافظة الصحيحة (${a.area} في ${rfGovBad(a)})`].filter(Boolean); if (L.length) out.push((many ? `النشاط ${i + 1}: ` : "") + L.join("، ")); });
  return out; }
/* سطرا التعريف بالطلب في القائمة */
function rq5What(r){ const d = r.data || {}, k = rqKind(r), A = ntActs(r, d.acts), a = A[0] || {}, h = d.hall || {};
  if (k === "حجز قاعة") return { t:h.title || d.subj || "حجز قاعة", s:[[h.name, h.type].filter(Boolean).join(" · "), [h.day ? `${DAYS[dOf(h.day).getDay()]} ${fmt(h.day)}` : "", h.from ? `${t12(h.from)} إلى ${t12(h.to)}` : ""].filter(Boolean).join("، ")] };
  if (k === "استبدال خطيب") return { t:a.mosque || a.mosRaw || "مسجد غير محدد", s:[`البديل: ${a.sub || "غير محدد"}`, `${arCount((a.fridays || []).length, "جمعة")}${a.fridays?.length ? `، أولها ${fmt(a.fridays[0])}` : ""}`] };
  if (k === "تجديد" && !A.length) { const L = S.E.filter(e => e.doc === d.renew_of), x = docBy[d.renew_of]; return { t:`الموافقة ${d.renew_of || "غير محددة"}`, s:[L.length ? arCount(L.length, "نشاط") : "", x?.end ? `${x.end < TODAY ? "انتهت" : "تنتهي"} ${fmt(x.end)}` : ""] }; }
  if (!A.length) { const e = S.byId?.get(d.act_ref); return { t:e ? [e.type, e.title && e.title !== e.type ? e.title : "", e.mosName].filter(Boolean).join(" · ") : d.subj || rq5Kind(r), s:[ae354Row(r, e) || String(d.notes || "").split("\n")[0].slice(0, 110), (d.team || []).length ? `${arCount(d.team.length, "اسم")} في الفريق` : ""] }; }
  const m = rq5Mos(a); return { t:[a.type, a.title && a.title !== a.type ? a.title : ""].filter(Boolean).join(" · ") || d.subj || "نشاط", s:[[m.name, m.area || m.gov].filter(Boolean).join("، "), [rq5Days(a), a.time].filter(Boolean).join("، "), a.lect ? `المحاضر: ${a.lect}` : "", k === "تجديد" && d.renew_of ? `الموافقة ${d.renew_of}` : ""], more:A.length - 1 }; }
/* كتاب الطلب في وثيقة: يربطه الخادم من يوم إرساله (data.letters، v757). ما ليس له كتاب يظهر صريحًا فلا يُنسى */
const rq5Cut = r => (r.data?.letters || []).some(x => (x.cut || []).length);
/* أنشطة الطلب التي لم يظهر لها كتاب */
const rq5NoLet = r => (r.data?.acts || []).length - new Set((r.data?.letters || []).flatMap(x => x.acts || [])).size;
function rq5Let(r){ if (r.status !== "بانتظار الموافقة" || !["جديد", "تجديد", "نشاط غير مسجل"].includes(rqKind(r))) return null; const L = r.data?.letters || [], n = r.rn || r.wl ? 0 : rq5NoLet(r), A = rq5Appr(r);
  if (!L.length) return ["لم يظهر كتابه في وثيقة", "warn"]; if (rq5Cut(r)) return ["استثنته الجهة", "bad"]; if (n > 0) return [`${arCount(n, "نشاط")} بلا كتاب`, "warn"];
  if (A) return RQ5_AP[A.s];
  return [`ننتظر الرد ${arAgoDays(Math.round((dOf(TODAY) - dOf(L[0].date)) / 864e5))}`, "info"]; }
/* حال رد كتاب الطلب، والأقرب إلى الإنجاز أولًا إن تعددت كتبه: جاهز للإصدار، يحتاج مراجعة، معلّق على جهة أخرى، استثنته الجهة، صدر.
   وقبل وصول قرارات الخادم (PAU.L) لا يُقال «وصلت الموافقة» ولا يظهر زر، كما في pBulk */
const RQ5_AP = { ready:["وصلت الموافقة", "ok"], rev:["وصلت الموافقة وتحتاج مراجعة", "warn"], held:["الموافقة معلّقة على جهة أخرى", "info"], cut:["استثنته الجهة", "bad"], load:["وصل رد الجهة", "info"], done:["لا يبقى فيه تصريح", "ok"] };
function rq5Appr(r){ const L = r.data?.letters || [], A = L.map(x => { const w = wqById(x.id), k = w && ok443(w); if (!k) return null;
    return { w, k, s:!PAU.L ? "load" : wqAllCut(w) ? "cut" : pauHeldW(w) ? "held" : pRevOf(w).length ? "rev" : (S.permits.some(p => !p.revoked && p.data?.book?.no === w.no) || PAU.L.some(x => x.letter_id === w.id)) && !pWqItems(k).length ? "done" : "ready" }; }).filter(Boolean);
  return ["ready", "rev", "held", "cut", "load"].map(s => A.find(x => x.s === s)).find(Boolean) || (A.length === L.length ? A[0] : null) || null; }
const rq5Issue = r => { const A = r.status === "بانتظار الموافقة" && !rq5Cut(r) && canPermit() ? rq5Appr(r) : null; return A?.s === "rev" ? pRevBtn : A?.s === "ready" ? `<button type="button" class="btn btn-primary" data-sent443="${esc(A.w.no)}">إصدار التصريح</button>` : ""; };
/* الإجراء التالي كما في مسار النوع (RQ_FLOW) */
function rq5Next(r){ if (!rq5Open(r)) return ""; if (r.x) return r.x.sum?.two ? "حسم الجوابين: يُجدَّد أو لا يُجدَّد" : "نسخ كتاب التجديد وإرساله في وثيقة، ثم «تم استلام الطلب»"; if (r.status === "بانتظار الموافقة") return rq5Appr(r)?.s === "held" ? "انتظار موافقة الجهة الأخرى، ثم يصدر التصريح" : rq5Issue(r) ? "مراجعة الموافقة وإصدار التصريح" : rq5Cut(r) ? "الاتفاق مع المنسق على موعد آخر، ثم تعديله في الطلب وإرسال كتاب جديد" : (r.data?.letters || []).length ? rq5Let(r) && rq5NoLet(r) > 0 ? `تأكد من إرسال كتاب ${rq5NoLet(r) === 1 ? "النشاط الباقي" : "الأنشطة الباقية"} في وثيقة، والمُرسل بانتظار رد الجهة` : "انتظار رد الجهة، وبعده يصدر التصريح" : rq5Let(r) ? "تأكد من إرسال كتابه في وثيقة" : rqKind(r) === "حجز قاعة" ? "انتظار رد الجهة، ثم تأكيد الحجز أو الاعتذار" : "انتظار رد الجهة ثم تسجيل الموافقة"; const i = rqStep(r), F = RQ_FLOW[rqKind(r)] || RQ_FLOW["جديد"]; return i >= 0 && F[i] ? F[i] : ""; }
const rq5Owner = r => { const o = rq340Owner(r); return o ? pname(o.id) : ""; };

/* ---------- تجديد الموافقات مع الطلبات (طلب يوسف 27/12/2026) ----------
   ضغطة المنسق «تجديد» في البوابة رد على الموافقة لا سجل طلب، ولها رقم من سلسلة الطلبات نفسها. كانت تظهر في «بوابة إنجاز» وحدها، وتظهر هنا الآن
   بحالتها: لم يُرد عليها، ثم بعد «تم استلام الطلب» بانتظار الموافقة، ثم مكتملة عند صدور تصريح كتابها. المصدر وأزراره هي نفسها (pinView وsent346)، فلا نسخة ثانية. */
const rq5Of = w => w ? [{ id:w.id, no:w.no, date:wqDate(w) }] : [];
function rq5Renew(doc, status, m, x){ const a = S.renewAns?.get(doc) || {}, w = String(a.note || "").split("\n")[0].trim(), by = /^(?:سجّله الموظف|الأنشطة|•)/.test(w) ? "" : w, comm = x?.comm || a.comm || m?.comm || docBy[doc]?.comm || "";
  return { rn:doc, x, mark:m, id:"renew:" + doc, no:x?.no || a.no, status, files:[], created_at:a.at || x?.at || m?.at || "", updated_at:m?.at || a.at || x?.at || "",
    data:{ src:"portal", kind:"تجديد", comm, renew_of:doc, by:{ name:by.replace(/\s*\(نائب المنسق\)$/, "") || coFor(comm)[0]?.name || "", role:/\(نائب المنسق\)$/.test(by) ? "نائب" : "" }, ...(m ? { ack:{ at:m.at, by:m.by }, letters:rq5Of(sent443Letter("doc:" + doc, null)) } : {}),
      acts:S.E.filter(e => e.doc === doc && !["ملغى", "مكتمل"].includes(e.status)).map(e => ({ type:e.type, title:e.title, mosque:e.mosque, mosRaw:e.mosRaw, days:e.days, daily:e.daily, time:e.time, lect:e.lect })) } }; }
function rq5Renews(){ if (!S.me || !S.renewAns) return []; const own = new Set((S.reqs || []).filter(r => !RX_NO.includes(r.status)).map(r => r.data?.renew_of).filter(Boolean)), out = new Map();
  for (const x of pinView().open) if (x.k === "renew") out.set(String(x.id), rq5Renew(String(x.id), "جديد", null, x));
  for (const [k, m] of Object.entries(RRM.marks || {})) { const doc = k.startsWith("doc:") ? k.slice(4) : ""; if (!doc || !m || m.kind === "حذف من القائمة" || out.has(doc) || own.has(doc)) continue; out.set(doc, rq5Renew(doc, sent346Done(k) ? "معتمد" : "بانتظار الموافقة", m)); }
  return [...out.values()]; }
/* كتب أنشطة أرسلها القسم من وثيقة مباشرة بلا طلب في البوابة: تنتظر الموافقة مثل غيرها حتى يصل ردها. متابعة كتاب حُسم أصله لا تُعد */
const RQ5_WQ = /درس|دروس|محاضر|حلق|دور[ةا]/, RQ5_WQX = /حجز|إلغاء|الغاء|إيقاف|ايقاف|اعتماد نموذج/;
function rq5Letters(own){ if (!S.me || !(S.wq || []).length) return []; const rep = wqIndex(), held = new Set(pauHeldL().map(x => String(x.letter_id))), outs = S.wq.filter(w => w.dir === "out"), byNo = new Map(outs.map(w => [w.no, w])), P = new Set(S.permits.filter(p => !p.revoked).map(p => p.data?.book?.no)), decided = w => rep.has(w.id) && !held.has(String(w.id)) || P.has(w.no);
  return wpOpen({ has:id => rep.has(id) && !held.has(String(id)) }, 90).filter(w => RQ5_WQ.test(w.subj || "") && !RQ5_WQX.test(w.subj || "") && !own.has(String(w.id)) && !P.has(w.no) && !wqRegNo(w)).filter(w => { const o = byNo.get((/كتابنا رقم\s*(\d{4}-\d{4})/.exec(w.subj || "") || [])[1]); return !(o && decided(o)) && !wpNewer(w, outs); })
    .map(w => ({ wl:w.id, id:"wl:" + w.id, no:w.no, status:"بانتظار الموافقة", files:[], created_at:wqDate(w), updated_at:wqDate(w), data:{ kind:/تجديد/.test(w.subj) ? "تجديد" : "جديد", comm:wqComm(w), subj:w.subj, letters:rq5Of(w) } })); }
let RQ5L = null; /* تُحسب مرة واحدة في رسم الصفحة (vInbox) */
const rq5All = () => RQ5L || (() => { const L = [...(S.reqs || []), ...part(rq5Renews)], own = new Set(L.flatMap(r => (r.data?.letters || []).map(x => String(x.id)))); return [...L, ...part(() => rq5Letters(own))]; })();
/* أزرار التجديد في الصف: المفتوح بأزرار «طلبات البوابة»، والمؤكد يُرجَع إن أُكّد خطأ */
function rq5RenewBtns(r){ if (r.x) return pinRenewBtns(r.x, pinView()); return r.status === "بانتظار الموافقة" && S.canWrite ? rq5Issue(r) + `<button type="button" class="btn btn-ghost" data-sent346back="${esc("doc:" + r.rn)}">إرجاع</button>` : rq5Issue(r); }

/* ---------- التصفية ---------- */
function rq5List(){ const f = S.f, q = f.rqq || "", g = q.trim() ? "all" : rq5G() /* البحث يشمل كل الحالات */, n = rqQn(q), from = f.rxd ? addDays(TODAY, 1 - +f.rxd) : "";
  const rowText359 = r => [rqNo(r), rq5Kind(r), r.status, r.data?.subj, r.data?.comm, r.data?.coord, r.data?.by?.name, r.data?.org, r.data?.phone, r.data?.doc, r.data?.renew_of, ...(r.data?.letters || []).map(x => x.no), r.data?.notes, r.data?.hall?.name, r.data?.hall?.title, ...(r.data?.acts || []).flatMap(a => [rq5Mos(a).name, rq5Mos(a).area, a.lect, a.sub, a.khatib, a.title, a.type])].filter(Boolean).join(" ");
  const A = rq5All().filter(r => rq5In(g, r) && (!f.rqk || rqKind(r) === f.rqk) && (!from || kwIso(r.created_at) >= from) && (!f.rxo || (f.rxo === "me" ? rq340Owner(r)?.id === S.me?.id || r.data?.ack?.by === S.me?.id : !rq340Owner(r))));
  const L = !q.trim() ? A : n ? A.filter(r => r.wl ? qhas(rowText359(r), q) : String(r.no) === n) : [...qList(A, q, rowText359)];
  const up = r => String(r.updated_at || r.created_at || ""), cr = r => String(r.created_at || ""), s = f.rxs || "";
  return L.sort((a, b) => s === "old" ? cr(a).localeCompare(cr(b)) : s === "upd" ? up(b).localeCompare(up(a)) : s === "new" ? cr(b).localeCompare(cr(a)) : (rq5Act(b) - rq5Act(a)) || (rq5Late(b) - rq5Late(a)) || cr(b).localeCompare(cr(a))); }
const rq5When = iso => { const t = fmtTime(iso).split(" "); return [t[0] || "", t.slice(1).join("\u00A0")].join(" ").trim(); };
/* أزرار الصف: إصدار التصريح متى رجعت الموافقة، و«تم استلام الطلب»، ونسخ كتابه */
const rq5Btns = r => r.rn ? part(rq5RenewBtns, r) : rq5Issue(r) + (rqDqOk(r) ? rqDqBtn(r) : "") + (lt353Ok(r) ? `<button type="button" class="btn btn-ghost" data-lt353="${esc(r.id)}">نسخ الكتاب</button><button type="button" class="btn btn-ghost" data-lt353t="${esc(r.id)}">نسخ العنوان</button>` : "") + rfRowBtn(r);
/* كتاب مرسل بلا طلب: موضوعه ورقمه وتاريخه وحالته، والضغط يفتحه في وثيقة */
function rq5LetRow(r){ const st = rq5Let(r), T = wtRead(wqById(r.wl))?.rows || [], sub = [...new Set(T.map(x => x.lect).filter(Boolean))], nx = rq5Next(r);
  return `<article class="rk-r rk-wl"><span class="rk-i" aria-hidden="true">` + ei("doc") + `</span><div class="rk-m"><span class="rk-n">كتاب <bdi class="num" dir="ltr">${esc(r.no)}</bdi></span><button type="button" class="rk-tt" data-wq="${esc(r.wl)}">${esc(r.data.subj)}</button>${sub.length ? `<span class="rk-sub">${esc(sub.slice(0, 3).join("، ") + (sub.length > 3 ? " وغيرهم" : ""))}</span>` : ""}
    <span class="rk-by">${esc([commBase(r.data.comm || ""), "أُرسل " + fmt(r.created_at)].filter(Boolean).join(" · "))}</span></div><div class="rk-s"><span class="chip ${esc(st[1])}" title="${esc(nx)}">${esc(st[0])}</span><span class="rk-b">` + rq5Issue(r) + `</span></div></article>`; }
/* صف الطلب: أيقونة نوعه، المطلوب في سطرين، رقمه ومقدمه ووقته، وحالته */
function rq5Row(r){ if (r.wl) return rq5LetRow(r); const st = rq5Let(r) || rq5St(r), w = rq5What(r), own = rq5Owner(r), ms = rq5Open(r) ? rq5Miss(r) : [], X = S.rxx === r.id, d = r.data || {}, as = assignedChip(`#req:${r.id}`), k = rqKind(r), sub = [...w.s.filter(Boolean), w.more > 0 ? `ومعه ${arCount(w.more, "نشاط", { tail:"آخر" })}` : ""].filter(Boolean).join(" · ");
  const who = [[d.by?.name || d.coord || "بلا اسم", d.by?.role === "نائب" ? "(النائب)" : ""].filter(Boolean).join(" "), commBase(d.comm || "") || d.org || ""].filter(Boolean).join("، ");
  const at = r.rn ? r.x ? `data-pin="${esc("renew|" + r.rn)}"` : `data-prio-open="${esc("doc:" + r.rn)}"` : `data-rq="${esc(r.id)}"`, two = r.x?.sum?.two;
  return `<article class="rk-r${rq5Late(r) ? " late" : rq5Act(r) ? " act" : ""}${r.rn ? " rk-rn" + (r.x ? " pin-r" : "") : ""}" ${at}><span class="rk-i" aria-hidden="true">` + ei(RX_KI[k] || "note") + `</span>
    <div class="rk-m"><span class="rk-n"><b class="num">${esc(rqNo(r))}</b> · ${esc(rq5Kind(r))}</span><button type="button" class="rk-tt" ${at}>${esc(w.t)}</button>${sub ? `<span class="rk-sub">${esc(sub)}</span>` : ""}${rq5Cut(r) && rq5Let(r) ? `<span class="rk-miss">${esc(r.data.letters.flatMap(x => x.cut || [])[0].why)}</span>` : ""}${ms.length ? `<span class="rk-miss">${esc("ينقصه: " + ms[0] + (ms.length > 1 ? " وغيره" : ""))}</span>` : ""}
      <span class="rk-by rk-by1"><span class="rk-who">${esc(who)}</span><span class="rq-at">${esc("· " + (d.src === "portal" ? "أُرسل " : "سُجّل ") + rq5When(r.created_at))}</span></span></div>
    <div class="rk-s"><span class="chip ${esc(st[1])}">${esc(st[0])}</span>${d.src === "portal" && PIN.hasReply(r) && !rq5Rep(r) ? `<span class="chip ok" title="${esc(PIN.requestState(r))}">تم الرد</span>` : ""}${r.rn && docBy[r.rn]?.end && rq5Open(r) ? `<span class="chip${docBy[r.rn].end <= addDays(TODAY, 14) ? " warn" : ""}">${esc((docBy[r.rn].end < TODAY ? "انتهت الموافقة " : "تنتهي الموافقة ") + fmt(docBy[r.rn].end))}</span>` : ""}${two ? `<span class="chip bad">جوابان مختلفان</span>${two.map(y => `<span class="s">${esc(y.comm)}: ${y.answer === "نعم" ? "يريد التجديد" : "لا يريد التجديد"}</span>`).join("")}` : ""}${!r.rn && rqaDup(r) ? `<span class="chip warn">${esc("مكرر مع " + rqNo(rqaDup(r)))}</span>` : ""}${rq5Late(r) ? `<span class="chip bad">${esc("متأخر، " + arAgoDays(rqAge(r)))}</span>` : ""}${own ? `<span class="s">${esc("المسؤول: " + own)}</span>` : ""}` + (as || "") + `<span class="rk-b">` + rq5Btns(r) + `<button type="button" class="btn btn-ghost rk-x${X ? " on" : ""}" data-rxx="${esc(r.id)}" aria-expanded="${X ? "true" : "false"}" aria-label="${X ? "إخفاء التفاصيل" : "عرض التفاصيل"}" title="${X ? "إخفاء التفاصيل" : "عرض التفاصيل"}">` + ei("chev") + `</button></span></div>
    ${X ? `<div class="rk-more">` + rq5Facts(r) + rq5Acts(r) + (d.notes ? `<p class="rk-note"><b>ملاحظات المنسق</b><span>${esc(d.notes)}</span></p>` : "") + `</div>` : ""}</article>`; }
/* متابعة الطلب: الإجراء التالي وآخر تحديث والمرفقات */
function rq5Facts(r){ const F = [["الإجراء التالي", rq5Next(r)], ["ما تم", rqDoneTx(r)], ["المسؤول", rq5Owner(r) || (rq5Open(r) ? "بلا مسؤول" : "")], ["آخر تحديث", r.updated_at && r.updated_at !== r.created_at ? rq5When(r.updated_at) : ""], ["المرفقات", (r.files || []).length ? arCount(r.files.length, "مرفق") : ""]].filter(x => x[1]);
  let h = F.length ? `<section class="rk-a"><h4>المتابعة</h4>` + rq5Dl(F) + `</section>` : ""; const  dc = rq372Dec(r), row = dc ? `<div><dt>${esc("القرار")}</dt><dd><bdi>${esc(dc)}</bdi></dd></div>` : "";
  const base = !row ? h : h ? h.replace(`<dl class="rk-dl">`, `<dl class="rk-dl">` + row) : `<section class="rk-a"><h4>${esc("المتابعة")}</h4><dl class="rk-dl">` + row + `</dl></section>`;
  return base + rq372Chg(r);
}
/* كل نشاط مستقل داخل الطلب نفسه */
const rq5Dl = F => `<dl class="rk-dl">${F.map(x => `<div><dt>${esc(x[0])}</dt><dd><bdi>${esc(x[1])}</bdi></dd></div>`).join("")}</dl>`;
function rq5Acts(r){ const d = r.data || {}, A = ntActs(r, d.acts), h = d.hall;
  const hall = h ? [["القاعة", h.name], ["العنوان", h.title], ["النوع", h.type], ["اليوم", h.day ? `${DAYS[dOf(h.day).getDay()]} ${fmt(h.day)}` : ""], ["الوقت", h.from ? `${t12(h.from)} إلى ${t12(h.to)}` : ""], ["الحضور المتوقع", h.people ? String(h.people) : ""], ...Object.entries(h).filter(([k, v]) => !["id", "key", "hall", "name", "title", "type", "day", "from", "to", "people"].includes(k) && v && typeof v !== "object").map(([k, v]) => [k, String(v)])].filter(x => x[1]) : null;
  const L = hall ? [["تفاصيل الحجز", hall]] : A.map((a, i) => [A.length > 1 ? `النشاط ${i + 1} من ${A.length}` : a.type === "استبدال خطيب" ? "تفاصيل الاستبدال" : "تفاصيل النشاط", rq5Fields(a), actMatch(a)]);
  return L.map(x => `<section class="rk-a"><h4>${esc(x[0])}${x[2] ? ` <span class="chip ok">${esc(`مسجل في النظام #${x[2].n}`)}</span>` : ""}</h4>` + rq5Dl(x[1]) + `</section>`).join(""); }
const rq5Cnt = k => rq5All().filter(r => rq5In(k, r)).length;
/* يفتح على ما لم يُرد عليه، فإن لم يوجد فعلى ما ينتظر الموافقة */
const rq5G = () => S.f.rqt || (!rq5Cnt("act") && rq5Cnt("بانتظار الموافقة") ? "بانتظار الموافقة" : "act");
const rq5On = () => !!(S.f.rqk || S.f.rxd || S.f.rxo || S.f.rxs || (S.f.rqq || "").trim());
function rq5Nav(g){ const on = (RX_ST.find(x => x[0] === g) || [])[2] ?? g; return `<nav class="rk-k" aria-label="حالات الطلبات">${RX_T.map(x => `<button type="button" class="rk-t ${esc(x[3])}${on === x[0] ? " on" : ""}" data-rqt="${esc(x[0])}" aria-pressed="${on === x[0] ? "true" : "false"}"><span class="rk-ic">` + ei(x[2]) + `</span><b class="num">${esc(String(rq5Cnt(x[0])))}</b><span class="rk-l">${esc(x[1])}</span></button>`).join("")}</nav>`; }
function rq5Find(on, g){ const f = S.f, kinds = [...new Set(rq5All().map(rqKind))], show = on || S.rxfo || RX_ST.some(x => x[0] === g), opt = (k, l, v) => `<option value="${esc(k)}"${k === (v || "") ? " selected" : ""}>${esc(l)}</option>`;
  const sel = (k, l, L) => `<select class="f" data-rxf="${esc(k)}" aria-label="${esc(l)}">${L.map(x => opt(x[0], x[1], f[k])).join("")}</select>`;
  return `<div class="rk-f"><div class="search"><svg aria-hidden="true"><use href="#i-search"/></svg><input class="f" id="rqq" type="search" autocomplete="off" placeholder="رقم الطلب أو المنسق أو المسجد" aria-label="بحث في الطلبات" value="${esc(f.rqq || "")}"></div><button type="button" class="btn" data-rxfo aria-expanded="${show ? "true" : "false"}">تصفية</button></div>`
    + (show ? `<div class="rk-fs"><select class="f" data-rxst aria-label="الحالة"><option value="">الحالة</option>${RX_ST.map(x => opt(x[0], x[1], g)).join("")}</select>` + sel("rqk", "نوع الطلب", [["", "كل الأنواع"], ...kinds.map(k => [k, RX_KIND[k] || k])]) + sel("rxd", "تاريخ التقديم", [["", "كل التواريخ"], ["1", "اليوم"], ["7", "آخر 7 أيام"], ["30", "آخر 30 يومًا"], ["90", "آخر 3 أشهر"]])
      + sel("rxo", "المسؤول", [["", "كل الموظفين"], ["me", "استلمتها أو أُسندت إليّ"], ["none", "بلا مسؤول"]]) + sel("rxs", "الترتيب", [["", "الأهم أولًا"], ["new", "الأحدث أولًا"], ["old", "الأقدم أولًا"], ["upd", "آخر تحديث"]]) + (on ? `<button type="button" class="btn btn-ghost" data-rxclr>مسح التصفية</button>` : "") + `</div>` : ""); }
function rq5Body(g, on){ const L = rq5List(), lim = S.rxn || 25, t = ([...RX_T, ...RX_ST].find(x => x[0] === g) || [])[1] || "", late = L.filter(rq5Late).length;
  return `<section class="rk-in">` + (on || late || RX_ST.some(x => x[0] === g) ? `<div class="rk-h">` + (!on && !RX_ST.some(x => x[0] === g) ? "" : `<h3>${esc((S.f.rqq || "").trim() ? "نتائج البحث" : t)} <span class="num">${esc(String(L.length))}</span></h3>`) + (late ? `<span class="chip bad">${esc("متأخرة: " + late)}</span>` : "") + `</div>` : "") + `
    <div class="rk-tb">` + L.slice(0, lim).map(rq5Row).join("") + `${L.length ? "" : `<div class="rk-0"><b>${esc(on ? "لا طلبات تطابق البحث أو التصفية" : g === "act" ? "لا طلبات تنتظر ردّك ✓" : "لا طلبات هنا")}</b><span>${esc(on ? "جرّب كلمة أخرى أو امسح التصفية" : "تصل طلبات المنسقين من البوابة إلى هنا فورًا")}</span></div>`}</div>
    <div class="rk-ft"><span class="s">${esc(L.length > lim ? `يظهر ${lim} من ${L.length}` : "")}</span>${L.length > lim ? `<button type="button" class="btn" data-rxn>عرض المزيد</button>` : ""}${S.canWrite && g === "open" && !on && L.some(r => !r.rn && !r.wl) ? `<button type="button" class="btn btn-ghost bad-t" data-rqcancelall>إلغاء كل الطلبات المفتوحة (${esc(String(L.filter(r => !r.rn && !r.wl).length))})</button>` : ""}</div></section>`; }
function vInbox(){ RQ5L = rq5All(); try { return rq5Page(); } finally { RQ5L = null; } }
function rq5Page(){ const on = rq5On(), g = rq5G(), sg = (S.psign || []).filter(x => x.status === "pending").length;
  return `<div class="rkb">` + (S.pinErr ? `<div class="check warn"><b>تعذّر تحميل طلبات التجديد</b><span>قد لا تكون القائمة كاملة. أعد المحاولة بعد قليل.</span></div>` : "") + rq5Nav((S.f.rqq || "").trim() ? "all" : g) + rq5Find(on, g) + rq5Body(g, on) + `${sg && S.canWrite ? `<div class="check warn pa-sg"><b>${esc(`${arCount(sg, "طلب", { tail:"حساب", adj:"جديد" })} في بوابة إنجاز بانتظار موافقتك`)}</b><button type="button" class="btn" data-go="portal" data-pvt-go="sign">مراجعة الطلبات</button></div>` : ""}</div>`; }
document.addEventListener("change", ev => { if (ev.target.dataset?.rxst !== undefined) { S.f.rqt = ev.target.value; S.rxn = 25; return render(); } const k = ev.target.dataset?.rxf; if (!k) return; S.f[k] = ev.target.value; S.rxn = 25; render(); });
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rqt],[data-rxx],[data-rxn],[data-rxclr],[data-rxfo],[data-nav='inbox'],[data-go='inbox']"); if (!t) return; const D = t.dataset, clr = () => { for (const k of ["rqq", "rqk", "rxd", "rxo", "rxs"]) S.f[k] = ""; S.rxn = 25; };
  if (D.rqt) { S.f.rqq = ""; S.rxx = ""; S.rxn = 25; return; }
  if (D.nav || D.go) { S.f.rqt = ""; S.rxx = ""; return clr(); }   /* فتح الصفحة من القائمة يبدأ بما لم يُرد عليه */
  ev.stopPropagation(); ev.preventDefault();
  if (D.rxx) S.rxx = S.rxx === D.rxx ? "" : D.rxx; else if (D.rxn !== undefined) S.rxn = (S.rxn || 25) + 25; else if (D.rxfo !== undefined) S.rxfo = !S.rxfo; else { S.f.rqt = ""; clr(); }
  const y = scrollY; render(); scrollTo(0, y); }, true);
