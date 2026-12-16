/* ================= v397 (أمر يوسف 16/12/2026): «التعاميم» تظهر لكل الموظفين، ورئيس القسم وحده يعمم، للقسم أو للبوابة أو لهما، بتاريخ الرسالة ووقتها.
   الجدول decisions (kind=تعميم، aud=all|staff|portal). الكتابة عبر circ_add وcirc_cancel فقط، والقاعدة ترفض غير رئيس القسم. */
TITLES.circ = "التعاميم";
const CIRC = { L:[], loaded:false, busy:false, err:false };
const CIRC_AUD = { all:"القسم والبوابة", staff:"القسم فقط", portal:"البوابة فقط" };
async function circLoad(){ if (CIRC.busy) return; CIRC.busy = true;
  const { data, error } = await sb.from("decisions").select("*").order("issued_at", { ascending:false }).limit(200);
  CIRC.busy = false; CIRC.loaded = true; CIRC.err = !!error; if (error) return logErr("add367:load", error);
  CIRC.L = (data || []).filter(r => r.kind === "تعميم" && !r.cancelled); }
const circMeta = r => [fmtTime(r.issued_at), whoName(r.issued_by)].filter(Boolean).join(" · ");
const circCard = r => `<article class="panel cr-i" id="circ-${esc(r.id)}"><div class="cr-h"><h3>${esc(r.title)}</h3><span class="chip">${esc(CIRC_AUD[r.aud] || CIRC_AUD.all)}</span></div>
  <time class="s" datetime="${esc(r.issued_at)}">${esc(circMeta(r))}</time><p class="cr-b">${esc(r.body || "")}</p>` + (isHead() ? `<button type="button" class="btn btn-ghost" data-crdel="${esc(r.id)}">سحب التعميم</button>` : "") + `</article>`;
const circNew = () => isHead() ? `<button type="button" class="btn btn-primary" data-crnew>تعميم جديد</button>` : "";
function vCirc(){ if (!CIRC.loaded) { circLoad().then(() => S.view === "circ" && render()); return `<div class="loading">جارٍ تحميل التعاميم…</div>`; }
  return (isHead() ? `<div class="toolbar">` + circNew() + `</div>` : "") + (CIRC.err ? `<div class="check warn">تعذّر تحميل التعاميم الآن، حدّث الصفحة</div>` : "") + (CIRC.L.map(circCard).join("") || `<div class="panel empty">لا توجد تعاميم حتى الآن</div>`); }
function circForm(){ if (!isHead()) return toast("التعميم لرئيس القسم فقط"); S.form = { kind:"circ" };
  openDrawer("تعميم جديد", fld("cr-t", "العنوان", `<input class="f" id="cr-t" maxlength="200">`) + fld("cr-x", "نص التعميم", `<textarea class="f" id="cr-x" rows="8" maxlength="6000"></textarea>`)
    + fld("cr-a", "يصل إلى", `<select class="f" id="cr-a">${Object.entries(CIRC_AUD).map(([k, l]) => `<option value="${esc(k)}">${esc(l)}</option>`).join("")}</select>`, "يُرسل فورًا، ويظهر تاريخه ووقته تلقائيًا"),
    `<button type="button" class="btn btn-primary" data-crsend>إرسال التعميم</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button>`); }
async function circSend(b){ const v = i => ($("#" + i)?.value || "").trim(), t = v("cr-t"), x = v("cr-x"); if (t.length < 2) { $("#cr-t")?.focus(); return toast("اكتب عنوان التعميم"); } if (x.length < 2) { $("#cr-x")?.focus(); return toast("اكتب نص التعميم"); }
  b.disabled = true; const { error } = await sb.rpc("circ_add", { p_title:t, p_body:x, p_aud:v("cr-a") || "all" }); if (error) { b.disabled = false; return writeFail(error); }
  closeDrawer(); await circLoad(); go("circ"); toast("✓ أُرسل التعميم"); }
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
hookOn("palAll", A => { A.push({ g:"الصفحات", t:"التعاميم", s:"تعاميم رئيس القسم", ic:"i-doc", run:() => go("circ"), txt:"تعاميم تعميم رساله رئيس القسم" }); return A; }, "add367:pal");
const circShow = async id => { CIRC.loaded = false; await circLoad(); go("circ"); setTimeout(() => document.getElementById("circ-" + id)?.scrollIntoView({ block:"start" }), 200); };
const _openLink367 = openLink;
openLink = function(h){ const s = String(h || "").replace(/^#/, ""); if (s.startsWith("circ:")) return circShow(s.slice(5)); return _openLink367.apply(this, arguments); };
document.addEventListener("click", async ev => { const t = ev.target.closest?.("[data-crnew],[data-crsend],[data-crdel],[data-cropen]"); if (!t) return; const D = t.dataset;
  if (D.cropen) return circShow(D.cropen); if (D.crnew !== undefined) return circForm(); if (D.crsend !== undefined) return circSend(t);
  if (t.dataset.sure !== "1") { t.dataset.sure = "1"; t.textContent = "اضغط مرة ثانية للسحب"; return; }
  t.disabled = true; const { error } = await sb.rpc("circ_cancel", { p_id:D.crdel }); if (error) { t.disabled = false; return writeFail(error); } await circLoad(); render(); toast("سُحب التعميم"); });
