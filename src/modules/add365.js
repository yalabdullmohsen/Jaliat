/* ================= v393 (قرارات يوسف على أسئلة الدليل، 16/12/2026) =================
   س9: شرط الموافقة يُكتب في التصريح. س10: موافقة على جزء من الطلب: كتاب جديد جاهز للباقي. س23: إضافة منسق أو تغييره بكتاب رسمي.
   (س25: الأقسام الخمسة بلا موظفين مخفية عبر DEPT_OFF في add23؛ س4: فتح موقع التسجيل في خرائط Google في add362) */
/* نص الشرط من ملاحظات الموافقة: من «بشرط/شريطة/الشروط» إلى نهاية الجملة */
function docCond(d){ const m = /(?:الشروط\s*[:：]|بشرط|شريطة|على أن)\s*[^]*/.exec(String(d?.notes || "")); return m ? m[0].replace(/^الشروط\s*[:：]\s*/, "").replace(/\s+/g, " ").replace(/[.،\s]+$/, "").slice(0, 400) : ""; }
{ const _p = pFill; pFill = function(e){ _p(e); const c = docCond(docBy[e?.doc]), x = $($("#g-note") ? "#g-note" : "#p-note"); if (c && x && !x.value.includes(c)) x.value = [x.value, `الشروط: ${c}`].filter(Boolean).join(" · "); }; }
/* ما بقي من الطلب بعد موافقة جزئية: أنشطة الطلب التي لم تُسجَّل على كتاب الموافقة */
function rqRest(r){ const d = r?.data || {}, A = d.acts || [], L = d.doc ? S.E.filter(e => e.doc === d.doc) : []; if (!L.length || A.length < 2 || !["جديد", "تجديد", "نشاط غير مسجل"].includes(d.kind || "جديد")) return [];
  const k = s => nkey(String(s || "").replace(/^مسجد\s+/, "")), hit = a => L.some(e => { const m = k(mosBy[a.mosque]?.name || a.mosRaw || a.mosque), n = k(e.mos?.name || e.mosRaw); return !!m && !!n && (m.includes(n) || n.includes(m)) && (!(a.days || []).length || a.days.some(x => e.days.includes(x))) && (!a.time || !e.time || String(slot(a.time)) === String(slot(e.time))); });
  const R = A.filter(a => !hit(a)); return R.length < A.length ? R : []; }
const rqRestL = r => { const L = lt339Data(r), R = rqRest(r); return lt339For(r, { ...L, acts:R.map(a => ({ ...a, comm:r.data.comm })) }); };
{ const _f = reqForm; reqForm = async function(id){ await _f(id); const r = S.reqs.find(x => x.id === id); if (!r || S.form?.id !== id) return; const R = rqRest(r); if (!R.length) return; const L = rqRestL(r);
  $(".drawer-b")?.insertAdjacentHTML("afterbegin", `<div class="check warn rr-b"><b>${esc(`موافقة جزئية: بقي ${arCount(R.length, "نشاط")} بلا موافقة`)}</b><span>${esc(R.map(a => [mosBy[a.mosque]?.name || a.mosRaw, (a.days || []).map(x => DAYS[x]).join("، "), a.time].filter(Boolean).join(" · ")).join("\n"))}</span>` +
    L.map((x, i) => `<button type="button" class="btn btn-primary" data-rrcp="${esc(id + "|" + i)}">${esc("نسخ كتاب للباقي" + (L.length > 1 ? "، " + x.g : ""))}</button>`).join("") + `</div>`); }; }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rrcp]"); if (!t) return; const [id, i] = t.dataset.rrcp.split("|"), x = rqRestL(S.reqs.find(r => r.id === id))[+i]; if (x) lt339Copy(x.html, lt339Plain(x.html)); });
/* س23: رقم الكتاب الرسمي إلزامي عند إضافة منسق أو تغيير اسمه أو جاليته أو صفته */
{ const _l = listForm; listForm = function(kind, key){ _l(kind, key); if (kind !== "co" || !$("#l-name") || $("#l-doc")) return; const it = S.form.i >= 0 ? S.coords[S.form.i] : {};
    $("#l-status")?.closest(".fld")?.insertAdjacentHTML("afterend", fld("l-doc", "رقم كتاب التعيين أو التغيير", `<input class="f" id="l-doc" dir="ltr" value="${esc(it.doc || "")}"${S.admin ? "" : " disabled"}><span class="hint">إلزامي عند إضافة منسق أو تغيير اسمه أو جاليته أو صفته</span>`)); };
  const _s = saveList; saveList = async function(){ if (S.form?.conf?.ref !== "coords") return _s(); const i = S.form.i, o = i >= 0 ? S.coords[i] : {}, v = k => ($("#l-" + k)?.value || "").trim(), doc = v("doc");
    const ch = i < 0 || ["name", "comm", "role"].some(k => v(k) !== String(o[k] || "").trim()); if (ch && (!doc || (i >= 0 && doc === (o.doc || "")))) { toast(i < 0 ? "اكتب رقم كتاب تعيين المنسق" : "اكتب رقم كتاب التغيير الجديد"); return void $("#l-doc")?.focus(); }
    const C = S.form.conf; if (!C.fields.some(f => f[0] === "doc")) C.fields.push(["doc", "رقم الكتاب"]); return _s(); }; }

/* ================= v396: بقية القرارات (القاعدة: 2026-12-16_v393_owner_decisions) ================= */
const dcHead = () => RCD.head || isOwner();
const dcErr = (e, t) => toast(/[؀-ۿ]/.test(e?.message || "") ? e.message : t);
/* س8: انتهت الموافقة ولم تصل الجديدة: رئيس القسم يقرر الاستمرار المؤقت أو الإيقاف */
const extTx = e => e.ext?.until ? `يستمر مؤقتًا حتى ${fmt(e.ext.until)} بقرار رئيس القسم` : e.ext?.stop ? "موقوف بقرار رئيس القسم حتى تصل الموافقة" : "";
{ const _c = rtCard; rtCard = function(kind, x){ const h = _c(kind, x); if (kind !== "expired" || !x.acts.length) return h; const no = x.d.no, now = [...new Set(x.acts.map(extTx))].join("، ");
  return h.replace('<div class="rt-more">', `<div class="check dc-x"><b>${esc(now || "بانتظار قرار رئيس القسم")}</b>` + (dcHead() ? `<div class="dc-a"><input type="date" class="f" id="${esc("dc-" + no)}" aria-label="يستمر حتى" min="${esc(TODAY)}" max="${esc(addDays(TODAY, 92))}" value="${esc(addDays(TODAY, 30))}"><button type="button" class="btn btn-ok" data-dcext="${esc(no)}">يستمر مؤقتًا</button><button type="button" class="btn btn-ghost bad-t" data-dcstop="${esc(no)}">إيقاف</button></div>` : "") + `</div><div class="rt-more">`); }; }
/* س13 وس14: تسجيل خارج المسجد أو متكرر بلا موقع */
const refPend = () => S.srecs.filter(r => r.proof?.ref && !r.proof.ref_dec && !r.proof.withdrawn);
const refTx = p => p.ref === "out" ? `خارج المسجد، يبعد نحو ${glTx(p.ref_m || 0)}` : `التسجيل رقم ${p.ref_n || 3} بلا موقع خلال 90 يومًا`;
{ const _v = vSermRec; vSermRec = function(){ const L = refPend(); if (!L.length) return _v();
  return `<section class="panel dc-r"><div class="panel-h"><h3>تسجيلات أُحيلت إلى رئيس القسم</h3><span class="chip warn">${esc(String(L.length))}</span></div>` + L.map(r => `<article class="sw-r"><div class="sw-m"><b>${esc([r.khatib, r.mosque].filter(Boolean).join(" · "))}</b><span>${esc(refTx(r.proof))}</span><span class="s">${esc([r.kind === "lesson" ? "درس" : "خطبة", fmt(r.fri), r.comm].filter(Boolean).join(" · "))}</span></div>` +
    (dcHead() ? `<div class="sw-a"><button type="button" class="btn btn-ok" data-dcok="${esc(r.id)}">يُحتسب</button><button type="button" class="btn btn-ghost bad-t" data-dcno="${esc(r.id)}">لا يُحتسب</button></div>` : `<div class="sw-a"><span class="chip warn">بانتظار رئيس القسم</span></div>`) + `</article>`).join("") + `</section>` + _v(); }; }
IB_K.recref = "تسجيل مُحال"; { const _i = ibCollect; ibCollect = function(...a){ const L = _i(...a); if (!RCD.head || !Array.isArray(L)) return L;
  for (const r of refPend()) L.push({ base:2, k:"recref", id:r.id, key:"recref:" + r.id, t:`تسجيل يحتاج قرارك: ${r.khatib || ""}`, s:[refTx(r.proof), r.mosque || ""], due:"", at:r.created_at, one:true, open:() => go("sermrec"), q:{ l:"مراجعة وقرار", run:() => go("sermrec") } }); return L; }; }
hookOn("afterRender:chain", function(v){ if (v !== "sermrec") return; for (const r of S.srecs) { const p = r.proof || {}, b = document.getElementById("sra-" + r.id); if (!b) continue;
  if (p.audio_gone) b.innerHTML = `<span class="s">${esc("حُذف ملف الصوت بعد 6 أشهر، وبقي السجل والترجمة")}</span>`;
  if (p.ref_dec && !b.querySelector(".dc-c")) b.insertAdjacentHTML("beforeend", `<span class="chip dc-c ${p.ref_dec.ok ? "ok" : "bad"}">${p.ref_dec.ok ? "احتسبه رئيس القسم" : "لم يحتسبه رئيس القسم"}</span>`); } }, "add365:recs");
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-dcext],[data-dcstop],[data-dcok],[data-dcno]"); if (!t || t.disabled) return; const D = t.dataset, no = D.dcext || D.dcstop, rec = D.dcok || D.dcno;
  if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "اضغط مرة ثانية للتأكيد"; return; } t.disabled = true;
  if (no) { const x = rtItems("expired").find(y => y.d.no === no), until = D.dcext ? document.getElementById("dc-" + no)?.value || null : null; if (!x || (D.dcext && !until)) { t.disabled = false; return toast("اختر التاريخ"); }
    const { error } = await sb.rpc("act_ext_set", { p_acts:x.acts.map(e => e.id), p_until:until }); if (error) { t.disabled = false; return dcErr(error, "تعذّر حفظ القرار، حاول مرة أخرى"); }
    for (const e of x.acts) { const a = S.acts.get(e.id); if (a) S.acts.set(e.id, { ...a, ext:until ? { until } : { stop:true } }); } derive(); render(); return toast(until ? "✓ يستمر النشاط مؤقتًا وأُبلغ المنسق" : "✓ أُوقف النشاط وأُبلغ المنسق"); }
  const { error } = await sb.rpc("rec_ref_decide", { p_rec:rec, p_ok:!!D.dcok }); if (error) { t.disabled = false; return dcErr(error, "تعذّر حفظ القرار، حاول مرة أخرى"); } await srecLoad(); render(); toast("✓ حُفظ القرار وأُبلغ المنسق"); });
/* س15: خطبة مسجلة في الكشف بلا تسجيل صوتي: تُراجع قبل الاعتماد، ابتداءً من 1/1/2027 (أمر يوسف 16/12/2026). لا حذف ولا خصم تلقائي */
const RM = { ym:"", L:[] };
async function rmLoad(ym, a, z){ RM.ym = ym; RM.L = null; const { data, error } = await sb.from("sermon_recs").select("fri,mosque,proof,kh_id").eq("kind", "sermon").gte("fri", a).lte("fri", z).limit(1000); if (error) return logErr("add365:rm", error); RM.L = data || []; if (S.view === "rewards" && $("#drawer").hidden) render(); }
{ const _v = vRewards; vRewards = function(){ const h = _v(); if (!SR.loaded) return h; const [y, m] = srMonth(), F = fridays(y, m).filter(f => f >= SERM_SINCE && f < TODAY); if (!F.length) return h; const ym = F[0].slice(0, 7); if (RM.ym !== ym) { rmLoad(ym, F[0], F[F.length - 1]); return h; } if (!RM.L) return h;
  const k = s => nkey(String(s || "").replace(/^مسجد\s+/, "")), ok = new Set(RM.L.filter(r => !r.proof?.withdrawn && r.proof?.ref_dec?.ok !== false).map(r => r.fri + "|" + (r.kh_id ? "#" + r.kh_id : k(r.mosque)))), L = []; for (const [id, kh] of khList()) for (const f of F) if (SR.rows.has(f + "|" + id) && !ok.has(f + "|#" + id) && !ok.has(f + "|" + k(kh.mosque))) L.push([f, kh]);
  if (!L.length) return h; return h + `<details class="panel dc-m"><summary><b>خطب في الكشف بلا تسجيل</b><span class="chip warn">${esc(String(L.length))}</span><span class="s">راجع مكافأتها قبل الاعتماد</span></summary>` + L.map(x => `<div class="sw-r"><div class="sw-m"><b>${esc(x[1].mosque || "")}</b><span class="s">${esc([x[1].pri, fmt(x[0])].filter(Boolean).join(" · "))}</span></div></div>`).join("") + `</details>`; }; }
/* أُلغي التقرير الشهري للمنسقين (أمر يوسف 16/12/2026): لا تبويب ولا عدّاد له عند الموظف؛ أي تقرير قديم يبقى في القاعدة */
{ const _v = vPortal; vPortal = function(){ if (!S.f.pvt || ["reps", "ana"].includes(S.f.pvt)) S.f.pvt = (pvInbox194().find(x => x.n > 0) || { k:"inbox" }).k;
  return _v().replace('<div class="toolbar pv-bar"><div class="seg">', '<div class="pv-bar"><div class="pv-tabs">').replace(/<button type="button" class="[^"]*" data-pvt="(?:reps|ana)">[\s\S]*?<\/button>/g, "").replace(/ <span class="num">0<\/span><\/button>/g, "</button>") + pvLink(); }; }
