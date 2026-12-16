/* ================= v385 (طلبات يوسف 16/12/2026) =================
   1) حذف تسجيل خطبة أو درس: الموظف يطلب بسبب، ولا يُحذف نهائيًا إلا باعتماد رئيس القسم (rec_del_decide)، ثم يُحذف ملف الصوت من التخزين.
   2) رقم الطلب «ط-N» واحد عندنا وعند المنسق: بحث به في «طلبات المنسقين»، وإرفاق التصريح بالطلب فيصل المنسق، ومن التصريح يُفتح طلبه. */
const RCD = { head:false, items:[], loaded:false };
async function rcdLoad(){ const { data, error } = await sb.rpc("rec_del_list"); if (error || !data) return; RCD.head = !!data.head; RCD.items = data.items || []; RCD.loaded = true;
  for (const x of RCD.items.filter(i => i.path)) await rcdFile(x.path); }   /* اعتماد سابق بقي ملفه (انقطع الاتصال): يُكمل الحذف */
async function rcdFile(path){ const { error } = await sb.storage.from("requests").remove([path]); if (error) return false; const { data } = await sb.rpc("rec_del_file_done", { p_path:path }); return !!data; }
const rcdPend = () => RCD.items.filter(x => x.status === "pending"), rcdOf = id => rcdPend().find(x => x.rec_id === id);
hookOn("boot9", () => { rcdLoad().then(() => { if ($("#drawer").hidden && ["sermrec", "myinbox"].includes(S.view)) render(); }).catch(e => logErr("add356:load", e)); }, "add356:boot");
const rcdKind = x => x.kind === "lesson" ? "تسجيل درس" : "تسجيل خطبة";
const _vSermRec356 = vSermRec;
vSermRec = function(){ const h = _vSermRec356(), P = rcdPend(); if (!P.length) return h;
  return h + `<section class="panel rd-del"><div class="panel-h"><h3>طلبات حذف بانتظار رئيس القسم</h3><span class="chip warn">${esc(String(P.length))}</span></div>${P.map(x => `<article class="sw-r"><div class="sw-m"><b>${esc([rcdKind(x), x.khatib, x.mosque].filter(Boolean).join(" · "))}</b><span>${esc("السبب: " + x.reason)}</span><span class="s">${esc(["طلبه " + (x.by || "—"), x.fri ? fmt(x.fri) : ""].filter(Boolean).join(" · "))}</span></div>
    ${RCD.head ? `<div class="sw-a"><button type="button" class="btn btn-danger" data-rdok="${esc(String(x.id))}">اعتماد الحذف النهائي</button><button type="button" class="btn btn-ghost" data-rdno="${esc(String(x.id))}">رفض</button></div>` : `<div class="sw-a"><span class="chip warn">بانتظار رئيس القسم</span></div>`}</article>`).join("")}</section>`; };
hookOn("afterRender:chain", function(){ if (S.view !== "sermrec") return; document.querySelectorAll('#view .sr-a[id^="sra-"]').forEach(b => { if (b.querySelector("[data-rddel],.rd-w")) return; const id = b.id.slice(4);
  if (rcdOf(id)) return b.insertAdjacentHTML("beforeend", `<span class="chip warn rd-w">طُلب حذفه، بانتظار رئيس القسم</span>`);
  if (S.canWrite) b.insertAdjacentHTML("beforeend", `<button type="button" class="btn btn-ghost bad-t" data-rddel="${esc(id)}">حذف</button>`); }); }, "add356:cards");
function rcdForm(id){ const r = S.srecs.find(x => x.id === id); if (!r) return; S.form = { kind:"recdel", id };
  openDrawer("حذف تسجيل", `<div class="check warn"><b>${esc([rcdKind(r), r.khatib, r.mosque].filter(Boolean).join(" · "))}</b><span>لا يُحذف الآن. يصل الطلب إلى رئيس القسم، وبعد اعتماده يُحذف التسجيل وصوته نهائيًا.</span></div>` + fld("rd-r", "سبب الحذف", `<textarea class="f" id="rd-r" rows="3" placeholder="مثال: تسجيل تجريبي، أو بلا صوت"></textarea>`),
    `<button class="btn btn-danger" data-rdsend>رفع طلب الحذف</button><button class="btn btn-ghost" data-close>إلغاء</button>`); }
const rcdMsg = (e, t) => /[؀-ۿ]/.test(e?.message || "") ? e.message : t;
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-rddel],[data-rdsend],[data-rdok],[data-rdno]"); if (!t || t.disabled) return; const D = t.dataset;
  if (D.rddel) return rcdForm(D.rddel);
  if (D.rdsend !== undefined) { const v = $("#rd-r")?.value.trim() || ""; if (v.length < 3) { $("#rd-r")?.focus(); return toast("اكتب سبب الحذف"); } t.disabled = true; const { error } = await sb.rpc("rec_del_request", { p_rec:S.form.id, p_reason:v });
    if (error) { t.disabled = false; return toast(rcdMsg(error, "تعذّر رفع الطلب، حاول مرة أخرى")); } await rcdLoad(); closeDrawer(); render(); return toast("رُفع الطلب إلى رئيس القسم"); }
  if (!D.sure) { D.sure = "1"; t.textContent = D.rdok ? "تأكيد الحذف النهائي" : "تأكيد الرفض"; return; }
  t.disabled = true; const { data, error } = await sb.rpc("rec_del_decide", { p_id:+(D.rdok || D.rdno), p_ok:!!D.rdok, p_note:null }); if (error) { t.disabled = false; return toast(rcdMsg(error, "تعذّر حفظ القرار، حاول مرة أخرى")); }
  const x = RCD.items.find(i => String(i.id) === (D.rdok || D.rdno)), gone = data?.path ? await rcdFile(data.path) : true; if (D.rdok && x) S.srecs = S.srecs.filter(r => r.id !== x.rec_id);
  await rcdLoad(); render(); toast(D.rdno ? "رُفض الطلب وبقي التسجيل" : gone ? "حُذف التسجيل وصوته نهائيًا" : "حُذف التسجيل، ويُكمل حذف ملف الصوت عند فتح الصفحة من جديد"); });
/* رئيس القسم: الطلب في «صندوق عملي» أيضًا */
IB_K.recdel = "حذف تسجيل"; const _ibCollect356 = ibCollect;
ibCollect = function(...a){ const L = _ibCollect356(...a); if (!RCD.head || !Array.isArray(L)) return L;
  for (const x of rcdPend()) L.push({ base:2, k:"recdel", id:x.id, key:"recdel:" + x.id, t:`حذف ${rcdKind(x)}: ${x.khatib || ""}`, s:[x.reason, x.mosque || "", "طلبه " + (x.by || "")], due:"", at:x.at, one:true, open:() => go("sermrec"), q:{ l:"مراجعة وقرار", run:() => go("sermrec") } }); return L; };

/* ---------- رقم الطلب: بحث ---------- */
const rqQ = v => String(v || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).trim(), rqQn = v => (/^(?:ط|طلب)?\s*[-–]?\s*(\d{1,6})$/.exec(rqQ(v)) || [])[1] || "";
const _vInbox356 = vInbox;
vInbox = function(){ const q = S.f.rqq || "", bar = `<div class="toolbar rq-q"><input class="f" id="rqq" type="search" autocomplete="off" placeholder="ابحث برقم الطلب (ط-30) أو المنسق أو المسجد" aria-label="بحث في الطلبات" value="${esc(q)}"></div>`; if (!q.trim()) return bar + _vInbox356();
  const n = rqQn(q), k = nkey(q), keep = S.reqs, t = S.f.rqt, g = S.f.rqk, c = S.f.rqc;
  S.reqs = keep.filter(r => n ? String(r.no) === n : qhas([rqNo(r), r.data?.subj, r.data?.comm, r.data?.coord, r.data?.org, r.data?.phone, r.data?.doc, r.data?.kind, ...(r.data?.acts || []).flatMap(a => [a.mosRaw, mosBy[a.mosque]?.name, a.mosque, a.lect, a.sub, a.title])].filter(Boolean).join(" "), k)); S.f.rqt = "all"; S.f.rqk = ""; S.f.rqc = "";
  try { return bar + _vInbox356(); } finally { S.reqs = keep; S.f.rqt = t; S.f.rqk = g; S.f.rqc = c; } };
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
const _reqForm356 = reqForm;
reqForm = async function(id){ await _reqForm356(id); const r = S.reqs.find(x => x.id === id), b = $(".drawer-b"); if (!r || !b || S.form?.id !== id || ["حجز قاعة", "استبدال خطيب", "استفسار", "تحديث بيانات"].includes(r.data?.kind)) return;
  b.querySelector(".rq-pm")?.remove(); const at = b.querySelector(".rq-done") || b.querySelector(".rqd"); if (at) at.insertAdjacentHTML("afterend", rqPermitBox(r)); else b.insertAdjacentHTML("beforeend", rqPermitBox(r)); };
async function rqPermitSet(pid, on, t){ const r = S.reqs.find(x => x.id === S.form?.id); if (!r) return; t.disabled = true; const { data, error } = await sb.rpc("req_permit_link", { p_req:r.id, p_permit:pid, p_on:on }); if (error) { t.disabled = false; return toast(rcdMsg(error, "تعذّر الحفظ، حاول مرة أخرى")); }
  r.data = data || r.data; const b = $(".drawer-b .rq-pm"); if (b) b.outerHTML = rqPermitBox(r); toast(on ? `✓ أُرفق التصريح بالطلب ${rqNo(r)} ووصل المنسق` : "فُك الإرفاق"); }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rqpmo],[data-rqpmx],[data-rqpma],[data-pmreq]"); if (!t || t.disabled) return; const D = t.dataset;
  if (D.rqpmo) return void openLink("permit:" + D.rqpmo); if (D.pmreq) return void openLink("req:" + D.pmreq); if (D.rqpmx) return void rqPermitSet(D.rqpmx, false, t);
  const v = $("#rq-pms")?.value; if (!v) return toast("اختر التصريح أولًا"); rqPermitSet(v, true, t); });
const _permitView356 = permitView;
permitView = async function(id){ await _permitView356(id); const p = (S.permits || []).find(x => x.id === id), r = p && permitReq(p), b = $("#drawer:not([hidden]) .drawer-b"); if (!r || !b || b.querySelector("[data-pmreq]")) return;
  b.insertAdjacentHTML("afterbegin", `<div class="check pm-rq"><b>${esc("صادر للطلب " + rqNo(r))}</b><span>${esc([r.data?.coord, r.data?.comm].filter(Boolean).join(" · "))}</span><button type="button" class="btn btn-ghost" data-pmreq="${esc(r.id)}">فتح الطلب</button></div>`); };
