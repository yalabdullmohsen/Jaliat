/* A formal circular requires one decision by the assigned head or the scoped system administrator. */
TITLES.circ = "التعاميم";
const CIRC = { L:[], D:[], loaded:false, busy:false, err:false, policy:null };
const CIRC_AUD = { all:"القسم والبوابة", staff:"القسم فقط", portal:"البوابة فقط" };
async function circLoad(){ if (CIRC.busy) return; CIRC.busy = true;
  const [{ data, error }, dr, ap] = await Promise.all([sb.from("decisions").select("*").order("issued_at", { ascending:false }).limit(200), sb.from("circ_drafts").select("*").order("at", { ascending:false }).limit(60), sb.rpc("injaz_approval_policy")]);
  CIRC.busy = false; CIRC.loaded = true; CIRC.err = !!(error || dr.error || ap.error); CIRC.policy = ap.error ? null : ap.data; if (ap.error) logErr('add367:approval', ap.error); if (error) return logErr("add367:load", error);
  if (dr.error) logErr("add367:drafts", dr.error); CIRC.D = (dr.data || []).filter(d => d.status === "بانتظار" || d.by === S.me?.id && d.status === "مرفوض" && Date.now() - new Date(d.decided_at).getTime() < 30 * 864e5);
  CIRC.L = (data || []).filter(r => r.kind === "تعميم" && !r.cancelled); }
const circMeta = r => [fmtTime(r.issued_at), whoName(r.issued_by)].filter(Boolean).join(" · ");
const circCard = r => `<article class="panel cr-i" id="circ-${esc(r.id)}"><div class="cr-h"><h3>${esc(r.title)}</h3><span class="chip">${esc(CIRC_AUD[r.aud] || CIRC_AUD.all)}</span></div>
  <time class="s" datetime="${esc(r.issued_at)}">${esc(circMeta(r))}</time><p class="cr-b">${esc(r.body || "")}</p>` + (circApprover() ? `<button type="button" class="btn btn-ghost" data-crdel="${esc(r.id)}">سحب التعميم</button>` : "") + `</article>`;
const circApprover = () => CIRC.policy?.can_approve === true;
const circCan = () => circApprover() || !!S.canWrite && CIRC.policy?.required === true, circWait = () => CIRC.D.filter(d => d.status === "بانتظار");
const circNew = () => circCan() ? `<button type="button" class="btn btn-primary" data-crnew>تعميم جديد</button>` : "";
/* المسودة: يراها كاتبها ورئيس القسم وحدهما */
const circDraft = d => `<article class="panel cr-i cr-d" id="circd-${esc(d.id)}"><div class="cr-h"><h3>${esc(d.title)}</h3><span class="chip ${d.status === "مرفوض" ? "bad" : "warn"}">${esc(d.status === "مرفوض" ? "لم يُعتمد" : "بانتظار اعتماد واحد")}</span></div>
  <span class="s">${esc([whoName(d.by), fmtTime(d.at), "يصل إلى: " + (CIRC_AUD[d.aud] || "")].filter(Boolean).join(" · "))}</span><p class="cr-b">${esc(d.body)}</p>` + (d.status === "مرفوض" ? `<div class="check warn"><b>سبب عدم الاعتماد</b><span>${esc(d.reason || "")}</span></div><button type="button" class="btn btn-ghost" data-crre="${esc(d.id)}">تعديل وإعادة الإرسال</button>`
  : circApprover() ? `<div class="cr-a"><button type="button" class="btn btn-ok" data-crok="${esc(d.id)}">اعتماد وإرسال</button><button type="button" class="btn btn-ghost" data-cred="${esc(d.id)}">تعديل ثم اعتماد</button><button type="button" class="btn btn-ghost bad-t" data-crno="${esc(d.id)}">رفض</button></div>`
  : d.by === S.me?.id ? `<button type="button" class="btn btn-ghost" data-crwd="${esc(d.id)}">سحب الطلب</button>` : "") + `</article>`;
function vCirc(){ if (!CIRC.loaded) { circLoad().then(() => S.view === "circ" && render()); return `<div class="loading">جارٍ تحميل التعاميم…</div>`; }
  return (circCan() ? `<div class="toolbar">` + circNew() + `</div>` : "") + (CIRC.err ? `<div class="check warn">تعذّر تحميل التعاميم الآن، حدّث الصفحة</div>` : "") + CIRC.D.map(circDraft).join("") + (CIRC.L.map(circCard).join("") || `<div class="panel empty">لا توجد تعاميم حتى الآن</div>`); }
function circForm(d, ed){ if (ed && (!d || !circApprover())) return; if (!circCan()) return toast("كتابة التعميم لموظفي القسم"); S.form = { kind:"circ", draft:ed ? d.id : "" }; const H = circApprover();
  openDrawer(ed ? "تعديل ثم اعتماد" : "تعميم جديد", fld("cr-t", "العنوان", `<input class="f" id="cr-t" maxlength="200" value="${esc(d?.title || "")}">`) + fld("cr-x", "نص التعميم", `<textarea class="f" id="cr-x" rows="8" maxlength="6000">${esc(d?.body || "")}</textarea>`)
    + fld("cr-a", "يصل إلى", `<select class="f" id="cr-a">${Object.entries(CIRC_AUD).map(([k, l]) => `<option value="${esc(k)}"${d?.aud === k ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`, H ? "بهذا الإجراء تعتمد التعميم وتُرسله فورًا" : "لا يصل التعميم للمستلمين إلا بعد اعتماد واحد من رئيس القسم المعيّن أو مسؤول النظام المخوّل"),
    `<button type="button" class="btn btn-primary" data-crsend>${ed ? "اعتماد وإرسال" : H ? "اعتماد وإرسال التعميم" : "إرسال للاعتماد"}</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button>`); }
async function circSend(b){ const v = i => ($("#" + i)?.value || "").trim(), t = v("cr-t"), x = v("cr-x"); if (t.length < 2) { $("#cr-t")?.focus(); return toast("اكتب عنوان التعميم"); } if (x.length < 2) { $("#cr-x")?.focus(); return toast("اكتب نص التعميم"); }
  const id = S.form?.draft, H = circApprover(), a = v("cr-a") || "all"; b.disabled = true;
  const { data, error } = id ? await sb.rpc("circ_decide", { p_id:id, p_ok:true, p_title:t, p_body:x, p_aud:a }) : await sb.rpc(H ? "circ_add" : "circ_propose", { p_title:t, p_body:x, p_aud:a }); if (error) { b.disabled = false; return writeFail(error); }
  closeDrawer(); await circLoad(); go("circ"); const saved = CIRC.D.find(d => d.id === data);
  toast(id || H ? "✓ أُرسل التعميم" : saved?.status === "بانتظار" ? "✓ أُضيف لقائمة الاعتماد ولم يُرسل للمستلمين" : "✓ حُفظ التعميم؛ راجع حالته في القائمة"); }
function circNo(id){ if (!circApprover()) return; const d = CIRC.D.find(x => x.id === id); if (!d) return; S.form = { kind:"circ", draft:id };
  openDrawer("رفض التعميم", `<div class="check warn"><b>${esc(d.title)}</b><span>${esc("كتبه " + whoName(d.by))}</span></div>` + fld("cr-r", "سبب الرفض", `<textarea class="f" id="cr-r" rows="4" maxlength="600"></textarea>`, "يصل السبب لكاتب التعميم فيعدّله ويعيد إرساله"),
    `<button type="button" class="btn btn-primary" data-crnos>إرسال السبب</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button>`); }
async function circAct(b, fn, arg, msg){ b.disabled = true; const { error } = await sb.rpc(fn, arg); if (error) { b.disabled = false; return writeFail(error); } closeDrawer(); await circLoad(); S.view === "circ" ? render() : go("circ"); toast(msg); }
const _render367 = render;
render = function(){ if (S.view !== "circ") return _render367.apply(this, arguments);
  const a = $("#add-act"); if (a) a.hidden = true; $("#title").textContent = TITLES.circ; $("#view").innerHTML = vCirc(); if (typeof afterRender === "function") afterRender("circ"); };
/* الرئيسية: آخر تعميم خلال أسبوعين */
const _vHome367 = vHome;
vHome = function(){ const h = _vHome367.apply(this, arguments); if (!CIRC.loaded) { circLoad().then(() => CIRC.L.length && S.view === "home" && render()); return h; }
  const r = CIRC.L.find(x => x.aud !== "portal"); if (!r || Date.now() - new Date(r.issued_at).getTime() > 14 * 864e5) return h;
  return `<button type="button" class="panel cr-top" data-cropen="${esc(r.id)}"><span class="chip gold">تعميم</span><span class="cr-tx"><b>${esc(r.title)}</b><span class="s">${esc(circMeta(r))}</span></span></button>` + h; };
hookOn("afterRender:pre", function(){ const nav = $("#nav"), a = nav?.querySelector('button[data-nav="home"]'); if (!a || nav.querySelector('[data-nav="circ"]')) return;
  a.insertAdjacentHTML("afterend", `<button data-nav="circ"><svg><use href="#i-doc"/></svg><span>التعاميم</span></button>`); }, "add367:nav");
hookOn("palAll", A => { A.push({ g:"الصفحات", t:"التعاميم", s:"التعاميم والمسودات", ic:"i-doc", run:() => go("circ"), txt:"تعاميم تعميم رساله رئيس القسم" }); return A; }, "add367:pal");
const circShow = async id => { CIRC.loaded = false; await circLoad(); go("circ"); setTimeout(() => document.getElementById("circ-" + id)?.scrollIntoView({ block:"start" }), 200); };
linkOn("circ", id => circShow(id));
linkOn("circd", async id => { CIRC.loaded = false; await circLoad(); go("circ"); setTimeout(() => document.getElementById("circd-" + id)?.scrollIntoView({ block:"start" }), 200); });
IB_K.circ = "تعميم للاعتماد"; { const _i = ibCollect; ibCollect = function(...a){ const L = _i(...a); if (!Array.isArray(L)) return L; if (!CIRC.loaded) { circLoad().then(() => circApprover() && circWait().length && render()); return L; } if (!circApprover()) return L;
  for (const d of circWait()) L.push({ base:2, k:"circ", id:d.id, key:"circ:" + d.id, t:"تعميم بانتظار اعتمادك: " + d.title, s:[whoName(d.by), CIRC_AUD[d.aud] || ""], due:"", at:d.at, one:true, open:() => go("circ"), q:{ l:"مراجعة وقرار", run:() => go("circ") } }); return L; }; }
document.addEventListener("click", async ev => { const t = ev.target.closest?.("[data-crnew],[data-crsend],[data-crdel],[data-cropen],[data-crok],[data-cred],[data-crno],[data-crnos],[data-crwd],[data-crre]"); if (!t) return; const D = t.dataset;
  if (D.cropen) return circShow(D.cropen); if (D.crnew !== undefined) return circForm(); if (D.crsend !== undefined) return circSend(t);
  if ((D.crok || D.cred || D.crno || D.crnos !== undefined || D.crdel) && !circApprover()) return;
  const dr = id => CIRC.D.find(x => x.id === id); if (D.cred) return circForm(dr(D.cred), true); if (D.crre) return circForm(dr(D.crre)); if (D.crno) return circNo(D.crno);
  if (D.crnos !== undefined) { const x = ($("#cr-r")?.value || "").trim(); if (x.length < 3) { $("#cr-r")?.focus(); return toast("اكتب سبب الرفض"); } return circAct(t, "circ_decide", { p_id:S.form.draft, p_ok:false, p_reason:x }, "✓ وصل السبب لكاتب التعميم"); }
  if (D.crok) { if (t.dataset.sure !== "1") { t.dataset.sure = "1"; t.textContent = "اضغط مرة ثانية للإرسال"; return; } return circAct(t, "circ_decide", { p_id:D.crok, p_ok:true }, "✓ اعتُمد التعميم وأُرسل"); }
  if (D.crwd) { if (t.dataset.sure !== "1") { t.dataset.sure = "1"; t.textContent = "اضغط مرة ثانية للسحب"; return; } return circAct(t, "circ_withdraw", { p_id:D.crwd }, "سُحب الطلب"); }
  if (t.dataset.sure !== "1") { t.dataset.sure = "1"; t.textContent = "اضغط مرة ثانية للسحب"; return; }
  t.disabled = true; const { error } = await sb.rpc("circ_cancel", { p_id:D.crdel }); if (error) { t.disabled = false; return writeFail(error); } await circLoad(); render(); toast("سُحب التعميم"); });
