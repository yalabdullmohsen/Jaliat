/* ================= v825 (أمر يوسف 29/12/2026): «حسابات البوابة» =================
   صفحة واحدة في القائمة الجانبية لكل حسابات البوابة: المنسق ونائبه والخطيب والمحاضر والمسجّل، والموقوف منها أيضًا.
   كل موظف محرر في القسم يعدّل ويوقف ويعيد التفعيل ويعيّن رمزًا سريًا. الشرط والسجل في القاعدة (staff_account_save). */
TITLES.accounts = "حسابات البوابة";
S.accs = null;
const acLoad = async () => { const now = latest("accs"), { data, error } = await sb.rpc("staff_accounts"); if (!now()) return; if (error) { S.accErr = 1; if (!S.accs) logErr("add466:load", error); } else { S.accErr = 0; S.accs = data || S.accs || []; } if (S.view === "accounts" && $("#drawer").hidden) render(); };
const AC_F = [["", "كل الحسابات", a => a.active], ["co", "المنسقون", a => a.active && a.role === "منسق"], ["dep", "النواب", a => a.active && a.role === "نائب"], ["kh", "الخطباء والمحاضرون", a => a.active && a.role === "شيخ"], ["rec", "مسجّلو الخطب", a => a.active && a.role === "مسجّل"],
  ["new", "لم يفعّلوا", a => a.active && !a.ready], ["off", "الموقوفة", a => !a.active]];
const acWho = a => a.role === "شيخ" ? (a.mosques ? "خطيب" : "محاضر") : PF_ROLE[a.role] || a.role, acEdit = () => !!S.canWrite;
const acState = a => !a.active ? ["bad", "موقوف"] : a.stop ? ["bad", "المنسق موقوف"] : !a.ready ? ["warn", "لم يفعّل حسابه"] : a.last ? ["ok", "آخر دخول " + fmt(kwIso(a.last))] : ["", "لم يدخل بعد"];
function acRow(a){ const [c, t] = acState(a);
  return `<div class="pv-r pv-acc"><div class="pv-n"><b>${esc(a.name || "بلا اسم")}</b><span>${esc([acWho(a), a.comm].filter(Boolean).join(" · "))}${a.by ? ` · أضافه ${esc(a.by)}` : ""}</span>${a.mosques ? `<span>${esc(a.mosques.map(m => "مسجد " + lt339Mos(m)).join("، "))}</span>` : ""}<span dir="ltr" class="s">${esc([a.phone, a.civil].filter(Boolean).join(" · "))}</span></div>
    <span class="chip ${esc(c)}">${esc(t)}</span><div class="pv-b"><button type="button" class="btn btn-ghost" data-acopen="${esc(a.id)}">${acEdit() ? "فتح وتعديل" : "فتح"}</button>${a.phone ? `<button type="button" class="btn btn-ghost" data-acwa="${esc(a.id)}" title="واتساب" aria-label="${esc("واتساب " + (a.name || ""))}">${icon("i-wa")}</button>` : ""}</div></div>`; }
function vAccounts(){ if (!S.accs) return S.accErr ? `<div class="check warn"><b>تعذّر تحميل الحسابات</b><button type="button" class="btn" data-acretry>إعادة المحاولة</button></div>` : `<div class="empty">جارٍ التحميل…</div>`;
  const cur = AC_F.find(x => x[0] === (S.f.acf || "")) || AC_F[0], L = S.accs.filter(cur[2]);
  return `<div class="pv-bar"><div class="pv-tabs" role="group" aria-label="نوع الحساب">${AC_F.map(([k, t, f]) => { const n = S.accs.filter(f).length; return !n && k ? "" : `<button type="button" class="${k === cur[0] ? "on" : ""}" aria-pressed="${esc(String(k === cur[0]))}" data-avst="acf:${esc(k)}">${esc(t)} <span class="num">${esc(String(n))}</span></button>`; }).join("")}</div>
    <input type="search" class="f pv-q" id="pv-q" value="${esc(pvQ())}" placeholder="ابحث بالاسم أو الجالية أو المسجد أو الهاتف" aria-label="بحث" autocomplete="off"></div>
    ${S.accErr ? `<div class="check warn"><span>القائمة من آخر تحميل، وتعذّر تحديثها.</span><button type="button" class="btn" data-acretry>إعادة المحاولة</button></div>` : ""}
    ${L.length ? `<div class="pv-list">${L.map(acRow).join("")}</div>` : `<div class="empty">لا حسابات هنا.</div>`}`; }
/* أقسام النساء بلا حسابات بوابة: لا صفحة ولا زر ولا بند بحث */
const acHas = () => !dpOnly() && !womenOnly() && !dawwOn();
pageOn("accounts", { when:acHas, ready:true, draw:() => vAccounts() });
hookOn("afterRender:chain", v => { if (!acHas()) return document.querySelectorAll('[data-nav="accounts"]').forEach(b => b.remove()); if (v === "accounts" && !S.accs && !S.accErr) acLoad(); }, "add466:load");
hookOn("go:done", () => { if (S.view === "accounts" && S.accs) acLoad(); }, "add466:fresh");
/* فتح الحسابات من البحث العام وصفحة الشخص، مبحوثًا فيها باسمه */
const acGo = q => { S.f.pvq = q || ""; S.f.pvOf = "accounts"; S.f.acf = ""; go("accounts"); render(); };
const acFind = id => (S.accs || []).find(a => a.id === id);
/* v831: آخر حساب ضُغط هو الذي يُفتح، ولا يحل محل نموذج فتحه الموظف أثناء القراءة */
let acN = 0;
async function acOpen(id){ const a = acFind(id), n = ++acN, w = DRWN; if (!a) return; let x = { ...a, civil:"" };
  if (acEdit()) { const { data, error } = await sb.rpc("staff_account_get", { p_id:id }); if (n !== acN || w !== DRWN) return; if (error) return writeFail(error); x = data; }
  const F = S.form = { kind:"pacc", id, was:x }, rec = a.role === "مسجّل", off = acEdit() ? "" : " disabled", comms = [...new Set([x.comm, ...(S.portal || []).filter(p => p.active).map(p => p.comm)])].filter(Boolean).sort((p, q) => p.localeCompare(q, "ar"));
  openDrawer(acEdit() ? "تعديل الحساب" : "الحساب", `<div class="check"><b>${esc(a.name || "")}</b><span>${esc(acWho(a))} · ${esc(acState(a)[1])}${a.at ? ` · أُنشئ ${fmt(kwIso(a.at))}` : ""}</span>${a.mosques ? `<span>${esc(a.mosques.map(m => "مسجد " + lt339Mos(m)).join("، "))}</span>` : ""}</div>
    ${fld("ac-name", "الاسم", `<input class="f" id="ac-name" maxlength="80" value="${esc(x.name)}"${esc(off)}>`)}
    <div class="g2">${fld("ac-phone", "الهاتف", `<input class="f num" id="ac-phone" dir="ltr" inputmode="numeric" maxlength="16" value="${esc(x.phone)}"${esc(off)}>`)}${rec ? "" : fld("ac-civil", "الرقم المدني", `<input class="f num" id="ac-civil" dir="ltr" inputmode="numeric" maxlength="12" value="${esc(x.civil)}"${acEdit() ? "" : ` placeholder="${esc(a.civil)}"`}${esc(off)}>`, acEdit() ? "به يدخل البوابة" : "")}</div>
    <div class="g2">${rec ? "" : fld("ac-role", "الصفة", `<select class="f" id="ac-role"${esc(off)}>${["منسق", "نائب", "شيخ"].map(r => `<option value="${esc(r)}"${r === x.role ? " selected" : ""}>${PF_ROLE[r]}</option>`).join("")}</select>`)}${fld("ac-comm", "الجالية", `<select class="f" id="ac-comm"${esc(off)}>${comms.map(c => `<option${c === x.comm ? " selected" : ""}>${esc(c)}</option>`).join("")}</select>`)}</div>
    <p class="s">تعديل الاسم أو الهاتف أو الرقم المدني يصل إلى كشف الخطباء وقائمة المنسقين أيضًا.</p>
    <div class="br-acts">${a.active ? `<button type="button" class="btn" data-pacts="${esc(id)}">نشاطاته</button>${acEdit() ? `<button type="button" class="btn" data-papin="${esc(id)}">رمز سري جديد</button>` : ""}` : ""}${acEdit() ? `<button type="button" class="btn btn-ghost${a.active ? " bad-t" : ""}" data-acon="${a.active ? 0 : 1}">${a.active ? "إيقاف الحساب" : "إعادة التفعيل"}</button>` : ""}</div>`,
    `${acEdit() ? `<button type="button" class="btn btn-primary" data-acsave>حفظ</button>` : ""}<button type="button" class="btn btn-ghost" data-close>إغلاق</button>`); S.form = F; }
/* يُرسل ما تغيّر وحده ومعه قيمته السابقة: لا يُكتب فوق تعديل موظف آخر */
async function acSend(F, p, done){ return saveOnce(F, async () => { const { error } = await sb.rpc("staff_account_save", { p_id:F.id, p }); if (error) return /[\u0600-\u06FF]/.test(error.message || "") ? toast(error.message) : writeFail(error);
  closeForm(F); toast(done); await Promise.all([acLoad(), paLoad()]); }); }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-acopen],[data-acwa],[data-acsave],[data-acon],[data-acretry]"); if (!t) return; const D = t.dataset, F = S.form;
  if (D.acopen) return acOpen(D.acopen); if (D.acwa) { const a = acFind(D.acwa); return a && waOpen(a.phone, `${waTo(a.name)}\n`); }
  if (D.acretry !== undefined) { S.accErr = 0; return acLoad(); } if (F?.kind !== "pacc") return;
  if (D.acon !== undefined) { if (D.sure !== "1") { D.sure = "1"; t.textContent = D.acon === "1" ? "تأكيد إعادة التفعيل" : "تأكيد الإيقاف"; return; }
    return acSend(F, { active:{ was:F.was.active, now:D.acon === "1" } }, D.acon === "1" ? "أُعيد تفعيل الحساب" : "أُوقف الحساب"); }
  const p = {}; for (const k of ["name", "phone", "civil", "role", "comm"]) { const el = $("#ac-" + k); if (!el) continue; const v = ["phone", "civil"].includes(k) ? digits(el.value).replace(/\D/g, "") : el.value.replace(/\s+/g, " ").trim(), w = F.was[k] || ""; if (v !== (["phone", "civil"].includes(k) ? w.replace(/\D/g, "") : w)) p[k] = { was:w, now:v }; }
  if (!Object.keys(p).length) return toast("لم يتغير شيء");
  if (p.phone && !/^[24569]\d{7}$/.test(p.phone.now)) { $("#ac-phone").focus(); return toast("رقم الهاتف الكويتي 8 أرقام"); } if (p.civil && !/^\d{12}$/.test(p.civil.now)) { $("#ac-civil").focus(); return toast("الرقم المدني 12 رقمًا"); }
  if ((p.civil || p.role || p.comm) && D.sure !== "1") { D.sure = "1"; t.textContent = "تأكيد الحفظ"; return toast("هذا التعديل يغيّر دخوله أو ما يراه في البوابة. اضغط «تأكيد الحفظ»"); }
  acSend(F, p, "حُفظ التعديل"); });
hookOn("palAll", A => { if (acHas()) A.unshift({ g:"إجراءات", t:"حسابات البوابة", s:"", ic:"i-users", run:() => go("accounts"), txt:"حسابات المنسقين النواب الخطباء حساب رمز سري" }); return A; }, "add466:pal");
