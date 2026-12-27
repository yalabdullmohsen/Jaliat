/* ===== v73: extra permissions per employee: «إضافة جالية» and «إضافة منسق» (settings.perms → my_perms) ===== */
S.perms = [];
const canCC = () => S.admin || (S.perms || []).includes("comms_coords");
/* v715: الاختصاص (مالك النظام ورئيس القسم) من الخادم لا من اسم الدخول. هو للعرض وحده، والحكم في الخادم عند كل إجراء */
S.auth = {};
async function authLoad(again){ const { data, error } = await sb.rpc("my_authority"); if (error) { logErr("auth", error); if (!again) setTimeout(() => void authLoad(true), 5000); return; } S.auth = data || {}; hookRun("authReady"); if ($("#drawer").hidden) render(); }
hookOn("boot9", () => { void authLoad(); sb.rpc("my_perms").then(({ data }) => { S.perms = data || S.perms || []; if (["coords", "comms", "tasks"].includes(S.view) && $("#drawer").hidden) render(); }); }, "add58:_boot9s73");
function ccBtns(){ const v = S.view, tb = $("#view .toolbar") || $("#view");
  if (v === "coords" && canCC() && !$("#view [data-new=co]")) tb?.insertAdjacentHTML("afterbegin", `<button class="btn btn-primary" data-new="co">${icon("i-plus")}إضافة منسق</button>`);
  if (v === "comms" && canCC() && !$("#view [data-cmnew]")) { const w = document.createElement("div"); w.className = "toolbar"; w.innerHTML = `<button class="btn btn-primary" data-cmnew>${icon("i-plus")}إضافة جالية</button><span class="count">جالية جديدة مع منسقها في خطوة واحدة</span>`; $("#view")?.prepend(w); } }
/* ARC-02: سجل hooks بدل الغلاف (_afterRender73) */ hookOn("afterRender:chain", function(v){ try { ccBtns(); } catch (e) { logErr("add58:11", e); } }, "add58:ar1");
function cmForm(){ const groups = [...new Set(S.comms.map(c => c.group).filter(Boolean))].sort();
  S.form = { kind:"cmnew" };
  openDrawer("إضافة جالية", `${fld("cm-g", "المجموعة", `<select class="f" id="cm-g"><option value="">اختر</option>${groups.map(g => `<option>${esc(g)}</option>`).join("")}<option value="__new">مجموعة جديدة…</option></select>`)}
    <div id="cm-gn-w" hidden>${fld("cm-gn", "اسم المجموعة الجديدة", `<input class="f" id="cm-gn" placeholder="مثال: الهندية – التاميلية">`)}</div>
    ${fld("cm-l", "اللغة", `<input class="f" id="cm-l" placeholder="مثال: التاملية">`)}
    ${fld("cm-c", "اسم المنسق", `<input class="f" id="cm-c">`)}
    ${fld("cm-p", "هاتف المنسق", `<input class="f num" id="cm-p" inputmode="tel" dir="ltr">`)}
    <span class="hint">اسم الجالية يُكتب تلقائيًا «اللغة - المنسق»، ويُضاف المنسق إلى «المنسقون» معها.</span>`,
    `<button class="btn btn-primary" data-cmsave>حفظ الجالية</button><button class="btn btn-ghost" data-close>إلغاء</button>`); }
async function cmSave(btn){ const shut = drawerNow(); const g0 = $("#cm-g").value, grp = g0 === "__new" ? $("#cm-gn").value.trim() : g0, lang = $("#cm-l").value.trim(), co = $("#cm-c").value.trim(), ph = $("#cm-p").value.replace(/\D/g, "");
  if (!grp || !lang || !co) return toast("اكتب المجموعة واللغة واسم المنسق"); if (ph && ph.length < 8) return toast("رقم الهاتف غير صحيح");
  const name = `${lang} - ${co}`; if (S.comms.some(c => c.name === name)) return toast("هذه الجالية موجودة");
  btn.disabled = true;
  const C = [...S.comms, { no:Math.max(0, ...S.comms.map(c => +c.no || 0)) + 1, lang, name, coord:co, group:grp }];
  const K = [...S.coords, { comm:name, lang, name:co, role:"منسق", phone:ph, status:"نشط" }];
  try { await T.ref("comms", C); await T.ref("coords", K); S.comms = C; S.coords = K; shut(); toast("أُضيفت الجالية ومنسقها ✓"); render(); }
  catch (e) { btn.disabled = false; writeFail(e); } }
document.addEventListener("click", ev => { const t = ev.target.closest("button"); if (!t) return;
  if (t.dataset.cmnew !== undefined) return cmForm(); if (t.dataset.cmsave !== undefined) return cmSave(t); });
document.addEventListener("change", ev => { if (ev.target.id === "cm-g") { const w = $("#cm-gn-w"); if (w) w.hidden = ev.target.value !== "__new"; } });
/* every employee can delete an activity (Yousef's decision) */
hookOn("actForm", (r, id, preset) => {
  if (id && !S.admin && S.canWrite && S.form?.kind === "act" && !$("#delwrap")) $(".drawer-f")?.insertAdjacentHTML("beforeend", `<span style="margin-inline-start:auto" id="delwrap"><button class="btn btn-danger" data-del>حذف</button></span>`);
  return r; }, "add58:actForm");
/* sermon recordings page now also holds religious lessons recorded from the portal */
TITLES.sermrec = "تسجيلات الخطب والدروس";
(function(){ const s = document.querySelector('#nav [data-nav="sermrec"] span'); if (s) s.textContent = "تسجيلات الخطب والدروس"; })();
