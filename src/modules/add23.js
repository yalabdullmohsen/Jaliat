/* ================= v23: account requests approved by Yousef only + safer password change ================= */
/* مالك النظام لكل الأقسام، ورئيس قسم الجاليات لطلبات قسمه (الخادم يفرض ذلك) */
const isOwner = () => !!(S.auth.owner || S.auth.head) && S.admin;
S.acctReqs = []; S.pwReqs = [];
const ARK = "enjaz-acct-req";
const arGet = () => { try { return JSON.parse(localStorage.getItem(ARK) || "null"); } catch (_) { return null; } };
const arSet = v => { try { v ? localStorage.setItem(ARK, JSON.stringify(v)) : localStorage.removeItem(ARK); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } };

/* ---------- login screen: «طلب إنشاء حساب» ---------- */
/* أقسام الإدارة (نسخة ثابتة لشاشة الدخول؛ المرجع جدول depts) */
/* v378: مسميات شائعة للاختيار عند إنشاء الحساب (يبقى الكتابة الحرة متاحة) */
const AR_TITLES = ["باحث دراسات إسلامية", "باحث أول دراسات إسلامية", "اختصاصي دراسات إسلامية", "كبير اختصاصي دراسات إسلامية", "مترجم", "مترجم أول", "اختصاصي ترجمة", "كبير اختصاصي ترجمة", "منسق إداري", "منسق إداري أول", "منسق علاقات عامة", "سكرتير", "سكرتير أول", "باحث نفسي", "مراقب", "رئيس القسم", "موظف"];
const DEPT_LIST = [["ext_research", "قسم البحوث والمنظمات الدولية"], ["ext_aid", "قسم المعونات والمنح الدراسية"], ["ext_deleg", "قسم الوفود والدعم الثقافي"], ["ext_envoys", "قسم المبعوثين"],
  ["com_m", "قسم الجاليات ورعاية المهتدين وطلبة البعوث - رجال"], ["com_w", "قسم الجاليات ورعاية المهتدين وطلبة البعوث - نساء"], ["daw_m", "قسم التعريف بالإسلام - رجال"], ["daw_w", "قسم التعريف بالإسلام - نساء"]];
/* س25 (قرار يوسف 16/12/2026): أقسام معرّفة بلا موظفين، مخفية من الاختيار والقوائم حتى يُطلب العمل عليها */
const DEPT_OFF = new Set(["ext_research", "ext_aid", "ext_deleg", "ext_envoys", "daw_m"]);
const deptOfTitle = t => (DEPT_LIST.find(([, n]) => String(t || "").includes("— " + n)) || [])[0] || "";
function lgFine(){ return $("#login .fine"); }
async function arStatusLine(){
  const r = arGet(), f = lgFine(); if (!f) return;
  /* v358: زر واضح لإنشاء حساب الموظفين والموظفات (اسم مستخدم وكلمة مرور، بلا رقم مدني) */
  const lf = $("#lg-form"); if (lf && !$("#lg-new")) lf.insertAdjacentHTML("afterend", `<button type="button" class="btn btn-lg lg-new" id="lg-new" data-arnew>موظف أو موظفة جديدة؟ أنشئ حسابك</button><p class="lg-new-s">باسم مستخدم وكلمة مرور تختارها بنفسك، بلا رقم مدني. يُفعَّل بعد موافقة مدير النظام.</p>`);
  f.innerHTML = `النظام خاص بموظفي الإدارة. <button type="button" class="lnk" data-forgot>نسيت كلمة المرور؟</button>`;
  pwfLine(); if (!r) return;
  const all = await Promise.all([...(r.old || []), r.id].map(id => sb.rpc("account_request_status", { p_id:id, p_username:r.u }).then(x => x.data, e => { logErr("add23:status", e); return null; }))), data = all.includes("approved") ? "approved" : all.at(-1);
  $("#ar-st")?.remove(); if ($("#ar-form,#pwf-form")) return;
  const m = { pending:["warn", "طلبك بانتظار موافقة مدير النظام. إن كان لك حساب من قبل فلا تنتظر: ادخل باسم المستخدم وكلمة المرور"], approved:["ok", `تمت الموافقة على حسابك ✓، ادخل باسم المستخدم «${r.u}» وكلمة المرور التي اخترتها`], rejected:["bad", "لم تتم الموافقة على طلب الحساب"] }[data];
  if (!m) return;
  f.insertAdjacentHTML("beforebegin", `<div class="ar-st ${m[0]}" id="ar-st">${esc(m[1])} <button type="button" class="lnk" data-arclear>إخفاء</button></div>`);
  if (data === "approved") { $("#lg-user").value = r.u; }
}
function arHide(){ $("#ar-st")?.remove(); $("#pwf-st")?.remove(); $("#lg-form").hidden = true; lgFine().hidden = true; document.querySelectorAll("#lg-new,.lg-new-s,#lg-portal").forEach(e => { e.hidden = true; }); }
function arForm(){
  const card = $("#login .login-card"); if (!card) return; arHide();
  card.insertAdjacentHTML("beforeend", `<form class="lg-form" id="ar-form" novalidate>
    <h2 class="ar-h">طلب إنشاء حساب</h2><p class="ar-s">سجّل باسم مستخدم وكلمة مرور تختارها بنفسك، بلا رقم مدني. يصل طلبك لمدير النظام ويُفعَّل الحساب بعد موافقته.</p>
    <div class="fld"><label for="ar-name">الاسم الكامل</label><input class="f" id="ar-name" autocomplete="name"></div>
    <div class="fld"><label for="ar-dept">القسم</label><select class="f" id="ar-dept"><option value="">اختر قسمك</option>${DEPT_LIST.filter(x => !DEPT_OFF.has(x[0])).map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join("")}</select></div>
    <div class="fld"><label for="ar-title">المسمى الوظيفي</label><input class="f" id="ar-title" list="dl-ar-titles" placeholder="اختر من القائمة أو اكتب مسماك"><datalist id="dl-ar-titles">${AR_TITLES.map(x => `<option value="${esc(x)}">`).join("")}</datalist></div>
    <div class="fld"><label for="ar-phone">رقم الهاتف</label><input class="f" id="ar-phone" inputmode="tel" dir="ltr"></div>
    <div class="fld"><label for="ar-user">اسم المستخدم (بالإنجليزي)</label><input class="f" id="ar-user" dir="ltr" autocapitalize="none" spellcheck="false" autocomplete="username" placeholder="مثال: ahmad"></div>
    <div class="fld"><label for="ar-pass">كلمة المرور</label><input class="f" id="ar-pass" type="password" dir="ltr" autocomplete="new-password" placeholder="${PW_HINT}" minlength="${PW_MIN}"></div>
    <div class="fld"><label for="ar-pass2">أعد كلمة المرور</label><input class="f" id="ar-pass2" type="password" dir="ltr" autocomplete="new-password"></div>
    <p class="err" id="ar-err" hidden></p>
    <button class="btn btn-primary btn-lg" type="submit" id="ar-go">إرسال الطلب</button><button type="button" class="lnk" data-arback>رجوع لتسجيل الدخول</button></form>`);
  $("#ar-name").focus();
}
function arBack(){ $("#lg-err")?.classList.remove("ok"); $("#ar-form")?.remove(); $("#pwf-form")?.remove(); $("#lg-form").hidden = false; lgFine().hidden = false; document.querySelectorAll("#lg-new,.lg-new-s,#lg-portal").forEach(e => { e.hidden = false; }); arStatusLine(); }
document.addEventListener("submit", async ev => {
  if (ev.target.id !== "ar-form") return; ev.preventDefault();
  const v = id => $("#" + id).value.trim(), err = m => { const e = $("#ar-err"); e.textContent = m; e.hidden = !m; };
  if (!v("ar-name") || !v("ar-user")) return err("اكتب الاسم واسم المستخدم");
  if (!v("ar-dept")) return err("اختر قسمك");
  if (pwWeak($("#ar-pass").value)) return err(`كلمة المرور ${PW_HINT}`);
  if ($("#ar-pass").value !== $("#ar-pass2").value) return err("كلمتا المرور غير متطابقتين");
  const b = $("#ar-go"); b.disabled = true; b.textContent = "جارٍ الإرسال…";
  if (await pwLeaked($("#ar-pass").value)) { b.disabled = false; b.textContent = "إرسال الطلب"; return err(PW_LEAKED); }
  const { data, error } = await sb.rpc("request_account", { p_name:v("ar-name"), p_username:v("ar-user"), p_phone:v("ar-phone"), p_title:[v("ar-title"), DEPT_LIST.find(([c]) => c === v("ar-dept"))[1]].filter(Boolean).join(" — "), p_password:$("#ar-pass").value });
  b.disabled = false; b.textContent = "إرسال الطلب";
  /* v365: الحساب مفتوح أصلًا: رجوع لتسجيل الدخول واسم المستخدم مكتوب */
  if (error && /مفتوح/.test(error.message || "")) { const u = ((error.message || "").match(/«([^»]+)»/) || [])[1] || v("ar-user").toLowerCase(); arSet(null); arBack(); $("#lg-user").value = u; $("#lg-pass").focus();
    const e2 = $("#lg-err"); if (e2) { e2.textContent = `حسابك «${u}» مفتوح ✓ ادخل بكلمة المرور التي اخترتها`; e2.hidden = false; e2.classList.add("ok"); } return; }
  if (error) return err(/fetch|network/i.test(error.message) ? "لا يوجد اتصال بالإنترنت" : authMsg(error, error.message));
  /* أعاد الإرسال من الجهاز نفسه: المسجل أحد الطلبين والخادم لا يقول أيهما، فيُحفظان معًا ويُعتمد ما وُوفق عليه (28/12/2026) */
  const was = arGet(), nu = v("ar-user").toLowerCase(); arSet({ id:data.id, u:nu, old:was?.u === nu ? [...(was.old || []), was.id].slice(-3) : [] });
  /* v364/v366 (بتفويض يوسف): حسابات الأقسام النسائية (التعريف بالإسلام والجاليات) تُفتح فورًا بلا مراجعة (manage-users: self_approve) */
  if (["daw_w", "com_w"].includes(v("ar-dept"))) { b.disabled = true; b.textContent = "جارٍ فتح الحساب…";
    const r = await sb.functions.invoke("manage-users", { body:{ action:"self_approve", id:data.id, username:v("ar-user") } }).catch(e => ({ error:e }));
    b.disabled = false; b.textContent = "إرسال الطلب";
    if (r?.data?.ok) { const u = v("ar-user").toLowerCase(); arSet(null); arBack(); $("#lg-user").value = u; $("#lg-pass").focus();
      const e2 = $("#lg-err"); if (e2) { e2.textContent = "فُتح حسابك ✓ ادخل الآن بكلمة المرور التي اخترتها"; e2.hidden = false; e2.classList.add("ok"); } return; } }
  arBack();
});

/* ---------- owner: approve / reject ---------- */
async function loadAcctReqs(){ if (isOwner()) { const { data } = await sb.from("account_requests").select("id,name,username,phone,title,status,role,created_at,decided_at,decided_by").order("created_at", { ascending:false }).limit(200); S.acctReqs = data || S.acctReqs || []; } if (!arYousef()) S.acctReqs = (S.acctReqs || []).filter(r => !arDaw(r)); }
const arPending = () => S.acctReqs.filter(r => r.status === "pending");
function arPanel(){ const L = arPending(); if (!isOwner() || !L.length) return "";
  return `<div class="panel ar-panel"><div class="panel-h"><h3>طلبات إنشاء حساب بانتظار موافقتك</h3><span class="chip gold">${L.length}</span></div><div class="panel-b wq-list">${L.map(r => `<button type="button" class="wq-i" data-arview="${r.id}"><span class="wa-av">${esc(r.name.trim().charAt(0))}</span><span class="wq-t"><b>${esc(r.name)}</b><span class="s" dir="ltr">${esc(r.username)}${r.phone ? " · " + esc(r.phone) : ""}</span></span><span class="wq-m"><span class="s">${esc(r.title || "")}</span><span class="s">${ago(r.created_at)}</span></span></button>`).join("")}</div></div>`; }
function arView(id){
  const r = S.acctReqs.find(x => x.id === id); if (!r) { go("users"); return toast("الطلب غير موجود أو تم البت فيه"); }
  if (arDaw(r) && !arYousef()) return toast("طلبات قسم التعريف بالإسلام يوافق عليها يوسف فقط");
  if (!isOwner()) return toast("الموافقة على الحسابات لمدير النظام، ولمدير القسم على طلبات قسمه");
  S.form = { kind:"acctreq", id };
  openDrawer("طلب إنشاء حساب", `<div class="q-meta"><b>${esc(r.name)}</b><span class="s">${esc(r.title || "")}</span><span class="s" dir="ltr">${esc(r.username)}${r.phone ? " · " + esc(r.phone) : ""}</span><span class="s">أُرسل ${ago(r.created_at)}</span></div>
    ${r.status !== "pending" ? `<div class="check ${r.status === "approved" ? "ok" : "warn"}"><b>${r.status === "approved" ? "تمت الموافقة" : "مرفوض"}</b>${r.decided_by ? `<span>بواسطة ${esc(pname(r.decided_by))}</span>` : ""}</div>` :
    `${S.me?.dept !== "all" ? "" : fld("ar-dept2", "القسم", `<select class="f" id="ar-dept2">${DEPT_LIST.map(([c, n]) => `<option value="${c}"${(deptOfTitle(r.title) || "com_m") === c ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>`)}
    ${fld("ar-role", "الصلاحية عند الموافقة", `<select class="f" id="ar-role"><option value="editor" selected>محرر، يضيف ويعدّل</option><option value="viewer">مشاهد، عرض فقط</option><option value="admin">مدير</option></select>`)}
    <span class="hint">كلمة المرور اختارها صاحب الطلب ومحفوظة مشفّرة، لا يطّلع عليها أحد.</span>`}`,
    r.status === "pending" ? `<button class="btn btn-ok" data-arok="${r.id}">موافق</button><button class="btn btn-ghost bad-t" data-arno="${r.id}">غير موافق</button><button class="btn btn-ghost" data-close>لاحقًا</button>` : `<button class="btn btn-ghost" data-close>إغلاق</button>`);
  if (r && arDaw(r)) { const d = deptOfTitle(r.title), sel = $("#ar-dept2");
    if (sel) { [...sel.options].forEach(o => { if (o.value !== d) o.remove(); }); sel.value = d; sel.disabled = true; }
    $(".q-meta")?.insertAdjacentHTML("afterend", `<div class="check"><b>حساب لقسم التعريف بالإسلام</b><span>يُنشأ في قسمه فقط، ولا يرى بيانات قسم الجاليات.</span></div>`); }
}
async function arDecide(id, ok, btn){ const shut = drawerNow();
  btn.disabled = true;
  const { data, error } = await sb.functions.invoke("manage-users", { body:{ action:ok ? "approve_request" : "reject_request", id, role:$("#ar-role")?.value || "editor" } });
  btn.disabled = false;
  if (error || data?.error) { let m = data?.error; if (!m) { try { m = (await error.context.json()).error; } catch (_) { m = "تعذّر التنفيذ"; } } return toast(m); }
  const r = S.acctReqs.find(x => x.id === id); if (r) r.status = ok ? "approved" : "rejected";
  const dept = $("#ar-dept2")?.value;
  if (ok && r && dept) { const { data:pr } = await sb.from("profiles").select("id").eq("username", r.username.toLowerCase()).maybeSingle();
    const e2 = pr ? (await sb.rpc("set_user_dept", { p_uid:pr.id, p_dept:dept })).error : { message:"لم يُعثر على الحساب" };
    if (e2) toast("أُنشئ الحساب، لكن تعذّر تحديد قسمه: " + e2.message + "، حدّده من «أقسام الإدارة»"); }
  shut(); toast(ok ? "أُنشئ الحساب ✓، يقدر صاحبه يدخل الآن" : "رُفض الطلب"); if (/مسبقًا/.test("")) {}; if (ok) loadProfiles?.(); render();
}
let arCh = null;
hookOn("authReady", () => { if (!isOwner()) return; loadAcctReqs().then(() => { if ($("#drawer").hidden && ["users", "home"].includes(S.view)) render(); });
  if (arCh) sb.removeChannel(arCh); arCh = sb.channel("acr").on("postgres_changes", { event:"*", schema:"public", table:"account_requests" }, () => loadAcctReqs().then(() => { if ($("#drawer").hidden && ["users", "home"].includes(S.view)) render(); })).subscribe(); }, "add23:_boot9a");

hookOn("priorities", P0 => { const P = P0; const n = isOwner() ? arPending().length : 0; if (n) P.push({ w:97, k:"gold", t:`${arCount(n, "طلب", { tail:"إنشاء حساب" })} بانتظار موافقتك`, s:arPending().map(r => r.name).join("، "), act:{ go:"users", l:"مراجعة" } });
  const F = S.auth.owner ? S.pwReqs : []; if (F.length) P.push({ w:98, k:"gold", t:`${arCount(F.length, "طلب", { tail:"كلمة مرور جديدة" })} بانتظار موافقتك`, s:F.map(r => r.name).join("، "), act:{ go:"users", l:"مراجعة" } }); return P.sort((a, b) => b.w - a.w); }, "add23:_prio23");
linkOn("acctreq", id => loadAcctReqs().then(() => { if (S.view !== "users") go("users"); arView(id); }));

/* ---------- password change: confirm the current password first ---------- */
function passForm0(){
  S.form = { kind:"pass2" };
  openDrawer("تغيير كلمة المرور", `${fld("pw-old", "كلمة المرور الحالية", `<input class="f" id="pw-old" type="password" dir="ltr" autocomplete="current-password">`)}
    ${fld("pw-new", "كلمة المرور الجديدة", `<input class="f" id="pw-new" type="password" dir="ltr" autocomplete="new-password" placeholder="${PW_HINT}" minlength="${PW_MIN}">`)}
    ${fld("pw-new2", "أعد كتابة الجديدة", `<input class="f" id="pw-new2" type="password" dir="ltr" autocomplete="new-password">`)}
    <label class="pw-show"><input type="checkbox" id="pw-show"> إظهار كلمات المرور</label><div class="pw-meter" id="pw-meter"><i></i></div><span class="hint" id="pw-hint">${PW_HINT}، ويُفضّل مزج الأرقام بالحروف.</span>`,
    `<button class="btn btn-primary" data-pwsave>تغيير كلمة المرور</button><button class="btn btn-ghost" data-close>إلغاء</button>`);
}
async function pwSave(btn){ const shut = drawerNow();
  const o = $("#pw-old").value, a = $("#pw-new").value, b = $("#pw-new2").value;
  if (!o) return toast("اكتب كلمة المرور الحالية"); if (pwWeak(a)) return toast(`الجديدة ${PW_HINT}`); if (a !== b) return toast("الكلمتان الجديدتان غير متطابقتين"); if (a === o) return toast("الجديدة مثل الحالية");
  btn.disabled = true;
  if (await pwLeaked(a)) { btn.disabled = false; return toast(PW_LEAKED); }
  const { error:e1 } = await sb.auth.signInWithPassword({ email:`${S.me.username}@${DOMAIN}`, password:o });
  if (e1) { btn.disabled = false; return toast(/invalid/i.test(e1.message) ? "كلمة المرور الحالية غير صحيحة" : authMsg(e1)); }
  const { error } = await sb.auth.updateUser({ password:a }); btn.disabled = false;
  if (error) return toast(authMsg(error, "تعذّر التغيير"));
  shut(); toast("تغيّرت كلمة المرور ✓");
}
hookOn("palAll", A0 => { const A = A0; A.unshift({ g:"إجراءات", t:"تغيير كلمة المرور", s:"", ic:"i-lock", run:passForm, txt:"تغيير كلمة المرور باسورد" }); return A; }, "add23:_palAll23");

document.addEventListener("input", ev => { if (ev.target.id !== "pw-new") return; const v = ev.target.value; const s = (v.length >= 8) + /\d/.test(v) + /[a-zA-Z]/.test(v) + /[^a-zA-Z0-9]/.test(v) + (v.length >= 12);
  const m = $("#pw-meter i"); if (m) { m.style.width = (s * 20) + "%"; m.style.background = s < 2 ? "var(--bad)" : s < 4 ? "var(--warn)" : "var(--ok)"; } const h = $("#pw-hint"); if (h) h.textContent = s < 2 ? "ضعيفة" : s < 4 ? "متوسطة" : "قوية ✓"; });
document.addEventListener("change", ev => { if (ev.target.id === "pw-show") document.querySelectorAll("#pw-old,#pw-new,#pw-new2").forEach(i => i.type = ev.target.checked ? "text" : "password"); });
document.addEventListener("click", ev => { const t = ev.target.closest("button"); if (!t) return; const D = t.dataset;
  if (D.arnew !== undefined) return arForm(); if (D.arback !== undefined) return arBack(); if (D.arclear !== undefined) { arSet(null); return $("#ar-st")?.remove(); }
  if (D.arview) return arView(D.arview); if (D.arok) return arDecide(D.arok, true, t); if (D.arno) { if (D.sure !== "1") { D.sure = "1"; t.textContent = "اضغط مرة أخرى للتأكيد"; return; } return arDecide(D.arno, false, t); }
  if (D.pwsave !== undefined) return pwSave(t);
});
// show the request link / status whenever the login screen is shown
if (!$("#login")?.hidden) arStatusLine();
const mp = $("#mypass"); if (mp) mp.textContent = "تغيير كلمة المرور";
document.addEventListener("click", e => { if (e.target.closest("#mypass")) { e.stopImmediatePropagation(); e.preventDefault(); passForm(); } }, true);

/* «نسيت كلمة المرور» (أمر يوسف 28/12/2026): الموظف يختار كلمته الجديدة بنفسه، وتعمل بعد موافقة مالك النظام */
const PWK = "enjaz-pw-req";
const pwfGet = () => { try { return JSON.parse(localStorage.getItem(PWK) || "null"); } catch (_) { return null; } };
const pwfSet = v => { try { v ? localStorage.setItem(PWK, JSON.stringify(v)) : localStorage.removeItem(PWK); } catch (_) { /* التخزين المحلي غير متاح: الطلب محفوظ في الخادم */ } };
function pwfForm(){
  const card = $("#login .login-card"); if (!card || $("#pwf-form")) return; arHide();
  card.insertAdjacentHTML("beforeend", `<form class="lg-form" id="pwf-form" novalidate>
    <h2 class="ar-h">نسيت كلمة المرور</h2><p class="ar-s">اختر كلمة مرور جديدة. تعمل بعد موافقة مدير النظام، ولا تحتاج حسابًا جديدًا.</p>
    <div class="fld"><label for="pwf-user">اسم المستخدم (إن نسيته فاتركه فارغًا)</label><input class="f" id="pwf-user" dir="ltr" autocapitalize="none" spellcheck="false" autocomplete="username"></div>
    <div class="fld"><label for="pwf-phone">رقم هاتفك المسجل</label><input class="f" id="pwf-phone" inputmode="tel" autocomplete="tel" dir="ltr"></div>
    <div class="fld"><label for="pwf-pass">كلمة المرور الجديدة</label><input class="f" id="pwf-pass" type="password" dir="ltr" autocomplete="new-password" placeholder="${PW_HINT}" minlength="${PW_MIN}"></div>
    <div class="fld"><label for="pwf-pass2">أعد كلمة المرور</label><input class="f" id="pwf-pass2" type="password" dir="ltr" autocomplete="new-password"></div>
    <p class="err" id="pwf-err" hidden></p>
    <button class="btn btn-primary btn-lg" type="submit" id="pwf-go">إرسال الطلب</button><button type="button" class="lnk" data-arback>رجوع لتسجيل الدخول</button></form>`);
  const u = $("#pwf-user"); u.value = $("#lg-user").value.trim(); (u.value ? $("#pwf-phone") : u).focus();
}
document.addEventListener("click", ev => { if (!ev.target.closest("[data-forgot]")) return; ev.preventDefault(); pwfForm(); });
document.addEventListener("submit", async ev => {
  if (ev.target.id !== "pwf-form") return; ev.preventDefault();
  const pwfErr = m => { const e = $("#pwf-err"); if (e) { e.textContent = m; e.hidden = !m; } }, a = $("#pwf-pass").value, ph = $("#pwf-phone").value.trim(), un = $("#pwf-user").value.trim().toLowerCase(), b = $("#pwf-go"); pwfErr("");
  if (digits(ph).replace(/\D/g, "").length < 8) return pwfErr("اكتب رقم هاتفك كاملًا");
  if (pwWeak(a)) return pwfErr(`كلمة المرور ${PW_HINT}`); if (a !== $("#pwf-pass2").value) return pwfErr("كلمتا المرور غير متطابقتين");
  const idle = () => { b.disabled = false; b.textContent = "إرسال الطلب"; }; b.disabled = true; b.textContent = "جارٍ الإرسال…";
  if (await pwLeaked(a)) { idle(); return pwfErr(PW_LEAKED); }
  const { data, error } = await sb.rpc("staff_pw_forgot", { p_username:un, p_phone:ph, p_password:a, p_prev:pwfGet()?.id || null }); idle();
  if (error) return pwfErr(/fetch|network/i.test(error.message) ? "لا يوجد اتصال بالإنترنت" : authMsg(error, error.message));
  pwfSet({ id:data.id, code:data.code, at:Date.now() }); arSet(null); if ($("#pwf-form")) arBack();
});
async function pwfLine(){
  const r = pwfGet(); if (!r) return; const { data, error } = await sb.rpc("staff_pw_status", { p_id:r.id }); if (error) return logErr("add23:pwf", error);
  const st = data?.st === "pending" && Date.now() - r.at > 2 * 864e5 ? "expired" : data?.st;
  const m = { pending:["warn", `رمز طلبك ${r.code}. أرسله لمدير النظام ليوافق على كلمة المرور الجديدة. إن قال إن الطلب لم يصله فتأكد من اسم المستخدم ورقم الهاتف وأعد الإرسال`], approved:["ok", `تمت الموافقة ✓، ادخل باسم المستخدم «${data?.u}» وكلمة المرور الجديدة`], rejected:["bad", "لم تتم الموافقة على كلمة المرور الجديدة. راجع مدير النظام"], expired:["bad", "انتهى طلب كلمة المرور الجديدة. أعد إرساله من «نسيت كلمة المرور؟»"] }[st];
  $("#pwf-st")?.remove(); if (!m || $("#ar-form,#pwf-form")) return;
  lgFine()?.insertAdjacentHTML("beforebegin", `<div class="ar-st ${esc(m[0])}" id="pwf-st" role="status">${esc(m[1])} <button type="button" class="lnk" data-pwfclear>إخفاء</button></div>`);
  if (data.st === "approved") $("#lg-user").value = data.u;
}
/* جانب المالك */
async function pwfLoad(){ if (!S.auth.owner) return; const { data, error } = await sb.rpc("staff_pw_list"); if (error) return logErr("add23:pwfLoad", error); if (Array.isArray(data)) S.pwReqs = data; }
const pwfPhone = r => r.phone_ok === true ? "الهاتف مطابق للمسجل" : r.phone_ok === false ? "الهاتف يخالف المسجل" : "لا هاتف مسجل للمقارنة";
function pwfPanel(){ const L = S.pwReqs; if (!S.auth.owner || !L.length) return "";
  return `<div class="panel ar-panel"><div class="panel-h"><h3>نسوا كلمة المرور وينتظرون موافقتك</h3><span class="chip gold">${L.length}</span></div><div class="panel-b wq-list">${L.map(r => `<button type="button" class="wq-i" data-pwfview="${esc(r.id)}"><span class="wa-av">${esc(r.name.trim().charAt(0))}</span><span class="wq-t"><b>${esc(r.name)}</b><span class="s" dir="ltr">${esc(r.username)} · ${esc(r.phone)}</span></span><span class="wq-m"><span class="s">${esc(pwfPhone(r))}</span><span class="s">رمز ${esc(r.code)} · ${ago(r.at)}</span></span></button>`).join("")}</div></div>`; }
function pwfView(id){
  const r = S.pwReqs.find(x => x.id === id); if (!r) { go("users"); return toast("انتهى الطلب أو تم البت فيه"); }
  S.form = { kind:"pwreset", id };
  openDrawer("كلمة مرور جديدة", `<div class="q-meta"><b>${esc(r.name)}</b><span class="s">${esc(r.title || "")}</span><span class="s" dir="ltr">${esc(r.username)} · ${esc(r.phone)}</span><span class="s">أُرسل ${ago(r.at)}</span></div>
    <div class="check warn"><b>رمز الطلب <bdi>${esc(r.code)}</bdi></b><span>اطلب الرمز من صاحب الحساب، ولا توافق إلا إذا كان الرمز نفسه.${S.pwReqs.filter(x => x.username === r.username).length > 1 ? " وصل أكثر من طلب لهذا الحساب، فاختر صاحب الرمز الصحيح." : ""}</span></div>
    <div class="check ${r.phone_ok === true ? "ok" : "warn"}"><b>${esc(pwfPhone(r))}</b><span>${r.phone_ok === false ? "قد يكون الطلب من شخص آخر." : r.phone_ok ? "" : "الرمز وحده يثبت صاحب الطلب."}</span></div>
    <span class="hint">الكلمة اختارها صاحب الطلب ومحفوظة مشفّرة، لا يطّلع عليها أحد. بعد الموافقة يخرج حسابه من الأجهزة الأخرى.</span>`,
    `<button class="btn btn-ok" data-pwfok="${esc(r.id)}">موافق</button><button class="btn btn-ghost bad-t" data-pwfno="${esc(r.id)}">غير موافق</button><button class="btn btn-ghost" data-close>لاحقًا</button>`);
}
async function pwfDecide(id, ok, btn){ const shut = drawerNow(); btn.disabled = true;
  const { error } = await sb.rpc("staff_pw_decide", { p_id:id, p_ok:ok }); btn.disabled = false;
  if (error) return toast(authMsg(error, error.message));
  await pwfLoad(); shut(); toast(ok ? "عُيّنت كلمة المرور الجديدة ✓، يقدر صاحب الحساب يدخل الآن" : "رُفض الطلب"); render(); }
document.addEventListener("click", ev => { const t = ev.target.closest("button"); if (!t) return; const D = t.dataset;
  if (D.pwfclear !== undefined) { pwfSet(null); $("#pwf-st")?.remove(); } else if (D.pwfview) pwfView(D.pwfview); else if (D.pwfok) pwfDecide(D.pwfok, true, t); else if (D.pwfno) pwfDecide(D.pwfno, false, t); });
const pwfSync = () => pwfLoad().then(() => { if (S.pwReqs.length && $("#drawer").hidden && ["users", "home"].includes(S.view)) render(); });
hookOn("authReady", () => { if (S.auth.owner) pwfSync(); }, "add23:pwf");
linkOn("pwreset", id => pwfLoad().then(() => { if (S.view !== "users") go("users"); pwfView(id); }));
