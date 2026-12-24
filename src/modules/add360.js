/* ================= v389: صفحة تفاصيل الطلب (طلبات يوسف 16/12/2026) =================
   ملخص أعلى الصفحة، ثم القرار أو الإجراء، ثم أقسام ثابتة الترتيب: مقدم الطلب، ما يطلبه (كل نشاط مستقل)، الموافقة والتصريح، المرفقات،
   الرد على المنسق، سجل المعاملة، ثم «تعديل البيانات» مطويًا. لا نموذج جديد: العناصر القائمة نفسها (بأزرارها وحفظها) تُنقل إلى مواضعها،
   والحقول التي تكررت في أكثر من صندوق تُعرض مرة واحدة من بيانات الطلب الأصلية. */
const rd5Sec = (id, t, n) => { const s = document.createElement("section"); s.className = "rd5-s"; s.dataset.rd5 = id; s.innerHTML = `<h3>${esc(t)}${n ? ` <span class="chip">${esc(String(n))}</span>` : ""}</h3>`; return s; };
function rd5Head(r, q){ const d = r.data || {}, w = rq5What(r), ms = rq5Open(r) ? rq5Miss(r) : [], nx = rq5Next(r), own = rq5Owner(r);
  return `<header class="rd5-h"><div class="rd5-t"><span class="rd5-k">${esc(rq5Kind(r))}</span><span class="num">${esc(rqNo(r))}</span><span class="chip ${esc(RQ_C[r.status] || "")}">${esc(r.status)}</span>${rq5Late(r) ? `<span class="chip bad">${esc("متأخر، " + arAgoDays(rqAge(r)))}</span>` : ""}</div>
    ${q ? `<span class="s">${esc([d.by?.name || d.coord, commBase(d.comm || ""), rqAt(r)].filter(Boolean).join(" · "))}</span>${q.t ? `<b class="rd5-w">${esc(q.t)}</b>` : ""}<p class="rd5-q" dir="auto">${esc(q.x)}</p></header>` : `<b class="rd5-w">${esc(w.t)}${w.more > 0 ? ` <span class="chip">${esc(arCount(w.more + 1, "نشاط"))}</span>` : ""}</b>${w.s.filter(Boolean).length ? `<span>${esc(w.s.filter(Boolean).join(" · "))}</span>` : ""}
    <span class="s">${esc([d.by?.name || d.coord, commBase(d.comm || ""), rqAt(r), own ? "المسؤول: " + own : ""].filter(Boolean).join(" · "))}</span>
    ${nx ? `<p class="rd5-n"><b>الإجراء المطلوب</b><span>${esc(nx)}</span>${S.canWrite && !d.ack && (rq5Act(r) || rq5Rep(r)) && rqKind(r) !== "حجز قاعة" ? `<button type="button" class="btn btn-primary" data-rf340="ack">تم الاستلام</button>` : ""}</p>` : ""}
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
  if (d.reply_at && PIN.hasReply(r)) E.push([d.reply_at, "حُفظ الرد في البوابة", ""]);
  (L || []).filter(x => x.status !== "جديد").forEach(x => E.push([x.at, `الحالة: ${x.status}`, ""]));
  return `<ol class="rd5-l">${E.filter(x => x[0]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))).map(x => `<li><b>${esc(x[1])}</b><span>${esc([x[2], fmtTime(x[0])].filter(Boolean).join(" · "))}</span></li>`).join("")}</ol>`; }
/* استفسار المنسق (طلب يوسف 24/12/2026): نص الاستفسار، ثم الرد، وزر واحد يرسل الرد ويغلقه. لا استلام ولا رفض ولا موافقة ولا نموذج تعديل:
   الرد نفسه هو الإجراء. والحذف لما لا يحتاج ردًا (ibCanDiscardNow)، والبيانات والسجل والإسناد مطوية. */
const rq5Inq = r => { const d = r?.data || {}; return d.src === "portal" && rqKind(r) === "استفسار" && !d.doc && !d.edit && !(d.acts || []).length; };
function rd5Inquiry(r, log, take, b){ const d = r.data || {}, live = rq5Open(r) && S.canWrite, tx = String(d.notes || d.subj || "").trim(), sj = String(d.subj || "").trim(), sq = s => s.replace(/\s+/g, " "), box = document.createElement("div");
  box.className = "rd5"; box.innerHTML = rd5Head(r, { t:sq(tx).startsWith(sq(sj)) ? "" : sj, x:tx });
  if (d.act_ref && S.byId?.get(d.act_ref)) box.firstElementChild.insertAdjacentHTML("beforeend", `<button type="button" class="btn btn-ghost" data-prio-open="act:${esc(d.act_ref)}">فتح النشاط المسجل</button>`);
  if (live && !/[ء-ي]{3}/.test(tx)) box.firstElementChild.append(...take(".ai-row").filter(x => x.querySelector("[data-aitr]")));
  const F = r.files || []; if (F.length) { const s = rd5Sec("files", "المرفقات", F.length); s.append(...take("#rq-files")); box.appendChild(s); }
  const s = rd5Sec("reply", "الرد على المنسق"); if (live) s.insertAdjacentHTML("beforeend", `<textarea class="f" id="rq-reply" rows="5" aria-label="الرد على المنسق" placeholder="اكتب الرد، ويظهر للمنسق في البوابة">${esc(d.reply || "")}</textarea>`);
  else s.insertAdjacentHTML("beforeend", `<p class="rd5-q" dir="auto">${esc(d.reply || "لا يوجد رد")}</p>`); box.appendChild(s);
  const lg = document.createElement("details"); lg.className = "rd5-s rq445-fold"; lg.dataset.rd5 = "log"; lg.innerHTML = `<summary>بيانات المنسق وسجل المعاملة</summary>` + rd5WhoList(rd5Who(r).filter(x => x[0] !== "الموضوع")); lg.append(...take(".rf340")); lg.querySelectorAll('[data-rf340="ack"]').forEach(x => x.remove()); lg.insertAdjacentHTML("beforeend", rd5Log(r, log)); box.appendChild(lg);
  b.replaceChildren(box); b.scrollTop = 0; $(".drawer-f").innerHTML = live ? `<button type="button" class="btn btn-primary" data-rd5="send">إرسال الرد وإغلاق الاستفسار</button>${ibCanDiscardNow(r) ? `<button type="button" class="btn btn-ghost bad-t" data-ibdiscard="${esc(r.id)}">حذف بلا رد</button>` : ""}` : `<button type="button" class="btn btn-ghost" data-close>إغلاق</button>`; }
async function rd5Build(r){ const b = $(".drawer-b"), take = q => [...b.querySelectorAll(q)].filter(e => !e.closest(".rd5")), drop = q => take(q).forEach(e => e.remove()), box = document.createElement("div"), put = (s, els) => { els.forEach(e => { e.removeAttribute("hidden"); s.appendChild(e); }); return s; }, open = rq5Open(r), d = r.data || {}, k = rqKind(r);
  const { data:log } = await sb.from("request_log").select("status,at").eq("req_id", r.id).order("at", { ascending:true }); if (S.form?.id !== r.id || !b.isConnected) return;
  if (rq5Inq(r)) return rd5Inquiry(r, log, take, b);
  /* ما تكرر في صناديق قديمة: يُعرض مرة واحدة في الأقسام */
  drop(".rqd,.sb-box"); [...b.querySelectorAll(".check")].filter(e => /^(نوع الطلب:|قدّمه عبر البوابة:|✓ تم تأكيد استلام)/.test(e.textContent.trim())).forEach(e => e.remove()); [...b.querySelectorAll(".rq-sec")].filter(e => /^(نشاط قائم غير مسجل|بيانات المنسقين المرسلة)/.test(e.textContent.trim())).forEach(e => e.remove());
  box.className = "rd5"; box.innerHTML = rd5Head(r);
  const go = document.createElement("div"); go.className = "rd5-go"; put(go, take(".sb353,.rn2,.ae354")); put(go, take(".rq-done")); const cp = take(".rq339"); box.append(...cp); if (go.children.length) box.appendChild(go);
  const who = rd5Sec("who", "مقدم الطلب"); who.insertAdjacentHTML("beforeend", rd5WhoList(rd5Who(r))); box.appendChild(who);
  const A = (d.acts || []).length, what = rd5Sec("what", k === "استفسار" ? "نص الاستفسار" : "ما يطلبه المنسق", A > 1 ? A : 0); what.insertAdjacentHTML("beforeend", `<div class="rd5-acts">` + rq5Acts(r) + `</div>` + rd5Cmp(r)); if (d.notes) what.insertAdjacentHTML("beforeend", `<p class="rk-note"><b>ملاحظات المنسق</b><span dir="auto">${esc(d.notes)}</span></p>`);
  if (d.act_ref && S.byId?.get(d.act_ref)) what.insertAdjacentHTML("beforeend", `<button type="button" class="btn btn-ghost" data-prio-open="act:${esc(d.act_ref)}">فتح النشاط المسجل</button>`); put(what, take(".tc340")); if (what.children.length > 1 && what.textContent.trim().length > 20) box.appendChild(what);
  const F = r.files || []; if (F.length || d.src === "portal") { const s = rd5Sec("files", "المرفقات", F.length);
    if (F.length) put(s, take("#rq-files")); else s.insertAdjacentHTML("beforeend", `<p class="s">لا توجد ملفات مسجّلة مع هذا الطلب.</p>`);
    box.appendChild(s); }
  const pm = take(".rq-pm"); if (pm.length) box.append(...pm);
  const rp = $("#rq-reply")?.closest(".fld, label, .fl"); if (rp) { const s = rd5Sec("reply", "الرد على المنسق"); s.appendChild(rp); if (open && S.canWrite) s.insertAdjacentHTML("beforeend", `<div class="br-acts"><button type="button" class="btn" data-rd5="send">إرسال الرد</button>${rq5Miss(r).length ? `<button type="button" class="btn btn-ghost" data-rd5="need">كتابة النواقص في الرد</button>` : ""}${["حجز قاعة", "استبدال خطيب", "إيقاف"].includes(k) || d.edit ? "" : `<button type="button" class="btn btn-ghost bad-t" data-rd5="no">رفض الطلب وإرسال السبب</button>`}</div>`); box.appendChild(s); }
  const lg = rd5Sec("log", "سجل المعاملة"); put(lg, take(".rf340")); lg.insertAdjacentHTML("beforeend", rd5Log(r, log)); if (staffReqHasJourney(r)) put(lg, take(".jr2,.pc-bar")); else drop(".jr2,.pc-bar"); box.appendChild(lg);
  const ed = document.createElement("details"); ed.className = "rd5-s rd5-e"; ed.open = r.status === "بانتظار الموافقة"; ed.innerHTML = `<summary>${esc(open ? "تسجيل الموافقة وتعديل بيانات الطلب" : "بيانات الطلب المسجلة")}</summary>`; [...b.children].forEach(e => ed.appendChild(e)); b.replaceChildren(box); box.appendChild(ed); b.scrollTop = 0; }
hookOn("reqForm:pre", () => $("#drawer")?.classList.add("rd5-on", "rd5-w"), "add360");
hookOn("reqForm", async id => { try { const r = S.reqs.find(x => x.id === id); if (r && S.form?.id === id) await rd5Build(r); } finally { $("#drawer")?.classList.remove("rd5-w"); } }, "add360");
{ const _o = openDrawer; openDrawer = function(){ const D = $("#drawer"); if (!D?.classList.contains("rd5-w")) D?.classList.remove("rd5-on"); return _o.apply(this, arguments); }; }
/* جواب الاستفسار ينهي الإجراء. ردّ على طلب تشغيلي لا يمنح الموافقة أو ينهي العمل. */
async function rd5Reply(t){ const r = S.reqs.find(x => x.id === S.form?.id), v = $("#rq-reply")?.value.trim() || "", m = t.dataset.rd5; if (!r) return;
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
