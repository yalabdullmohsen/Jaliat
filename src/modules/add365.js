/* ================= v393 (قرارات يوسف على أسئلة الدليل، 16/12/2026) =================
   س9: شرط الموافقة يُكتب في التصريح. س10: موافقة على جزء من الطلب: كتاب جديد جاهز للباقي. س23: إضافة منسق أو تغييره بكتاب رسمي.
   (س25: الأقسام الخمسة بلا موظفين مخفية عبر DEPT_OFF في add23) */
/* نص الشرط من ملاحظات الموافقة: من «بشرط/شريطة/الشروط» إلى نهاية الجملة */
function docCond(d){ const m = /(?:الشروط\s*[:：]|بشرط|شريطة|على أن)\s*[^]*/.exec(String(d?.notes || "")); return m ? m[0].replace(/^الشروط\s*[:：]\s*/, "").replace(/\s+/g, " ").replace(/[.،\s]+$/, "").slice(0, 400) : ""; }
function pFill(e){ pFill0(e); const c = docCond(docBy[e?.doc]), x = $($("#g-note") ? "#g-note" : "#p-note"); if (c && x && !x.value.includes(c)) x.value = [x.value, `الشروط: ${c}`].filter(Boolean).join(" · "); }
/* ما بقي من الطلب بعد موافقة جزئية: أنشطة الطلب التي لم تُسجَّل على كتاب الموافقة */
function rqRest(r){ const d = r?.data || {}, A = d.acts || [], L = d.doc ? S.E.filter(e => e.doc === d.doc) : []; if (!L.length || A.length < 2 || !["جديد", "تجديد", "نشاط غير مسجل"].includes(d.kind || "جديد")) return [];
  const k = s => nkey(String(s || "").replace(/^مسجد\s+/, "")), hit = a => L.some(e => { const m = k(mosBy[a.mosque]?.name || a.mosRaw || a.mosque), n = k(e.mos?.name || e.mosRaw); return !!m && !!n && (m.includes(n) || n.includes(m)) && (!(a.days || []).length || a.days.some(x => e.days.includes(x))) && (!a.time || !e.time || String(slot(a.time)) === String(slot(e.time))); });
  const R = A.filter(a => !hit(a)); return R.length < A.length ? R : []; }
const rqRestL = r => { const L = lt339Data(r), R = rqRest(r); return lt339For(r, { ...L, acts:R.map(a => ({ ...a, comm:r.data.comm })) }); };
function rqRestBox(r){ const R = rqRest(r); if (!R.length) return ""; const L = rqRestL(r);
  return `<div class="check warn rr-b"><b>${esc(`موافقة جزئية: بقي ${arCount(R.length, "نشاط")} بلا موافقة`)}</b><span>${esc(R.map(a => [mosBy[a.mosque]?.name || a.mosRaw, (a.days || []).map(x => DAYS[x]).join("، "), a.time].filter(Boolean).join(" · ")).join("\n"))}</span>` +
    (S.canWrite ? L.map((x, i) => `<button type="button" class="btn btn-primary" data-rrcp="${esc(r.id + "|" + i)}">${esc("نسخ كتاب للباقي" + (L.length > 1 ? "، " + x.g : ""))}</button>`).join("") : "") + `</div>`; }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rrcp]"); if (!t) return; const [id, i] = t.dataset.rrcp.split("|"), x = rqRestL(S.reqs.find(r => r.id === id))[+i]; if (x) lt339Copy(x.html, lt339Plain(x.html)); });
/* س23: رقم الكتاب الرسمي إلزامي عند إضافة منسق أو تغيير اسمه أو جاليته أو صفته */
hookOn("listForm:done", kind => { if (kind !== "co" || !$("#l-name") || $("#l-doc")) return; const it = S.form.i >= 0 ? S.coords[S.form.i] : {};
    $("#l-status")?.closest(".fld")?.insertAdjacentHTML("afterend", fld("l-doc", "رقم كتاب التعيين أو التغيير", `<input class="f" id="l-doc" dir="ltr" value="${esc(it.doc || "")}"${canCC() ? "" : " disabled"}><span class="hint">إلزامي عند إضافة منسق أو تغيير اسمه أو جاليته أو صفته</span>`)); }, "add365:listForm");
async function saveList(){ if (S.form?.conf?.ref !== "coords") return saveList0(); const i = S.form.i, o = i >= 0 ? S.coords[i] : {}, v = k => ($("#l-" + k)?.value || "").trim(), doc = v("doc");
    const ch = i < 0 || ["name", "comm", "role"].some(k => v(k) !== String(o[k] || "").trim()); if (ch && (!doc || (i >= 0 && doc === (o.doc || "")))) { toast(i < 0 ? "اكتب رقم كتاب تعيين المنسق" : "اكتب رقم كتاب التغيير الجديد"); return void $("#l-doc")?.focus(); }
    const C = S.form.conf; if (!C.fields.some(f => f[0] === "doc")) C.fields.push(["doc", "رقم الكتاب"]); return saveList0(); }

/* ================= v396: بقية القرارات (القاعدة: 2026-12-16_v393_owner_decisions) ================= */
const dcHead = () => RCD.head || isOwner();
const dcErr = (e, t) => toast(/[؀-ۿ]/.test(e?.message || "") ? e.message : t);
/* س8: انتهت الموافقة ولم تصل الجديدة: رئيس القسم يقرر الاستمرار المؤقت أو الإيقاف */
const extTx = e => e.ext?.until ? `يستمر مؤقتًا حتى ${fmt(e.ext.until)} بقرار رئيس القسم` : e.ext?.stop ? "موقوف بقرار رئيس القسم حتى تصل الموافقة" : "";
function extBox(x){ if (!x.acts.length) return ""; const no = x.d.no, now = [...new Set(x.acts.map(extTx))].join("، ");
  return `<div class="check dc-x"><b>${esc(now || "بانتظار قرار رئيس القسم")}</b>` + (dcHead() ? `<div class="dc-a"><input type="date" class="f" id="${esc("dc-" + no)}" aria-label="يستمر حتى" min="${esc(TODAY)}" max="${esc(addDays(TODAY, 92))}" value="${esc(addDays(TODAY, 30))}"><button type="button" class="btn btn-ok" data-dcext="${esc(no)}">يستمر مؤقتًا</button><button type="button" class="btn btn-ghost bad-t" data-dcstop="${esc(no)}">إيقاف</button></div>` : "") + `</div>`; }

document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-dcext],[data-dcstop]"); if (!t || t.disabled) return; const D = t.dataset, no = D.dcext || D.dcstop;
  if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "اضغط مرة ثانية للتأكيد"; return; } t.disabled = true;
  const x = rtItems("expired").find(y => y.d.no === no), until = D.dcext ? document.getElementById("dc-" + no)?.value || null : null; if (!x || (D.dcext && !until)) { t.disabled = false; return toast("اختر التاريخ"); }
  const { error } = await sb.rpc("act_ext_set", { p_acts:x.acts.map(e => e.id), p_until:until }); if (error) { t.disabled = false; return dcErr(error, "تعذّر حفظ القرار، حاول مرة أخرى"); }
  for (const e of x.acts) { const a = S.acts.get(e.id); if (a) S.acts.set(e.id, { ...a, ext:until ? { until } : { stop:true } }); } derive(); render(); return toast(until ? "✓ يستمر النشاط مؤقتًا وأُبلغ المنسق" : "✓ أُوقف النشاط وأُبلغ المنسق"); });
/* س15: خطبة مسجلة في الكشف بلا تسجيل صوتي: تُراجع قبل الاعتماد، ابتداءً من 1/1/2027 (أمر يوسف 16/12/2026). لا حذف ولا خصم تلقائي */
const RM = { ym:"", L:[], at:0, busy:false, err:false };
async function rmLoad(ym, a, z){ if (RM.busy) return; if (RM.ym !== ym) RM.L = null; RM.ym = ym; RM.busy = true; const was = JSON.stringify(RM.L), bad = RM.err; const { data, error } = await sb.from("sermon_recs").select("fri,mosque,proof,kh_id").eq("kind", "sermon").gte("fri", a).lte("fri", z).limit(1000).then(r => r, error => ({ error }));
  RM.busy = false; RM.at = Date.now(); RM.err = !!error; if (error) logErr("add365:rm", error); else RM.L = data || []; if ((RM.err !== bad || JSON.stringify(RM.L) !== was) && S.view === "rewards" && $("#drawer").hidden) render(); }
function vRewards(){ const h = vRewardsApr(); if (!SR.loaded) return h; const [y, m] = srMonth(), F = fridays(y, m).filter(f => f >= SERM_SINCE && f < TODAY); if (!F.length) return h; const ym = F[0].slice(0, 7); if (RM.ym !== ym || Date.now() - RM.at > 6e4) rmLoad(ym, F[0], F[F.length - 1]);   /* تسجيل وصل بعد فتح الصفحة يُحسب عند الرسم التالي */
  if (!RM.L || RM.ym !== ym) return RM.err && RM.ym === ym ? h + `<div class="check warn"><b>تعذّر فحص الخطب التي بلا تسجيل</b><span>يُعاد الفحص تلقائيًا. لا تعتمد الكشف قبل ظهوره.</span></div>` : h;
  const k = s => nkey(String(s || "").replace(/^مسجد\s+/, "")), ok = new Set(RM.L.filter(r => !r.proof?.withdrawn && r.proof?.ref_dec?.ok !== false).map(r => r.fri + "|" + (r.kh_id ? "#" + r.kh_id : k(r.mosque)))), L = []; for (const [id, kh] of khList()) for (const f of F) { const r = SR.rows.get(f + "|" + id); if (r && r.who !== "none" && !srPendingReward(r) && !ok.has(f + "|#" + id) && !ok.has(f + "|" + k(kh.mosque))) L.push([f, kh, r]); }   /* الداخل في الكشف وحده: لا ما لم تُلقَ ولا المعلّق ولا المقترح */
  if (!L.length) return h; return h + `<details class="panel dc-m"><summary><b>خطب في الكشف بلا تسجيل</b><span class="chip warn">${esc(String(L.length))}</span><span class="s">راجع مكافأتها قبل الاعتماد</span></summary>` + L.map(x => `<div class="sw-r"><div class="sw-m"><b>${esc(x[1].mosque || "")}</b><span class="s">${esc([x[2].name || x[1].pri, fmt(x[0])].filter(Boolean).join(" · "))}</span></div></div>`).join("") + `</details>`; }
