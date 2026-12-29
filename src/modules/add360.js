/* ================= نافذة طلب المنسق: قالب واحد بترتيبه النهائي (v741) =================
   الترتيب: التنبيهات، ثم ملخص الطلب، ثم القرار أو الإجراء، ثم مقدم الطلب، ما يطلبه، المرفقات، التصريح، الرد،
   مسار المعاملة وسجلها، ثم «تعديل البيانات» مطويًا. كل قسم دالة باسمها في ملف موضوعها، وخطأ أحدها لا يُسقط النافذة (part).
   ما يحتاج الخادم يُسأل عنه معًا لا بالتتابع، ولا ينتظره إلا طلب فيه بطاقة قرار. */
const rd5Sec = (id, t, n, body) => `<section class="rd5-s" data-rd5="${id}"><h3>${esc(t)}${n ? ` <span class="chip">${esc(String(n))}</span>` : ""}</h3>${body}</section>`;
const rd5Fold = (id, t, body) => `<details class="rd5-s rq445-fold" data-rd5="${id}"><summary>${esc(t)}</summary>${body}</details>`;
const rd5CanAck = r => S.canWrite && !r.data?.ack && (rq5Act(r) || rq5Rep(r)) && rqKind(r) !== "حجز قاعة";
function rd5Head(r, q, noNext){ const d = r.data || {}, w = rq5What(r), ms = rq5Open(r) ? rq5Miss(r) : [], nx = noNext ? "" : rq5Next(r), own = rq5Owner(r);
  return `<header class="rd5-h"><div class="rd5-t"><span class="rd5-k">${esc(rq5Kind(r))}</span><span class="num">${esc(rqNo(r))}</span><span class="chip ${esc(RQ_C[r.status] || "")}">${esc(r.status)}</span>${rq5Late(r) ? `<span class="chip bad">${esc("متأخر، " + arAgoDays(rqAge(r)))}</span>` : ""}</div>
    ${q ? `<span class="s">${esc([d.by?.name || d.coord, commBase(d.comm || ""), rqAt(r)].filter(Boolean).join(" · "))}</span>${q.t ? `<b class="rd5-w">${esc(q.t)}</b>` : ""}<p class="rd5-q" dir="auto">${esc(q.x)}</p>${q.more}</header>` : `<b class="rd5-w">${esc(w.t)}${w.more > 0 ? ` <span class="chip">${esc(arCount(w.more + 1, "نشاط"))}</span>` : ""}</b>${w.s.filter(Boolean).length ? `<span>${esc(w.s.filter(Boolean).join(" · "))}</span>` : ""}
    <span class="s">${esc([d.by?.name || d.coord, commBase(d.comm || ""), rqAt(r), own ? "المسؤول: " + own : ""].filter(Boolean).join(" · "))}</span>
    ${nx ? `<p class="rd5-n"><b>الإجراء المطلوب</b><span>${esc(nx)}</span>${rd5CanAck(r) ? `<button type="button" class="btn btn-primary" data-rf340="ack">إبلاغ المنسق داخل إنجاز</button>` : ""}</p>` : ""}
    ${ms.length ? `<p class="rd5-m"><b>بيانات ناقصة</b><span class="rd5-ml">${esc(ms.join("\n"))}</span></p>` : ""}</header>`}`; }
function rd5Who(r){ const d = r.data || {}, ph = d.phone && d.phone !== "-" ? d.phone : coFor(d.comm).find(c => c.name === (d.by?.name || d.coord))?.phone || "";
  return [["الاسم", d.by?.name || d.coord], ["الصفة", d.by?.role === "نائب" ? "نائب المنسق" : d.by?.role || (d.src === "portal" ? "المنسق" : "")], ["الجالية", d.comm], ["الجهة المنظمة", d.org], ["الهاتف", ph], ["وقت الطلب", rqAt(r)], ["الموضوع", d.subj]].filter(x => x[1]); }
const rd5WhoList = fields => `<dl class="rd5-who-list">${fields.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd><bdi${label === "الهاتف" ? ' dir="ltr" class="rd5-who-tel"' : ' dir="auto"'}>${esc(value)}</bdi></dd></div>`).join("")}</dl>`;
/* التجديد: الموافقة السابقة مقابل المطلوب */
function rd5Cmp(r){ const d = r.data || {}; if (rqKind(r) !== "تجديد" || !d.renew_of) return ""; const x = rnDates(d.renew_of), o = x?.d; if (!o) return `<p class="s">${esc(`الموافقة ${d.renew_of} غير مسجلة في «الموافقات»`)}</p>`;
  const old = S.E.filter(e => e.doc === d.renew_of && e.status !== "ملغى"), R = [["الرقم", d.renew_of, "يصدر بعد الموافقة"], ["البداية", o.start ? fmt(o.start) : "—", fmt(x.start)], ["النهاية", o.end ? fmt(o.end) : "—", fmt(x.end)], ["الأنشطة", String(old.length), String((d.acts || []).length || old.length)]];
  return `<div class="rd5-c" role="table">${[["", "الموافقة السابقة", "المطلوب"], ...R].map((y, i) => `<div role="row"${i ? "" : ` class="h"`}>${y.map((c, n) => `<span role="${n ? "cell" : "rowheader"}">${esc(c)}</span>`).join("")}</div>`).join("")}</div>`; }
function rd5Log(r, L){ const d = r.data || {}, E = [[r.created_at, d.src === "portal" ? "أرسل المنسق الطلب" : "سُجّل الطلب", d.by?.name || ""]];
  if (d.ack?.at) E.push([d.ack.at, "تأكيد الاستلام للمنسق", whoName(d.ack.by)]); if (d.owner?.at) E.push([d.owner.at, `إسناد الطلب إلى ${pname(d.owner.id)}`, whoName(d.owner.by)]); if (d.done?.at) E.push([d.done.at, "تم عمل اللازم", whoName(d.done.by)]);
  E.push(...rfLog(r));
  if (d.reply_at && PIN.hasReply(r)) E.push([d.reply_at, "حُفظ الرد في البوابة", ""]);
  (L || []).filter(x => x.status !== "جديد").forEach(x => E.push([x.at, `الحالة: ${x.status}`, ""]));
  return `<ol class="rd5-l">${E.filter(x => x[0]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))).map(x => `<li><b>${esc(x[1])}</b><span>${esc([x[2], fmtTime(x[0])].filter(Boolean).join(" · "))}</span></li>`).join("")}</ol>`; }
/* استفسار المنسق (طلب يوسف 24/12/2026): نص الاستفسار، ثم الرد، وزر واحد يرسل الرد ويغلقه. لا استلام ولا رفض ولا موافقة ولا نموذج تعديل:
   الرد نفسه هو الإجراء. والحذف لما لا يحتاج ردًا (ibCanDiscardNow)، والبيانات والسجل والإسناد مطوية. */
const rq5Inq = r => { const d = r?.data || {}; return d.src === "portal" && rqKind(r) === "استفسار" && !d.doc && !d.edit && !(d.acts || []).length; };
const rd5Files = r => (r.files || []).length ? rd5Sec("files", "المرفقات", r.files.length, `<div class="rq-files" id="rq-files">${r.files.map(() => `<span class="rq-ph"></span>`).join("")}</div>`) : "";
const rd5Act = r => r.data?.act_ref && S.byId?.get(r.data.act_ref) ? `<button type="button" class="btn btn-ghost" data-prio-open="act:${esc(r.data.act_ref)}">فتح النشاط المسجل</button>` : "";
function rd5Inquiry(r){ const d = r.data || {}, live = rq5Open(r) && S.canWrite, tx = String(d.notes || d.subj || "").trim(), sj = String(d.subj || "").trim(), sq = s => s.replace(/\s+/g, " ");
  return `<div class="rd5">${part(rd5Head, r, { t:sq(tx).startsWith(sq(sj)) ? "" : sj, x:tx, more:rd5Act(r) })}${part(rqaBox, r)}${part(relRow, relReq(r))}${rd5Files(r)}
    ${rd5Sec("reply", "الرد على المنسق", 0, live ? `${whyChips("ask", "rq-reply")}<textarea class="f" id="rq-reply" rows="5" aria-label="الرد على المنسق" placeholder="اكتب الرد، ويظهر للمنسق في البوابة">${esc(d.reply || "")}</textarea>` : `<p class="rd5-q" dir="auto">${esc(d.reply || "لا يوجد رد")}</p>`)}
    ${rd5Fold("log", "بيانات المنسق وسجل المعاملة", rd5WhoList(rd5Who(r).filter(x => x[0] !== "الموضوع")) + part(rq340Flow, r, false) + rd5Log(r))}</div>`; }
const rd5InqFoot = r => rq5Open(r) && S.canWrite ? `<button type="button" class="btn btn-primary" data-rd5="send">إرسال الرد وإغلاق الاستفسار</button>${ibCanDiscardNow(r) ? `<button type="button" class="btn btn-ghost bad-t" data-ibdiscard="${esc(r.id)}">حذف بلا رد</button>` : ""}` : `<button type="button" class="btn btn-ghost" data-close>إغلاق</button>`;
/* v831: تعذّرت بطاقة القرار: يُقال ذلك ويُعاد طلبها، ولا يظهر مكانها زر الاعتماد العام */
const RD5_ERR = `<div class="check warn rd5-err" role="alert"><b>تعذّر تحميل بطاقة القرار</b><span>لا يُعتمد هذا الطلب قبل ظهورها.</span><button type="button" class="btn" data-rd5="again">إعادة المحاولة</button></div>`;
/* بطاقة القرار: الحجز والاستبدال والتعديل والإيقاف تنتظر رد الخادم، وكتاب التجديد من بيانات الجهاز */
async function rd5Decision(r, policy){ const kind = rqKind(r);
  if (kind === "حجز قاعة") { await hallRead(r); return hallBlock(r); }
  if (kind === "تجديد" && r.data.renew_of) return rnBlock(r.data.renew_of);
  const sub = isSubst(r); if (!sub && !isEdit354(r)) return "";
  const [{ data, error }, p] = await Promise.all([sb.rpc(sub ? "subst_preview" : "act_edit_preview", { p_req:r.id }), policy]);
  if (error || !data) { logErr(sub ? "add353:preview" : "add354:preview", error || new Error("بلا نتيجة")); return RD5_ERR; }
  return sub ? sb353Card(r, data, rqMayDecide(p, r)) : ae354Html(r, data, rqMayDecide(p, r)); }   /* قرار v713: الموظف المخوّل في قسمه يعتمد هذين النوعين */
function rd5Body(r, dec){ const d = r.data || {}, k = rqKind(r), open = rq5Open(r), A = (d.acts || []).length, own = isSubst(r) && !!dec && dec !== RD5_ERR, card = dec.includes('class="rn2'), ed = isEdit354(r) && !!dec && dec !== RD5_ERR, acts = own ? "" : part(rq5Acts, r);   /* own: بطاقة الاستبدال فيها المسجد والبديل وهاتفه والسبب، فلا تتكرر */
  const what = (own ? "" : (acts ? `<div class="rd5-acts">${acts}</div>` : "") + part(rd5Cmp, r)) + (d.notes && !ed ? `<p class="rk-note"><b>ملاحظات المنسق</b><span dir="auto">${esc(d.notes)}</span></p>` : "") + rd5Act(r) + part(rq340Team, r);
  const reply = fld("rq-reply", "ردّ القسم للمنسق (يظهر له في البوابة)", `${open && S.canWrite && !["حجز قاعة", "استبدال خطيب", "إيقاف"].includes(k) && !d.edit ? whyChips(whyFor(r), "rq-reply") : ""}<textarea class="f" id="rq-reply" rows="4" placeholder="مثال: تم اعتماد الطلب ويصلكم التصريح">${esc(d.reply || "")}</textarea>`)
    + (open && S.canWrite ? `<div class="br-acts"><button type="button" class="btn" data-rd5="send">إرسال الرد</button>${rq5Miss(r).length ? `<button type="button" class="btn btn-ghost" data-rd5="need">كتابة النواقص في الرد</button>` : ""}${["حجز قاعة", "استبدال خطيب", "إيقاف"].includes(k) || d.edit ? "" : `<button type="button" class="btn btn-ghost bad-t" data-rd5="no">رفض الطلب وإرسال السبب</button>`}</div>` : "");
  const go = dec + (card || dec === RD5_ERR ? "" : part(rqDoneBox, r)), who = rd5Who(r).filter(x => !(own || ed) || x[0] !== "الموضوع");
  return `${k === "تحديث بيانات" ? `<div class="rqp"></div>` : ""}${part(rqRestBox, r)}${part(rqCoverBox, r)}<div class="rd5">${part(rd5Head, r, null, own)}${part(rqaBox, r)}${part(relRow, relReq(r))}${rqCopyBar(r)}${go ? `<div class="rd5-go">${go}</div>` : ""}
    ${rd5Sec("who", "مقدم الطلب", 0, rd5WhoList(who))}${what ? rd5Sec("what", k === "استفسار" ? "نص الاستفسار" : ed ? "النشاط" : "ما يطلبه المنسق", A > 1 ? A : 0, what) : ""}${rd5Files(r)}
    ${["حجز قاعة", "استبدال خطيب", "استفسار", "تحديث بيانات"].includes(k) || ((ed || dec === RD5_ERR) && open) ? "" : part(rqPermitBox, r)}${own ? rd5Fold("reply", "رد نصي للمنسق (اختياري)", reply) : rd5Sec("reply", "الرد على المنسق", 0, reply)}
    ${rd5Fold("log", "سجل المعاملة والإسناد", part(rq340Flow, r, !own) + rd5Log(r) + (staffReqHasJourney(r) && k !== "تحديث بيانات" ? part(() => pcBar(procState("activity", { req:r }), "req:" + r.id)) : ""))}
    <details class="rd5-s rd5-e"${r.status === "بانتظار الموافقة" ? " open" : ""}><summary>${own ? "بيانات المعاملة" : open ? "تسجيل الموافقة وبيانات المعاملة" : "بيانات الطلب المسجلة"}</summary>${part(rqAckBox, r)}${reqEdit(r)}${part(reqLinks, r)}${reqTools(r)}</details></div>`; }
/* الاعتماد من التذييل للطلبات التي تضيف أنشطة. وما له بطاقة قرار يُعتمد منها وحدها */
function rd5Foot(r, dec){ const k = rqKind(r), wait = r.status === "بانتظار الموافقة", no = !S.canWrite || k === "استفسار" || !rq5Open(r) || isSubst(r) || isEdit354(r) || (["تحديث بيانات", "حجز قاعة"].includes(k) && !(r.data?.acts || []).length);
  return `<button type="button" class="btn" data-rqpdf="${esc(r.id)}">${icon("i-doc")} طباعة / PDF</button>${S.canWrite ? `<button class="btn btn-primary" data-rqsave${wait ? "" : " hidden"}>حفظ التعديلات</button>` : ""}${no ? "" : `<button class="btn btn-ok${wait ? " nt-pulse" : ""}" data-rqapprove disabled>${icon("i-plus")} اعتماد وإضافة الأنشطة للنظام</button>`}<button class="btn btn-ghost" data-close>إغلاق</button>`; }
async function reqForm(id){
  let r = S.reqs.find(x => x.id === id);
  if (!r) { const { data, error } = await sb.from("requests").select("*").eq("id", id).maybeSingle();   /* وصل للتو أو من رابط إشعار */
    if (error) return writeFail(error); if (!data) return toast("الطلب غير موجود أو ليس ضمن صلاحيات قسمك");
    r = data; S.reqs = [data, ...S.reqs.filter(x => x.id !== id)]; }
  const F = S.form = { kind:"req", id }, d = r.data || {}, inq = rq5Inq(r), now = () => S.form === F && !$("#drawer").hidden; S.rqActs = (d.acts || []).map(a => ({ ...a }));
  openDrawer(`طلب منسق ${rqNo(r)}`, `<p class="rd5-wait">جارٍ تجهيز الطلب…</p>`, `<button class="btn btn-ghost" data-close>إغلاق</button>`); $("#drawer").classList.add("rd5-on");
  const asks = S.canWrite && !inq && d.kind !== "استفسار" && !(d.kind === "حجز قاعة" && d.src === "portal"), policy = asks ? rqApprovalPolicy(r).catch(e => (logErr("rqApprovalPolicy", e), null)) : null;
  const log = sb.from("request_log").select("status,at").eq("req_id", id).order("at", { ascending:true }).then(x => x.data), jr = !inq && staffReqHasJourney(r) ? sb.rpc("req_journey", { p_id:id }).then(x => x.data) : null;
  /* رد لا يصل خلال 15 ثانية: يُفتح الطلب بلا بطاقة القرار بدل انتظار مفتوح */
  let late; const dec = inq ? "" : await Promise.race([rd5Decision(r, policy).catch(e => (logErr("reqForm:decision", e), "")), new Promise(x => { late = setTimeout(() => { if (now()) toast("تأخر رد الخادم، أعد فتح الطلب لظهور بطاقة القرار"); x(""); }, 15000); })]); clearTimeout(late);
  if (!now()) return; const b = $(".drawer-b");
  try { b.innerHTML = inq ? rd5Inquiry(r) : rd5Body(r, dec); $(".drawer-f").innerHTML = inq ? rd5InqFoot(r) : rd5Foot(r, dec); b.scrollTop = 0; rqActsRender(); }
  catch (e) { logErr("reqForm:body", e); if (!b.querySelector(".rd5")) b.innerHTML = `<div class="check bad"><b>تعذّر عرض هذا الطلب</b><span>بياناته غير مكتملة. أبلغ مدير النظام برقم الطلب ${esc(rqNo(r))}</span></div>`; }
  if (!inq) void flowShow("request", id, "req:" + id, b.querySelector(".rd5-h"));
  await Promise.allSettled([asks && rqApprovalUi(r, policy), reqFiles(r), rqPlan(r),
    Promise.all([log, jr]).then(([L, j]) => { const box = b.isConnected && now() && b.querySelector('[data-rd5="log"]'); if (!box) return; const ol = box.querySelector(".rd5-l"); if (ol) ol.outerHTML = rd5Log(r, L); if (j) box.insertAdjacentHTML("beforeend", jrHTML(j)); }).catch(e => logErr("reqForm:log", e))]); }
/* «حفظ التعديلات» يظهر مع فتح «بيانات المعاملة» وحده */
document.addEventListener("toggle", ev => { if (!ev.target.matches?.(".rd5-e")) return; const b = $(".drawer-f [data-rqsave]"); if (b) b.hidden = !ev.target.open; }, true);
/* جواب الاستفسار ينهي الإجراء. ردّ على طلب تشغيلي لا يمنح الموافقة أو ينهي العمل. */
async function rd5Reply(t){ const r = S.reqs.find(x => x.id === S.form?.id), v = $("#rq-reply")?.value.trim() || "", m = t.dataset.rd5; if (!r) return; if (m === "again") return reqForm(r.id);
  if (m === "need") { const L = rq5Miss(r), el = $("#rq-reply"); if (el) { el.value = `نرجو استكمال البيانات التالية في طلبكم ${rqNo(r)}:\n${L.map(x => "• " + x).join("\n")}`; el.focus(); } return toast("راجع النص ثم اضغط «إرسال الرد»"); }
  if (v.length < 3) { $("#rq-reply")?.focus(); return toast(m === "no" ? "اكتب سبب الرفض في الرد أولًا" : "اكتب الرد أولًا"); }
  if (!S.canWrite || !rq5Open(r) || (m === "no" && (["حجز قاعة", "استبدال خطيب", "إيقاف"].includes(rqKind(r)) || r.data?.edit || rq5Inq(r)))) return;
  const controls = [...(t.closest(".br-acts")?.querySelectorAll("button[data-rd5]") || [t])];
  const restore = controls.filter(b => !b.disabled);
  restore.forEach(b => { b.disabled = true; });
  const unlock = () => restore.forEach(b => { b.disabled = false; });
  const now = new Date().toISOString(), completes = r.data?.src === "portal" && rqKind(r) === "استفسار";
  const data = { ...r.data, reply:v, reply_at:now }, u = { data, updated_at:now, ...(m === "no" ? { status:"مرفوض" } : completes ? { status:"مكتمل" } : {}) };
  try {
    let q = sb.from("requests").update(u).eq("id", r.id).eq("status", r.status);
    if (r.updated_at) q = q.eq("updated_at", r.updated_at);
    const { data:saved, error } = await q.select("id,data,status,updated_at").maybeSingle();
    if (error) { unlock(); return writeFail(error); }
    if (!saved) { unlock(); return toast("تغيّر الطلب أو تعذّر حفظ الرد. أعد فتحه أولًا."); }
    const item = S.reqs.find(x => x.id === saved.id); if (item) Object.assign(item,saved);
    if (m === "no" || completes) {
      if (S.form?.id === r.id) closeDrawer(); render();
      return toast(m === "no" ? "رُفض الطلب وحُفظ السبب في البوابة" : "وصل الرد للمنسق في البوابة، وأُغلق الاستفسار");
    }
    render(); toast("حُفظ الرد في البوابة. الإجراء المتبقي لا يزال مفتوحًا."); if (S.form?.id === r.id) reqForm(r.id);
  } catch(e) { unlock(); writeFail(e); }
}
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rd5]"); if (t && t.tagName === "BUTTON" && !t.disabled) void rd5Reply(t); });
