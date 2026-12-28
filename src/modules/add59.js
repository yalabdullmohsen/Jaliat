/* ===== v778: «سجل إنجاز الموظفين» (أمر يوسف 28/12/2026) =====
   كل إجراء ينفذه الموظف يُحسب له من مصدره نفسه (staff_deeds)، بلا إدخال يدوي: التصاريح والطلبات والكتب والأنشطة والخطب والبوابة والمهام.
   الموظف يرى سجله، ومدير القسم سجل موظفيه. يفتح من «المهام» ومن «السجل»، ولا يُحسب ما ينفذه النظام وحده. */
Object.assign(TITLES, { staffday:"سجل إنجاز الموظفين" });
const SD = { per:"month", from:"", to:"", who:"", cat:"", more:40, at:0, key:"", data:null, busy:"", err:false };
const SD_CATS = ["التصاريح", "طلبات المنسقين", "وثيقة", "الأنشطة والموافقات", "الجمعة والمكافآت", "البوابة", "القاعات", "المهام", "أخرى"];
const SD_K = { permit_issue:["إصدار تصريح", 0], permit_decide:["حسم تصريح تلقائي", 0], permit_revoke:["إلغاء تصريح", 0], req_new:["تسجيل طلب وارد", 1], req_do:["معالجة طلب منسق", 1],
  letter:["إعداد كتاب", 2], wq_tell:["إبلاغ منسق برد الجهة", 2], wq_done:["إنهاء متابعة كتاب", 2], close:["إغلاق إداري لمعاملة", 2],
  act_new:["إضافة نشاط", 3], act_edit:["تعديل نشاط", 3], act_del:["حذف نشاط", 3], ref_docs:["تحديث سجل الموافقات", 3], ref_mosques:["تحديث سجل المساجد", 3], ref_comms:["تحديث سجل الجاليات", 3], ref_coords:["تحديث سجل المنسقين", 3], attend:["تأكيد حضور أو زيارة", 3], remind:["تذكير منسق", 3],
  kh:["تحديث مسجد جمعة وخطيبه", 4], sermon:["تسجيل خطبة", 4], sub:["تعيين خطيب بديل", 4], rec:["مراجعة تسجيل", 4], topic:["موضوع الجمعة", 4], reward:["كشف المكافآت", 4], iban:["بيانات حساب خطيب", 4],
  acct:["البت في حساب", 5], acct_tell:["إبلاغ بنتيجة طلب حساب", 5], profile:["البت في تعديل بيانات", 5], pin:["رقم سري لحساب", 5], booking:["حجز قاعة", 6],
  task_done:["إنجاز مهمة", 7], task_give:["إسناد مهمة", 7], circ:["تعميم أو توصية", 7], question:["جواب سؤال", 7], note:["ملاحظة", 8] };
const sdK = k => SD_K[k] || [String(k).startsWith("ref_") ? "تحديث سجل" : "إجراء آخر", 8];
const sdPer = () => { const m = TODAY.slice(0, 7), p = addDays(m + "-01", -1).slice(0, 7);
  return SD.per === "day" ? [SD.from || TODAY, SD.from || TODAY] : SD.per === "week" ? [addDays(TODAY, -dOf(TODAY).getDay()), TODAY] : SD.per === "prev" ? [p + "-01", addDays(m + "-01", -1)] : SD.per === "all" ? [addDays(TODAY, -400), TODAY] : [m + "-01", TODAY]; };
async function sdLoad(force){ const [a, b] = sdPer(), key = a + b; if (SD.busy === key || (!force && SD.key === key && Date.now() - SD.at < 6e4)) return;
  SD.busy = key; const { data, error } = await sb.rpc("staff_deeds", { p_from:a, p_to:b }); if (SD.busy !== key) return;   /* وصل طلب أحدث */
  SD.busy = ""; SD.err = !!error; SD.key = key; SD.at = Date.now(); if (error) logErr("staff_deeds", error); else SD.data = data;
  if (S.view === "staffday" || (S.view === "tasks" && ["ach", "mydone"].includes(S.f.tkt))) render(); }
/* صفوف الخادم: [الموظف، النوع، أول وقت، آخر وقت، الرابط، العنوان، العدد] */
const sdRows = id => (SD.data?.rows || []).filter(r => r[0] === id);
const sdDays = R => new Set(R.map(r => kwIso(r[3]))).size;
const sdTasks = id => { const [a, b] = sdPer(); return S.tasks.filter(t => t.assignee === id && t.status === "منجزة" && kwIso(t.done_at) >= a && kwIso(t.done_at) <= b); };
const sdByCat = R => SD_CATS.map((c, i) => [c, R.filter(r => sdK(r[1])[1] === i).length, i]).filter(x => x[1]);
const sdName = p => p.name || "موظف";
const sdKpi = (l, v) => `<div class="kpi"><span>${esc(l)}</span><b>${esc(String(v))}</b></div>`;
function sdBar(xl){ const perB = (k, l) => `<button type="button" data-sdper="${k}" aria-pressed="${SD.per === k}">${esc(l)}</button>`;
  return `<div class="toolbar sd-bar"><div class="seg" role="group" aria-label="المدة">${perB("week", "هذا الأسبوع")}${perB("month", "هذا الشهر")}${perB("prev", "الشهر السابق")}${perB("all", "الكل")}</div><input type="date" class="f" id="sd-d" aria-label="يوم محدد" max="${TODAY}" value="${SD.per === "day" ? esc(SD.from) : ""}">${xl ? `<button class="btn" type="button" data-sdxl>${icon("i-down")} إكسل</button>` : ""}</div>`; }
function sdWait(){ const [a, b] = sdPer(); if (SD.key === a + b && !SD.err) { if (Date.now() - SD.at > 6e4) setTimeout(sdLoad); return ""; }
  if (SD.err && SD.key === a + b) return `<div class="check warn"><b>تعذّر تحميل سجل الإنجاز</b><button type="button" class="btn" data-sdretry>أعد المحاولة</button></div>`;
  setTimeout(sdLoad); return `<div class="empty">جارٍ التحميل…</div>`; }
/* سجل موظف واحد: الأعداد، ثم الأنواع (تصفّي بالضغط)، ثم كل إجراء بيومه ووقته ورابطه */
function sdPerson(p, back){ const all = sdRows(p.id), T = sdTasks(p.id), C = sdByCat(all), top = Math.max(1, ...C.map(c => c[1])), R = SD.cat === "" ? all : all.filter(r => sdK(r[1])[1] === +SD.cat), sh = R.slice(0, SD.more), days = [...new Set(sh.map(r => kwIso(r[3])))];
  return `${back ? `<div class="sd-h"><button type="button" class="btn btn-ghost" data-sdwho="">‹ كل الموظفين</button><h3>${esc(sdName(p))}</h3>${tkMgr() ? `<button type="button" class="btn" data-sdach="${esc(p.id)}">${ei("star")}سجّل إنجازًا له</button>` : ""}</div>` : ""}
    <div class="kpis sd-kp">${sdKpi("إجراءات", all.length)}${sdKpi("أيام العمل", sdDays(all))}${sdKpi("مهام منجزة", T.length)}${T.length ? sdKpi("في الموعد", Math.round(T.filter(onTime).length * 100 / T.length) + "%") : ""}</div>
    ${!all.length ? `<div class="empty">لا إجراءات مسجّلة في هذه المدة</div>` : `<div class="panel sd-c" role="group" aria-label="أنواع الإجراءات">${C.map(([c, n, i]) => `<button type="button" data-sdcat="${i}" aria-pressed="${esc(String(SD.cat === String(i)))}"><span>${esc(c)}</span><i><b style="width:${Math.round(n * 100 / top)}%"></b></i><span class="num">${n}</span></button>`).join("")}</div>
    ${days.map(d => { const D = sh.filter(r => kwIso(r[3]) === d), full = all.filter(r => kwIso(r[3]) === d), a = full.map(r => r[2]).sort()[0], z = full.map(r => r[3]).sort().at(-1);
      return `<section class="panel sd-day"><div class="panel-h"><h3>${esc(`${DAYS[dOf(d).getDay()]} ${fmt(d)}`)}</h3><span class="sd-dt">${esc(arCount(full.length, "إجراء"))}${full.length > 1 ? ` · من ${esc(kwClock(a))} إلى ${esc(kwClock(z))}` : ""}</span></div><div class="list">${D.map(sdItem).join("")}</div></section>`; }).join("")}
    ${R.length > sh.length ? `<button type="button" class="btn btn-ghost sd-m" data-sdmore>عرض المزيد (${R.length - sh.length})</button>` : ""}`}`; }
const sdItem = r => { const [, k, , z, tok, title, n] = r, tag = tok ? "button" : "div", t = n > 1 ? `دفعة واحدة: ${arCount(n, "سجل")}` : title;
  return `<${tag}${tok ? ` type="button" data-sdopen="${esc(tok)}"` : ""} class="li"><span><span class="t">${esc(sdK(k)[0])}</span>${t ? `<br><span class="s">${txTx(t)}</span>` : ""}</span><span class="s num">${esc(kwClock(z))}</span></${tag}>`; };
function sdTeam(){ const ids = new Set(tkPeople().map(p => p.id)), P = (SD.data.people || []).filter(p => ids.has(p.id)).map(p => { const R = sdRows(p.id); return { p, R, n:R.length, d:sdDays(R), t:sdTasks(p.id).length, c:sdByCat(R).sort((a, b) => b[1] - a[1]) }; }).sort((a, b) => b.n - a.n), on = P.filter(x => x.n), off = P.filter(x => !x.n);
  return `<div class="kpis sd-kp">${sdKpi("إجراءات القسم", on.reduce((s, x) => s + x.n, 0))}${sdKpi("موظفون عملوا", on.length)}${sdKpi("مهام منجزة", P.reduce((s, x) => s + x.t, 0))}</div>
    ${on.length ? `<div class="sd-l">${on.map(({ p, n, d, t, c }) => `<button type="button" class="panel sd-i" data-sdwho="${esc(p.id)}"><span class="sd-n"><b>${esc(sdName(p))}</b>${p.title ? `<span class="s">${esc(p.title)}</span>` : ""}</span><b class="sd-v">${esc(arCount(n, "إجراء"))}</b>
      <span class="sd-t">${c.slice(0, 4).map(([l, k]) => `<span class="chip">${esc(l)} <span class="num">${k}</span></span>`).join("")}</span><span class="s">${esc(["أيام العمل " + d, t ? "مهام منجزة " + t : "", p.last ? "آخر دخول " + fmt(kwIso(p.last)) : ""].filter(Boolean).join(" · "))}</span></button>`).join("")}</div>` : `<div class="empty">لا إجراءات مسجّلة في هذه المدة</div>`}
    ${off.length ? `<div class="panel"><div class="panel-h"><h3>بلا إجراء مسجّل في هذه المدة</h3><span class="chip">${off.length}</span></div><div class="panel-b">${off.map(x => `<div class="sd-idle"><b>${esc(sdName(x.p))}</b><span class="s">${esc(x.p.last ? "آخر دخول " + fmt(kwIso(x.p.last)) : "لم يدخل بعد")}</span></div>`).join("")}</div></div>` : ""}`; }
/* mine: «إنجازاتي»، سجل صاحب الحساب وحده ولو كان مديرًا */
function sdView(mine){ const adm = !!S.admin && !mine, w = sdWait(), me = { id:S.me.id, name:S.me.name }, who = adm && SD.who ? (SD.data?.people || []).find(p => p.id === SD.who) : null;
  return sdBar(!w) + (w || (adm ? who ? sdPerson(who, true) : sdTeam() : sdPerson(me))) + (w ? "" : `<p class="hint">الإجراء الواحد معاملة واحدة في اليوم، مهما تكرر حفظها. لا يُحسب ما ينفذه النظام تلقائيًا. السجل من ${esc(fmt(SD.data?.since || "2026-10-18"))}، وإلغاء التصاريح والحجوزات من 28/12/2026.</p>`); }
function vStaffDay(){ return sdView(); }
/* إنجاز لا يظهر في السجل (اجتماع، عمل ميداني): يوثّقه رئيس القسم مهمةً منجزة باسمه */
function sdAch(id){ const p = (SD.data?.people || []).find(x => x.id === id); if (!p) return; S.form = { kind:"sdach", id };
  openDrawer(`تسجيل إنجاز: ${esc(sdName(p))}`, `${fld("sa-t", "العنوان", `<input class="f" id="sa-t" placeholder="مثال: توزيع الموافقات القديمة على المنسقين">`)}${fld("sa-d", "التفاصيل", `<textarea class="f" id="sa-d" rows="5"></textarea>`)}${fld("sa-n", "كلمة شكر (اختياري)", `<input class="f" id="sa-n" value="جهد مميز، بارك الله فيك">`)}<span class="hint">لعمل لا يظهر في السجل، مثل اجتماع أو عمل ميداني. يُسجَّل باسمه ويصله إشعار.</span>`,
    `<button class="btn btn-primary" data-sdsave>تسجيل الإنجاز</button><button class="btn btn-ghost" data-close>إلغاء</button>`); }
async function sdSave(btn){ const shut = drawerNow(), F = S.form, t = $("#sa-t").value.trim(); if (!t) return toast("اكتب عنوان الإنجاز"); btn.disabled = true;
  const { error } = await insNew("tasks", { id:formId(F), title:t, details:$("#sa-d").value.trim(), assignee:F.id, assigner:S.me.id, due:TODAY, prio:"عالية", status:"منجزة", done_at:F.at ||= new Date().toISOString(), link:"", done_note:$("#sa-n").value.trim() || null });
  if (error) { btn.disabled = false; return writeFail(error); } shut(); toast("سُجّل الإنجاز ✓"); try { await loadTasks(); } catch (e) { logErr("add59:78", e); } sdLoad(true); }
function sdXlsx(){ if (!window.XLSX && (loadXLSX(), 1)) return toast("جارٍ تجهيز إكسل، اضغط مرة أخرى بعد ثانيتين");
  const adm = !!S.admin && S.f.tkt !== "mydone", ids = new Set(adm ? tkPeople().map(p => p.id) : [S.me.id]), P = (SD.data?.people || []).filter(p => ids.has(p.id) && (!adm || !SD.who || p.id === SD.who)), wb = XLSX.utils.book_new(); wb.Workbook = { Views:[{ RTL:true }] };
  const shAdd = (n, R) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(R), n);
  shAdd("الملخص", P.map(p => { const R = sdRows(p.id); return { "الموظف":sdName(p), "الإجراءات":R.length, "أيام العمل":sdDays(R), "المهام المنجزة":sdTasks(p.id).length, ...Object.fromEntries(SD_CATS.map((c, i) => [c, R.filter(r => sdK(r[1])[1] === i).length])) }; }));
  shAdd("الإجراءات", P.flatMap(p => sdRows(p.id).map(r => ({ "الموظف":sdName(p), "اليوم":fmt(kwIso(r[3])), "الوقت":kwClock(r[3]), "النوع":SD_CATS[sdK(r[1])[1]], "الإجراء":sdK(r[1])[0], "المعاملة":r[6] > 1 ? `دفعة: ${r[6]}` : r[5] }))));
  if (adm) shAdd("المهام", S.tasks.filter(t => P.some(p => p.id === t.assignee)).map(t => ({ "الرقم":"م-" + t.no, "المهمة":t.title, "المكلّف":pname(t.assignee), "أسندها":pname(t.assigner), "الحالة":t.status, "الموعد":t.due || "", "تاريخ الإنجاز":kwIso(t.done_at), "في الموعد":t.status === "منجزة" ? (onTime(t) ? "نعم" : "لا") : "" })));
  XLSX.writeFile(wb, `سجل-الإنجاز-${sdPer()[0]}-${sdPer()[1]}.xlsx`); }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-sdper],[data-sdwho],[data-sdcat],[data-sdmore],[data-sdopen],[data-sdach],[data-sdsave],[data-sdxl],[data-sdretry]"); if (!t) return; const D = t.dataset;
  if (D.sdper) { SD.per = D.sdper; SD.more = 40; return render(); }
  if (D.sdwho !== undefined) { SD.who = D.sdwho; SD.cat = ""; SD.more = 40; render(); return window.scrollTo({ top:0 }); }
  if (D.sdcat !== undefined) { SD.cat = SD.cat === D.sdcat ? "" : D.sdcat; SD.more = 40; return render(); }
  if (D.sdmore !== undefined) { SD.more += 60; return render(); }
  if (D.sdopen) return openLink(D.sdopen); if (D.sdach) return sdAch(D.sdach); if (D.sdsave !== undefined) return sdSave(t); if (D.sdxl !== undefined) return sdXlsx();
  if (D.sdretry !== undefined) { SD.key = ""; SD.err = false; return render(); } });
document.addEventListener("change", ev => { if (ev.target.id === "sd-d" && ev.target.value) { SD.per = "day"; SD.from = ev.target.value; SD.more = 40; render(); } });

/* زر OneDrive العائم يظهر في صفحة «الحفظ في OneDrive» فقط */
/* ARC-02: سجل hooks بدل الغلاف (_afterRender61) */
hookOn("afterRender:chain", function(v){ document.body.dataset.view = v; }, "add59:ar2");
