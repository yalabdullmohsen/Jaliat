/* ===== v50: full coordinator portal ↔ إنجاز ===== */
const RQ_KC = { "تجديد":"ok", "تعديل":"warn", "إيقاف":"bad", "تحديث بيانات":"warn", "استفسار":"" };


/* request drawer: kind, linked activity, team update, and a reply that the coordinator sees in the portal */
reqFormHook(async function(id){ const r = S.reqs.find(x => x.id === id); const n = $("#rq-notes")?.closest(".fl, label, div"); if (!r || !n) return; const d = r.data || {};
  let top = "";
  if (d.kind && d.kind !== "جديد") top += `<div class="check${d.kind === "إيقاف" ? " warn" : ""}"><b>نوع الطلب: ${esc(d.kind)}</b><span>${esc(d.subj || "")}</span>${d.act_ref ? `<button type="button" class="btn btn-ghost" data-prio-open="act:${esc(d.act_ref)}">فتح النشاط</button>` : ""}</div>`;
  if ((d.team || []).length) top += `<div class="rq-sec"><b>بيانات المنسقين المرسلة</b>${d.team.map(t => { const o = S.coords.find(c => c.comm === d.comm && (c.phone === t.phone || c.name === t.name)); return `<div class="rq-act"><span>${esc(t.name || "—")} · ${esc(t.role || "")}<br><span class="s" dir="ltr">${esc(t.phone || "")}</span></span>${o ? (o.name === t.name && o.phone === t.phone ? `<span class="chip ok">مطابق</span>` : `<span class="chip warn">يختلف عن المسجّل</span>`) : `<span class="chip warn">جديد</span>`}</div>`; }).join("")}<span class="s">عدّل المنسقين من صفحة «المنسقون» حسب ما أرسله.</span></div>`;
  const box = document.createElement("div");
  box.innerHTML = top + fld("rq-reply", "ردّ القسم للمنسق (يظهر له في البوابة)", `<textarea class="f" id="rq-reply" rows="2" placeholder="مثال: تم اعتماد الطلب ويصلكم التصريح">${esc(d.reply || "")}</textarea>`);
  n.parentNode.insertBefore(box, n.nextSibling); });

/* portal page: monthly reports from coordinators */
const PT_ONE = () => `${location.origin}${location.pathname.replace(/[^/]*$/, "")}portal.html${jlPortalQ()}`;
document.addEventListener("click", ev => { if (!ev.target.closest("[data-ptone]")) return; const v = PT_ONE(), done = () => toast("نُسخ الرابط الموحّد"); if (navigator.clipboard?.writeText) navigator.clipboard.writeText(v).then(done, () => cpFallback(v, done)); else cpFallback(v, done); });
/* ---------- coordinator accounts (civil id + PIN) on the portal page ---------- */
S.pacc = [];
async function paLoad(){ await Promise.all([(async () => { const [a, b] = await Promise.all([sb.rpc("staff_portal_accounts"), sb.rpc("staff_portal_signups")]); S.pacc = a.data || []; S.psign = b.data || []; })(), puLoad(), typeof pinLoad === "function" ? pinLoad() : null]); }
S.psign = [];
hookOn("boot9", () => { paLoad().then(() => { if ($("#drawer").hidden && S.view === "portal") render(); }); }, "add42:_boot9s50b");
document.addEventListener("click", async ev => { const t = ev.target.closest("[data-pareset],[data-paoff]"); if (!t) return;
  if (t.dataset.sure !== "1") { t.dataset.sure = "1"; t.textContent = "اضغط للتأكيد"; return; }
  const { error } = await sb.rpc("staff_portal_reset", { p_id:t.dataset.pareset || t.dataset.paoff, p_off:!!t.dataset.paoff }); if (error) return writeFail(error);
  await paLoad(); render(); toast(t.dataset.paoff ? "أُوقف الحساب" : "أُعيد التعيين، يفعّله صاحبه برقمه المدني وهاتفه"); });

/* request drawer: who sent it (coordinator or deputy) */
reqFormHook(async function(id){ const r = S.reqs.find(x => x.id === id), b = r?.data?.by; if (!b) return; const h = $("#rq-org")?.closest(".g2");
  if (h) h.insertAdjacentHTML("beforebegin", `<div class="check"><b>قدّمه عبر البوابة: ${esc(b.name)}</b><span>${b.role === "نائب" ? "نائب المنسق" : "المنسق"}</span></div>`); });


/* staff open any community's portal directly (no coordinator account needed) */
document.addEventListener("click", async ev => { const t = ev.target.closest("[data-ptopen]"); if (!t) return;
  const w = window.open("about:blank", "_blank"); const { data, error } = await sb.rpc("staff_portal_open", { p_comm:t.dataset.ptopen });
  if (error || !data?.s) { w?.close(); return writeFail(error || { message:"تعذّر فتح البوابة" }); }
  const u = PT_ONE() + "#s=" + data.s; if (w) w.location = u; else location.href = u; });

/* ---------- صفحة البوابة: التبويبات ثم محتواها مباشرة، والرابط آخر الصفحة (v655) ---------- */
const pvLink = () => `<div class="pv-hd"><div class="pv-l"><b>رابط البوابة الموحّد</b><span dir="ltr">${esc(PT_ONE().replace(/^https?:\/\//, ""))}</span></div><div class="pv-a"><button type="button" class="btn" data-ptone>نسخ الرابط</button></div></div>`;
/* كل تبويب: المفتاح والعنوان والعدد. يفتح على أول نوع فيه جديد، وإلا على طلبات البوابة. التقارير الشهرية أُلغيت (16/12/2026) */
const PV_NEW = { inbox:() => (S.pin || []).length, sign:() => (S.psign || []).filter(g => g.status === "pending").length, upd:() => (S.pupd || []).filter(q => q.status === "pending").length, srec:() => (S.srecs || []).filter(r => !r.reviewed_at).length };
const pvTab = () => { if (!S.f.pvt || ["reps", "ana"].includes(S.f.pvt)) S.f.pvt = Object.keys(PV_NEW).find(k => PV_NEW[k]()) || "inbox"; return S.f.pvt; };
function vPortal(){
  const tab = pvTab(), A = S.pacc, accBy = {}; A.forEach(a => (accBy[a.comm] = accBy[a.comm] || []).push(a));
  const rows = commNames.filter(c => S.portal.some(x => x.comm === c && x.active)).map(c => ({ c, co:S.coords.find(k => k.comm === c && k.phone && k.status !== "سابق"), acc:accBy[c] || [] }))
    .sort((x, y) => (!!y.co - !!x.co) || x.c.localeCompare(y.c, "ar"));
  const T = [["inbox", "طلبات البوابة", pinOpenN()], ["sent", "المعاملات المؤكدة", sent346().length + (S.reqs || []).filter(SENT346_REQ).length], ["sign", "طلبات الحسابات", PV_NEW.sign()], ["upd", "تحديث البيانات", PV_NEW.upd() || (S.pupd || []).length], ["comms", "الجاليات", rows.length], ["accs", "الحسابات", A.length], ["srec", "التسجيلات", PV_NEW.srec() ? PV_NEW.srec() + " جديد" : (S.srecs || []).length]];
  const head = `<div class="pv-bar"><div class="pv-tabs">${T.map(([k, l, n]) => `<button type="button" class="${tab === k ? "on" : ""}" data-pvt="${k}">${l}${n ? ` <span class="num">${esc(String(n))}</span>` : ""}</button>`).join("")}</div>${tab === "comms" ? `<input class="f pv-q" id="pv-q" placeholder="ابحث باسم الجالية أو المنسق" autocomplete="off">` : ""}</div>`;
  let body = "";
  if (tab === "inbox") body = pinBody();
  if (tab === "sent") body = sent346Body();
  if (tab === "upd") body = puBody();
  if (tab === "srec") body = `<div class="pv-srec">${vSermRec()}</div>`;
  if (tab === "comms") body = `<div class="pv-list">${rows.map(({ c, co, acc }) => { const on = acc.filter(a => a.ready).length;
    return `<div class="pv-r" data-k="${esc((c + " " + (co?.name || "")).toLowerCase())}"><div class="pv-n"><b>${esc(c)}</b><span>${co ? `${esc(co.name)} · <span dir="ltr">${esc(co.phone)}</span>` : "لا يوجد منسق برقم"}</span></div>
      <span class="chip ${on ? "ok" : ""}">${on ? `${on} حساب مفعّل` : "لم يفعّل"}</span>
      <div class="pv-b"><button type="button" class="btn btn-ghost" data-ptopen="${esc(c)}" title="فتح بوابتهم">فتح</button>${co ? `<button type="button" class="btn btn-ghost" data-ptwa="${esc(c)}" title="إرسال الرابط بالواتساب">${icon("i-wa")}</button>` : ""}</div></div>`; }).join("")}</div>`;
  if (tab === "sign") body = sgView();   /* add370 */
  if (tab === "accs") body = Object.keys(accBy).length ? `<div class="pv-list">${Object.keys(accBy).sort().map(c => accBy[c].map(a => `<div class="pv-r"><div class="pv-n"><b>${esc(a.name)}</b><span>${a.role === "نائب" ? "نائب" : a.role === "شيخ" ? "شيخ/خطيب" : "منسق"} · ${esc(c)}${a.by ? ` · أضافه ${esc(a.by)}` : ""}</span><span dir="ltr" class="s">${esc(a.civil)}${a.phone ? " · " + esc(a.phone) : ""}</span></div>
      <span class="chip ${a.ready ? "ok" : "warn"}">${a.ready ? (a.last ? "آخر دخول " + fmt(String(a.last).slice(0, 10)) : "مفعّل") : "بانتظار التفعيل"}</span>
      <div class="pv-b"><button type="button" class="btn btn-ghost" data-pacts="${esc(a.id)}">نشاطاته</button></div>${S.canWrite ? `<div class="pv-b"><button type="button" class="btn btn-ghost" data-pareset="${a.id}">إعادة الرمز</button><button type="button" class="btn btn-ghost bad-t" data-paoff="${a.id}">إيقاف</button></div>` : ""}</div>`).join("")).join("")}</div>` : `<div class="empty">لم يفعّل أي منسق حسابه بعد. أرسل لهم الرابط من تبويب «الجاليات».</div>`;
  return head + body + pvLink(); }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-pvt]"); if (!t) return; S.f.pvt = t.dataset.pvt; render(); });
document.addEventListener("input", ev => { if (ev.target.id !== "pv-q") return; const q = ev.target.value.trim().toLowerCase(); document.querySelectorAll(".pv-r[data-k]").forEach(r => { r.hidden = !!q && !r.dataset.k.includes(q); }); });

/* account requests: approve / reject / tell the coordinator */
/* v401: الرفض بسبب يصل لصاحب الطلب: رسالة واتساب جاهزة، ويراه في البوابة ومعه زر «تعديل البيانات وإعادة الإرسال» */
const sgNo = g => `السلام عليكم ورحمة الله وبركاته\n${g.kind === "sheikh" ? "الشيخ الفاضل" : "الأخ الفاضل"}${g.kind === "staff" ? "" : ` / ${g.name}`}\n\nلم يُعتمد طلب حسابكم في بوابة إنجاز.\n${g.reason ? `السبب: ${g.reason}\n` : ""}\nلتعديل بياناتكم وإعادة الإرسال، ادخلوا البوابة برقمكم المدني والرمز السري الذي اخترتموه:\n${PT_ONE()}\n\nللاستفسار: 97512995\nوجزاكم الله خيرًا${SIGN}`;
const sgMsg = g => g.status === "rejected" ? sgNo(g) : g.kind === "coord" ? `السلام عليكم ورحمة الله وبركاته\nالأخ الفاضل / ${g.name}\n\n${g.status === "rejected" ? `نعتذر، لم يُعتمد طلب حسابكم في بوابة إنجاز${g.reason ? `: ${g.reason}` : ""}.` : `تم اعتماد حسابكم في بوابة إنجاز للجالية ${g.comm}.\nالدخول برقمكم المدني والرمز السري الذي اخترتموه:\n${PT_ONE()}`}` : g.kind === "sheikh" ? `السلام عليكم ورحمة الله وبركاته\nالشيخ الفاضل / ${g.name}\n\n${g.status === "rejected" ? `نعتذر، لم يُعتمد طلب حسابكم في بوابة إنجاز${g.reason ? `: ${g.reason}` : ""}.` : `تم اعتماد حسابكم في بوابة إنجاز (${g.comm || g.comm_new}).\nادخلوا برقمكم المدني والرمز السري الذي اخترتموه، وسجّلوا الدرس أو الخطبة مباشرة من جوالكم:\n${PT_ONE()}`}\n\nللاستفسار: 97512995\nوجزاكم الله خيرًا${SIGN}`
  : `السلام عليكم ورحمة الله وبركاته\nالأخ الفاضل / ${g.name}\n\nتم اعتماد حسابكم في بوابة إنجاز للجالية ${g.comm || g.comm_new}.\nالدخول برقمكم المدني والرمز السري الذي اخترتموه:\n${PT_ONE()}\n\nنائب المنسق (${g.dep_name}) يفعّل حسابه من «نائب منسق؟ فعّل حسابك» برقمه المدني وهاتفه.\n\nللاستفسار: 97512995\nوجزاكم الله خيرًا${SIGN}`;
document.addEventListener("click", async ev => { const t = ev.target.closest("[data-sgok],[data-sgno],[data-sgwa]"); if (!t) return;
  if (t.dataset.sgwa) { const g = S.psign.find(x => x.id === t.dataset.sgwa); if (g) waOpen(g.phone, sgMsg(g)); return; }
  const id = t.dataset.sgok || t.dataset.sgno, ok = !!t.dataset.sgok, g = S.psign.find(x => x.id === id), rsn = $("#sg-r-" + id)?.value.trim() || "";
  if (!ok && rsn.length < 3) { $("#sg-r-" + id)?.focus(); return toast("اكتب سبب الرفض أولًا"); }
  /* v384: كان الطلب بلا جالية يُرسل فيرده الخادم؛ الآن يُطلب اختيارها هنا، وتُقترح تلقائيًا من كشف الخطباء */
  if (ok && g && !g.comm && !g.comm_new && !$("#sg-c-" + id)?.value) { const s = $("#sg-c-" + id); s?.focus(); s?.classList.add("sg-need"); return toast("اختر الجالية من القائمة أولًا، ثم اضغط موافقة"); }
  if (t.dataset.sure !== "1") { t.dataset.sure = "1"; t.textContent = ok ? "تأكيد الموافقة" : "تأكيد الرفض"; return; }
  t.disabled = true; const { data, error } = await sb.rpc("staff_portal_decide", { p_id:id, p_ok:ok, p_comm:$("#sg-c-" + id)?.value || null, p_reason:$("#sg-r-" + id)?.value.trim() || null });
  if (error) { t.disabled = false; return /[\u0600-\u06FF]/.test(error.message || "") ? toast(error.message) : writeFail(error); }
  SG.plan.clear(); SG.log = null; S.f.sgx = "";
  await Promise.all([paLoad(), loadPortal(), sb.from("refs").select("*").eq("id", jlRef("coords")).maybeSingle().then(({ data }) => { if (data) { putRow("refs", data); derive(); } })]); render();
  if (ok && g) { g.comm = data?.comm || g.comm; g.status = "approved"; toast(g.kind === "sheikh" ? "اعتُمد الحساب، أبلغ الشيخ" : "اعتُمد الحساب، أبلغ المنسق"); waOpen(g.phone, sgMsg(g)); }
  else { toast("رُفض الطلب، أرسل له السبب بالواتساب"); if (g) waOpen(g.phone, sgMsg({ ...g, status:"rejected", reason:rsn })); } });
hookOn("priorities", P0 => { const P = P0; const n = (S.psign || []).filter(g => g.status === "pending").length;
  if (n && S.canWrite) P.push({ w:88, k:"gold", t:`${arCount(n, "طلب", { tail:"حساب", adj:"جديد" })} في بوابة إنجاز`, s:"منسق أو شيخ/خطيب بانتظار موافقتك", act:{ go:"portal", l:"مراجعة" } }); return P.sort((a, b) => b.w - a.w); }, "add42:_prio50s");
