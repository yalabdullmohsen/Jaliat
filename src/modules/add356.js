/* ================= v385 (طلبات يوسف 16/12/2026) =================
   1) حذف تسجيل خطبة أو درس: الموظف يطلب بسبب، ولا يُحذف نهائيًا إلا باعتماد رئيس القسم (rec_del_decide)، ثم يُحذف ملف الصوت من التخزين.
      ورئيس القسم ومالك النظام يحذفان ويعدّلان مباشرة بلا طلب (أمر يوسف 31/12/2026: rec_delete_now وrec_edit، والصفة من private.rec_boss).
   2) رقم الطلب «ط-N» واحد عندنا وعند المنسق: بحث به في «طلبات المنسقين»، وإرفاق التصريح بالطلب فيصل المنسق، ومن التصريح يُفتح طلبه. */
const RCD = { head:false, items:[], loaded:false };
async function rcdLoad(){ const { data, error } = await sb.rpc("rec_del_list"); if (error || !data) return; RCD.head = !!data.head; RCD.items = data.items || []; RCD.loaded = true;
  for (const x of RCD.items.filter(i => i.path)) await rcdFile(x.path); }   /* اعتماد سابق بقي ملفه (انقطع الاتصال): يُكمل الحذف */
async function rcdFile(path){ const { error } = await sb.storage.from("requests").remove([path]); if (error) return false; const { data } = await sb.rpc("rec_del_file_done", { p_path:path }); return !!data; }
const rcdPend = () => RCD.items.filter(x => x.status === "pending"), rcdOf = id => rcdPend().find(x => x.rec_id === id);
hookOn("boot9", bootLate(() => { rcdLoad().then(() => { if ($("#drawer").hidden && (srecOpen() || S.view === "myinbox")) render(); }).catch(e => logErr("add356:load", e)); }), "add356:boot");
const rcdKind = x => x.kind === "lesson" ? "تسجيل درس" : "تسجيل خطبة";
hookOn("vSermRec", h => { const P = rcdPend(); if (!P.length) return h;
  return h + `<section class="panel rd-del"><div class="panel-h"><h3>طلبات حذف بانتظار رئيس القسم</h3><span class="chip warn">${esc(String(P.length))}</span></div>${P.map(x => `<article class="sw-r"><div class="sw-m"><b>${esc([rcdKind(x), x.khatib, x.mosque].filter(Boolean).join(" · "))}</b><span>${esc("السبب: " + x.reason)}</span><span class="s">${esc(["طلبه " + (x.by || "—"), x.fri ? fmt(x.fri) : ""].filter(Boolean).join(" · "))}</span></div>
    ${RCD.head ? `<div class="sw-a"><button type="button" class="btn btn-danger" data-rdok="${esc(String(x.id))}">اعتماد الحذف النهائي</button><button type="button" class="btn btn-ghost" data-rdno="${esc(String(x.id))}">رفض</button></div>` : `<div class="sw-a"><span class="chip warn">بانتظار رئيس القسم</span></div>`}</article>`).join("")}</section>`; }, "add356:vSermRec");
/* رئيس القسم: حذف بتأكيد واحد، وتعديل بيانات التسجيل. الخادم يفحص الصفة ويحفظ القيم السابقة */
async function rcdNow(id){ const r = S.srecs.find(x => x.id === id); if (!r || !await uiConfirm(`${[rcdKind(r), r.khatib, r.mosque, r.fri && fmt(r.fri)].filter(Boolean).join("، ")}. يُحذف التسجيل وصوته نهائيًا، ويصل المنسق إشعار بحذفه.`, { title:"حذف التسجيل نهائيًا؟", ok:"حذف نهائيًا", danger:true })) return;
  const { data, error } = await sb.rpc("rec_delete_now", { p_rec:id, p_reason:null }); if (error) return toast(rcdMsg(error, "تعذّر الحذف، حاول مرة أخرى"));
  const gone = data?.path ? await rcdFile(data.path) : true; rcdDrop(id); await rcdLoad(); render(); toast(gone ? "حُذف التسجيل وصوته نهائيًا" : "حُذف التسجيل، ويُكمل حذف ملف الصوت عند فتح الصفحة من جديد"); }
/* نسخ التسجيل في الذاكرة: القائمة، وشهرها، وأدلة سجل الخطب، ومراجعة الشهر. وقراءة بدأت قبل التعديل لا تعيد القديم */
function rcdStale(){ ++SR_REC.gen; SR_REC.busy = SR_REC.loading = false; SR_REC.at = 0; RV.m = ""; }
function rcdDrop(id){ rcdStale(); S.srecs = S.srecs.filter(r => r.id !== id); SRM70.rows = SRM70.rows.filter(r => r.id !== id); SR_REC.data = SR_REC.data.filter(r => r.id !== id); }
function rcdEditForm(id){ const r = S.srecs.find(x => x.id === id); if (!r) return; S.form = { kind:"recedit", id };
  const names = [...new Set([...S.khatibs.values()].map(k => k.mosque).concat((S.mosques || []).map(m => m.name)).filter(Boolean))];
  openDrawer("تعديل بيانات التسجيل", fld("re-k", "الخطيب أو المحاضر", `<input class="f" id="re-k" maxlength="120" value="${esc(r.khatib || "")}">`) + fld("re-m", "المسجد", `<input class="f" id="re-m" maxlength="160" list="re-ml" value="${esc(r.mosque || "")}"><datalist id="re-ml">${names.map(n => `<option value="${esc(n)}"></option>`).join("")}</datalist>`)
    + `<div class="two">` + fld("re-f", "التاريخ", `<input class="f" type="date" id="re-f" max="${esc(TODAY)}" value="${esc(r.fri || kwIso(r.created_at))}">`) + fld("re-t", "النوع", `<select class="f" id="re-t"><option value="sermon"${r.kind === "lesson" ? "" : " selected"}>خطبة جمعة</option><option value="lesson"${r.kind === "lesson" ? " selected" : ""}>درس</option></select>`) + `</div>`
    + fld("re-c", "الجالية", `<select class="f" id="re-c">` + opts([...new Set([...commNames, r.comm].filter(Boolean))], r.comm, "اختر") + `</select>`),
    `<button class="btn btn-primary" data-resave>حفظ</button><button class="btn btn-ghost" data-close>إلغاء</button>`); }
async function rcdEditSave(btn){ const shut = drawerNow(), id = S.form?.id; if (S.form?.kind !== "recedit") return; const p = { khatib:$("#re-k").value.trim(), mosque:$("#re-m").value.trim(), fri:$("#re-f").value, kind:$("#re-t").value, comm:$("#re-c").value };
  if (!p.khatib || !p.mosque) return toast("اكتب اسم الخطيب والمسجد"); if (!p.fri) return toast("اختر التاريخ"); if (!p.comm) return toast("اختر الجالية");
  btn.disabled = true; const { data, error } = await sb.rpc("rec_edit", { p_rec:id, p }); if (error) { btn.disabled = false; return toast(rcdMsg(error, "تعذّر الحفظ، حاول مرة أخرى")); }
  S.srecs = S.srecs.map(r => r.id === id ? { ...r, ...data } : r); SRM70.rows = SRM70.rows.map(r => r.id === id ? { ...r, ...data } : r); rcdStale(); shut(); render(); toast(data.kind === "sermon" && !data.kh_id ? "حُفظ. المسجد ليس في كشف الخطباء، فلن يُربط بخطبته" : "حُفظ التعديل"); }
function rcdForm(id){ if (RCD.head) return void rcdNow(id); const r = S.srecs.find(x => x.id === id); if (!r) return; S.form = { kind:"recdel", id };
  openDrawer("حذف تسجيل", `<div class="check warn"><b>${esc([rcdKind(r), r.khatib, r.mosque].filter(Boolean).join(" · "))}</b><span>لا يُحذف الآن. يصل الطلب إلى رئيس القسم، وبعد اعتماده يُحذف التسجيل وصوته نهائيًا.</span></div>` + fld("rd-r", "سبب الحذف", `${whyChips("recdel", "rd-r")}<textarea class="f" id="rd-r" rows="3"></textarea>`),
    `<button class="btn btn-danger" data-rdsend>رفع طلب الحذف</button><button class="btn btn-ghost" data-close>إلغاء</button>`); }
const rcdMsg = (e, t) => /[؀-ۿ]/.test(e?.message || "") ? e.message : t;
document.addEventListener("click", async ev => { const shut = drawerNow(); const t = ev.target.closest && ev.target.closest("[data-rddel],[data-rdsend],[data-rdok],[data-rdno],[data-reced],[data-resave]"); if (!t || t.disabled) return; const D = t.dataset;
  if (D.reced) return rcdEditForm(D.reced); if (D.resave !== undefined) return rcdEditSave(t);
  if (D.rddel) return rcdForm(D.rddel);
  if (D.rdsend !== undefined) { const v = $("#rd-r")?.value.trim() || ""; if (v.length < 3) { $("#rd-r")?.focus(); return toast("اكتب سبب الحذف"); } t.disabled = true; const { error } = await sb.rpc("rec_del_request", { p_rec:S.form.id, p_reason:v });
    if (error) { t.disabled = false; return toast(rcdMsg(error, "تعذّر رفع الطلب، حاول مرة أخرى")); } await rcdLoad(); shut(); render(); return toast("رُفع الطلب إلى رئيس القسم"); }
  if (!D.sure) { D.sure = "1"; t.textContent = D.rdok ? "تأكيد الحذف النهائي" : "تأكيد الرفض"; return; }
  t.disabled = true; const { data, error } = await sb.rpc("rec_del_decide", { p_id:+(D.rdok || D.rdno), p_ok:!!D.rdok, p_note:null }); if (error) { t.disabled = false; return toast(rcdMsg(error, "تعذّر حفظ القرار، حاول مرة أخرى")); }
  const x = RCD.items.find(i => String(i.id) === (D.rdok || D.rdno)), gone = data?.path ? await rcdFile(data.path) : true; if (D.rdok && x) rcdDrop(x.rec_id);
  await rcdLoad(); render(); toast(D.rdno ? "رُفض الطلب وبقي التسجيل" : gone ? "حُذف التسجيل وصوته نهائيًا" : "حُذف التسجيل، ويُكمل حذف ملف الصوت عند فتح الصفحة من جديد"); });
/* رئيس القسم: الطلب في «صندوق عملي» أيضًا */
hookOn("ibDecisions", L => RCD.head ? [...L, ...rcdPend().map(x => ({ k:"حذف تسجيل", t:`حذف ${rcdKind(x)}: ${x.khatib || ""}`, s:[x.reason, x.mosque, x.by && "طلبه " + x.by], at:x.at, go:"sermrec" }))] : L, "add356:dec");

/* ---------- رقم الطلب: بحث ---------- */
const rqQ = v => String(v || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).trim(), rqQn = v => (/^(?:ط|طلب)?\s*[-–]?\s*(\d{1,6})$/.exec(rqQ(v)) || [])[1] || "";
document.addEventListener("input", ev => { if (ev.target.id !== "rqq") return; S.f.rqq = ev.target.value; clearTimeout(window.__rqqT); window.__rqqT = setTimeout(() => { render(); const e = $("#rqq"); if (e) { e.focus(); e.setSelectionRange(e.value.length, e.value.length); } }, 250); });
document.addEventListener("keydown", ev => { if (ev.key !== "Enter" || ev.target.id !== "rqq") return; const n = rqQn(ev.target.value), r = n && (S.reqs || []).find(x => String(x.no) === n); if (r) { ev.preventDefault(); reqForm(r.id); } });

/* ---------- التصريح ↔ الطلب ---------- */
const rqPermits = r => { const M = r.data?.permits || [], doc = r.data?.doc; return (S.permits || []).filter(p => !p.revoked && (M.includes(p.id) || (doc && p.act_id && S.byId?.get(p.act_id)?.doc === doc))); };
const permitReq = p => (S.reqs || []).find(r => (r.data?.permits || []).includes(p.id)) || (S.reqs || []).find(r => r.data?.doc && p.act_id && S.byId?.get(p.act_id)?.doc === r.data.doc);
const pmLabel = p => [p.no, p.data?.sheikh, p.data?.mosque].filter(Boolean).join(" · ");
function rqPermitBox(r){ const L = rqPermits(r), M = r.data?.permits || [], comm = commBase(r.data?.comm || "");
  const C = S.canWrite ? (S.permits || []).filter(p => !p.revoked && p.until >= TODAY && !L.includes(p)).map(p => [p, commBase(S.byId?.get(p.act_id)?.comm || p.data?.comm || "") === comm ? 0 : 1]).sort((a, b) => a[1] - b[1] || String(b[0].issued_at || "").localeCompare(String(a[0].issued_at || ""))).slice(0, 250) : [];
  return `<section class="panel rq-pm"><div class="panel-h"><h3>${esc("التصريح المرفق بالطلب " + rqNo(r))}</h3><span class="chip">${esc(String(L.length))}</span></div>
    ${L.map(p => `<div class="sw-r"><div class="sw-m"><b class="num">${esc(p.no)}</b><span class="s">${esc([p.data?.sheikh, p.data?.mosque, "حتى " + fmt(p.until)].filter(Boolean).join(" · "))}</span></div><div class="sw-a"><button type="button" class="btn btn-ghost" data-rqpmo="${esc(p.id)}">عرض</button>${S.canWrite && M.includes(p.id) ? `<button type="button" class="btn btn-ghost bad-t" data-rqpmx="${esc(p.id)}">فك الإرفاق</button>` : ""}</div></div>`).join("") || `<div class="empty">لا تصريح مرفق بعد</div>`}
    ${C.length ? `<div class="rq-pma"><select class="f" id="rq-pms" aria-label="اختر التصريح"><option value="">اختر التصريح</option>${C.map(x => `<option value="${esc(x[0].id)}">${esc(pmLabel(x[0]))}</option>`).join("")}</select><button type="button" class="btn btn-primary" data-rqpma>إرفاق وإبلاغ المنسق</button></div>` : ""}</section>`; }
async function rqPermitSet(pid, on, t){ const r = S.reqs.find(x => x.id === S.form?.id); if (!r) return; t.disabled = true; const { data, error } = await sb.rpc("req_permit_link", { p_req:r.id, p_permit:pid, p_on:on }); if (error) { t.disabled = false; return toast(rcdMsg(error, "تعذّر الحفظ، حاول مرة أخرى")); }
  r.data = data || r.data; const b = $(".drawer-b .rq-pm"); if (b) b.outerHTML = rqPermitBox(r); toast(on ? `✓ أُرفق التصريح بالطلب ${rqNo(r)} ووصل المنسق` : "فُك الإرفاق"); }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rqpmo],[data-rqpmx],[data-rqpma],[data-pmreq]"); if (!t || t.disabled) return; const D = t.dataset;
  if (D.rqpmo) return void openLink("permit:" + D.rqpmo); if (D.pmreq) return void openLink("req:" + D.pmreq); if (D.rqpmx) return void rqPermitSet(D.rqpmx, false, t);
  const v = $("#rq-pms")?.value; if (!v) return toast("اختر التصريح أولًا"); rqPermitSet(v, true, t); });
/* نافذة التصريح: الورقة وخطوات المعاملة، ثم الطلب الذي صدر له */
async function permitPage(id){ await permitPc(id); if (!permitDrawerIsOpen(id)) return; const p = (S.permits || []).find(x => x.id === id), r = p && permitReq(p), b = $("#drawer:not([hidden]) .drawer-b"); if (!r || !b || b.querySelector("[data-pmreq]")) return;
  b.insertAdjacentHTML("afterbegin", `<div class="check pm-rq"><b>${esc("صادر للطلب " + rqNo(r))}</b><span>${esc([r.data?.coord, r.data?.comm].filter(Boolean).join(" · "))}</span><button type="button" class="btn btn-ghost" data-pmreq="${esc(r.id)}">فتح الطلب</button></div>`); }
