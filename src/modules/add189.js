/* ===== «الرمز السري» لحساب في البوابة (v189، وأُعيد بناؤه في v405 بطلب يوسف 17/12/2026) =====
   الطلب لا يختفي بعد تعيين الرقم: بانتظار رقم جديد ← عُيّن ولم يُرسل ← تم الإرسال باسم الموظف ووقته (staff_portal_followup وstaff_portal_told).
   الافتراضي 6 أرقام عشوائية بزر واحد. الرقم يظهر في نافذة الإرسال وحدها ولا يُحفظ في أي مكان؛ إن أُغلقت قبل الإرسال فيُعيَّن رقم جديد.
   النمط نفسه لقرار طلب الحساب وتحديث البيانات: «أبلغ صاحبه» يبقى حتى يُعلَّم. فتح واتساب وحده لا يعلّم شيئًا. */
/*PINW>*/
/* رقم سهل التخمين: مطابقة لـ public.pa_pin_weak في القاعدة */
function pinWeak(n){ n = String(n || ""); const l = n.length; if (l < 4) return true; const st = s => [...n].every((c, i) => !i || (+c - +n[i - 1] + 10) % 10 === s); if (st(1) || st(9)) return true;
  for (let i = 1; i <= l / 2; i++) if (l % i === 0 && n === n.slice(0, i).repeat(l / i)) return true;
  return ["112233", "223344", "334455", "445566", "556677", "667788", "778899", "332211", "123321", "321123", "147258", "258369", "159753", "102030", "2580", "0852"].includes(n); }
function pinGen(){ for (;;) { const a = new Uint32Array(1); crypto.getRandomValues(a); if (a[0] >= 4294000000) continue; const n = String(a[0] % 1e6).padStart(6, "0"); if (!pinWeak(n)) return n; } }
/*<PINW*/
/* v692 (أمر يوسف 23/12/2026): صفات الحسابات خطيب ومحاضر ومنسق ونائب منسق. من في كشف الخطباء «خطيب»، وغيره «محاضر» (القيمة المحفوظة في القاعدة لا تتغير) */
const paLect = (name, civil) => [...S.khatibs.values()].some(k => [[k.pri, k.pid], [k.bak, k.bid]].some(([n, c]) => (civil && c && String(c).trim() === String(civil).trim()) || (n && name && nkey(n) === nkey(name)))) ? "خطيب" : "محاضر";
const PF_ROLE = { "منسق":"منسق", "نائب":"نائب منسق", "شيخ":"خطيب أو محاضر", "مسجّل":"مسجّل خطب ودروس" };
const PF_ST = { wait:["bad", "بانتظار رقم جديد"], set:["warn", "عُيّن الرقم ولم يُرسل"], tell:["warn", "لم يُبلَّغ صاحبه"], sent:["ok", "تم الإرسال"] };
const pfLink = x => PT_ONE() + (x.role === "مسجّل" ? "#rec" : "");
const pfMsg = (x, n) => waMsg({ t:"رمز سري جديد", who:waTo(x.who || x.name), s:"هذا رمزكم السري الجديد لبوابة إنجاز.", d:[["الرمز السري", n], ["الدخول", x.role === "مسجّل" ? "برقم الهاتف وهذا الرقم" : "بالرقم المدني وهذا الرقم"]], l:["رابط الدخول", pfLink(x)], n:"غيّروه بعد الدخول من «حسابي»، ولا تشاركوه مع أحد." });
const pfFind = (k, id) => (S.pfu || []).find(x => (x.k === "pin" ? "pin" : x.of) === k && x.id === id);
const pfBy = (l, by, at) => `<span class="s">${esc(l + (by || "") + (by && at ? "، " : ""))}${at ? `<span class="pf-t">${esc(sgDT(at))}</span>` : ""}</span>`;
function paPinBtns(){ if (S.view !== "portal") return;
  document.querySelectorAll(".pv-r [data-pacts]").forEach(b => { const r = b.closest(".pv-r"); if (!r || r.querySelector("[data-papin]")) return;
    b.insertAdjacentHTML("afterend", `<button type="button" class="btn btn-ghost" data-papin="${esc(b.dataset.pacts)}">تغيير الرمز السري</button>`); }); }
const pfWho = id => { const a = (S.pacc || []).find(x => x.id === id), p = (S.pfu || []).find(x => x.aid === id); return { aid:id, who:a?.name || p?.who || "", role:a?.role || p?.role || "", comm:a?.comm || p?.comm || "", phone:a?.phone || p?.phone || "" }; };
const pfHead = x => `<div class="check"><b>${esc(x.who)}</b><span>${esc([PF_ROLE[x.role] || x.role, x.comm].filter(Boolean).join("، "))}</span>${x.phone ? `<span>${sgNum(x.phone)}</span>` : ""}</div>`;
function paPinOpen(id){ const x = pfWho(id);
  openDrawer("رمز سري جديد", `<div class="pf" data-ppid="${esc(id)}">${pfHead(x)}
    <p>يُنشأ رقم من 6 أرقام ويُحفظ لحسابه، ثم ترسله له بواتساب برسالة جاهزة. تُغلق جلساته المفتوحة.</p>
    <button type="button" class="btn btn-primary" data-ppgen>إنشاء رقم جديد</button><p class="err" id="pp-e" hidden></p>
    <details class="sg-log"><summary>أكتب الرقم بنفسي</summary><form id="pp-f" autocomplete="off">
    ${fld("pp-1", "الرمز السري الجديد", `<input class="f" id="pp-1" type="password" inputmode="numeric" dir="ltr" maxlength="8" autocomplete="new-password" placeholder="من 4 إلى 8 أرقام">`)}
    ${fld("pp-2", "تأكيد الرمز السري", `<input class="f" id="pp-2" type="password" inputmode="numeric" dir="ltr" maxlength="8" autocomplete="new-password">`)}
    <button type="submit" class="btn">حفظ الرقم</button></form></details></div>`); }
/* نافذة الإرسال: الرقم في هذه النافذة وحدها */
function pfSendBox(x, n, req){ const b = $(".drawer-b"); if (!b) return;
  b.innerHTML = `<div class="pf" data-ppreq="${esc(req)}" data-ppid="${esc(x.aid)}">${pfHead(x)}<div class="pf-n"><span>الرمز السري الجديد</span><b class="num" dir="ltr" id="pf-num">${esc(n)}</b></div>
    <p>أرسله الآن، فلن يظهر بعد إغلاق هذه النافذة.</p>
    ${x.phone ? `<button type="button" class="btn btn-ok" data-ppwa>${icon("i-wa")} إرساله بواتساب</button>` : `<p class="err">لا يوجد رقم هاتف مسجل لهذا الحساب، انسخ الرسالة وأرسلها.</p>`}<button type="button" class="btn" data-ppcopy>نسخ الرسالة</button>
    <button type="button" class="btn nt-done" data-pftold="pin|${esc(req)}">✓ تم إرسال الرمز الجديد</button><span class="s">اضغطه بعد أن ترسل الرسالة فعلًا، فيعرف بقية الموظفين.</span></div>`; b.scrollTop = 0; }
async function ppKeep(id, n, btn){ const er = $("#pp-e"), bad = m => { if (er) { er.textContent = m; er.hidden = false; er.scrollIntoView({ block:"nearest" }); } }; btn.disabled = true;
  const { data, error } = await sb.rpc("staff_portal_set_pin", { p_id:id, p_pin:n }); btn.disabled = false; if (error) return writeFail(error); if (!data?.ok) return bad(data?.msg || "تعذّر الحفظ");
  pfSendBox(pfWho(id), n, data.req || ""); await paLoad(); if (S.view === "portal") render(); }
document.addEventListener("submit", ev => { if (ev.target.id !== "pp-f") return; ev.preventDefault();
  const p1 = digits($("#pp-1").value).trim(), p2 = digits($("#pp-2").value).trim() /* JL-DIGITS: الأرقام العربية تُقبل */, er = $("#pp-e"), bad = m => { er.textContent = m; er.hidden = false; };
  if (!/^\d{4,8}$/.test(p1)) return bad("الرمز السري من 4 إلى 8 أرقام"); if (p1 !== p2) return bad("الرقمان غير متطابقين"); if (pinWeak(p1)) return bad("هذا الرقم سهل التخمين، اختر رقمًا آخر");
  ppKeep(ev.target.closest("[data-ppid]").dataset.ppid, p1, ev.target.querySelector("[type=submit]")); });
/* بعد واتساب أو النسخ يصير «تم الإرسال» هو الخطوة الظاهرة */
const ppDone = box => { const b = box.querySelector("[data-pftold]"); b.classList.add("btn-primary"); ntShowDone(b); };
/* بطاقة الطلب في «طلبات البوابة» */
function pfCard(x){ const st = x.k === "tell" && x.stage === "sent" ? ["ok", "أُبلغ صاحبه"] : PF_ST[x.stage] || ["", x.stage], key = esc((x.k === "pin" ? "pin" : x.of) + "|" + x.id), ttl = x.k === "pin" ? (x.src === "staff" ? "تغيير رقم سري من الموظف" : "نسي الرمز السري") : x.of === "signup" ? "طلب حساب" : "تحديث بيانات";
  return `<article class="panel sg-c pf-c" id="pf-${esc(x.id)}"><header class="sg-h"><h3><bdi>${esc(x.who || "")}</bdi></h3><div class="sg-tags"><span class="chip ${st[0]}">${esc(st[1])}</span><span class="chip">${esc(ttl)}</span>${x.dec ? `<span class="chip ${x.dec === "approved" ? "ok" : "bad"}">${x.dec === "approved" ? "معتمد" : "مرفوض"}</span>` : ""}${x.of === "signup" && dupOf(x).same.length ? `<span class="chip warn">مكرر</span>` : ""}</div></header>
    <dl class="sg-d">` + sgRow("role", "الصفة", PF_ROLE[x.role] || x.role || "") + sgRow("comm", "الجالية", x.comm || "غير محددة") + sgRow("phone", "الهاتف", x.phone || "غير مسجل") + sgRow("at", x.src === "staff" ? "الوقت" : "وقت الطلب", sgDT(x.at)) + `</dl>` + (x.of === "signup" ? dupBox(x) : "")
    + (x.reason && x.dec === "rejected" ? `<p class="sg-rs"><b>السبب:</b> ${esc(x.reason)}</p>` : "") + (x.dat ? pfBy(x.k === "pin" ? "عيّن الرقم: " : "قرّره: ", x.dby, x.dat) : "") + (x.sat ? pfBy(x.k === "pin" ? "أرسل الرمز: " : "أبلغه: ", x.sby, x.sat) : "") + (x.login ? pfBy("دخل بعد التعيين: ", "", x.login) : "")
    + (x.stage === "set" ? `<p class="s">الرقم لا يُحفظ لدينا ولا يمكن عرضه. إن لم ترسله فعيّن رقمًا جديدًا.</p>` : "") + `<div class="pf-a">`
    + (x.k === "pin" ? `<button type="button" class="btn ${x.stage === "sent" ? "btn-ghost" : "btn-primary"}" data-papin="${esc(x.aid)}">${x.stage === "wait" ? "تعيين رقم جديد" : "تعيين رقم جديد وإرساله"}</button>` : "")
    + (x.stage === "set" || x.stage === "tell" ? `<button type="button" class="btn ${x.k === "tell" ? "btn-ok" : ""}" data-pfwa="${key}">${icon("i-wa")} ${x.k === "tell" ? "إبلاغه بواتساب" : "مراسلته بواتساب"}</button><button type="button" class="btn btn-ghost" data-pftold="${key}">${x.k === "pin" ? "✓ تم إرسال الرمز الجديد" : "✓ تم الإبلاغ"}</button>` : "") + `</div></article>`; }
/* حالة الإبلاغ في بطاقات القرارات السابقة نفسها (طلبات الحسابات وتحديث البيانات) */
const pfMark = (k, id) => { const x = pfFind(k, id); return !x ? "" : x.stage === "sent" ? pfBy("✓ أبلغه: ", x.sby, x.sat) : `<button type="button" class="btn btn-primary sg-tell" data-pftold="${esc(k + "|" + id)}">✓ تم الإبلاغ</button>`; };
function pfText(x){ if (x.k === "pin") return pfMsg(x, "……"); const g = x.of === "signup" ? (S.psign || []).find(y => y.id === x.id) : (S.pupd || []).find(y => y.id === x.id);
  if (g) return x.of === "signup" ? sgMsg(g) : puMsg(g, x.dec === "approved", x.reason || "");
  return waMsg({ t:"طلبكم في بوابة إنجاز", who:waTo(x.who || x.name), s:x.dec === "approved" ? "تم اعتماد طلبكم في بوابة إنجاز." : "لم يُعتمد طلبكم في بوابة إنجاز.", d:[["السبب", x.dec === "approved" ? "" : x.reason]], l:["رابط البوابة", pfLink(x)] }); }
document.addEventListener("click", async ev => { const shut = drawerNow(); const t = ev.target.closest("[data-papin],[data-ppgen],[data-ppwa],[data-ppcopy],[data-pfwa],[data-pftold],[data-pft]"); if (!t) return; const D = t.dataset, box = t.closest(".pf"), num = () => $("#pf-num")?.textContent || "";
  if (D.papin) return paPinOpen(D.papin);
  if (D.pft) { S.f.pft = D.pft; return render(); }
  if (D.ppgen !== undefined) return ppKeep(box.dataset.ppid, pinGen(), t);
  if (D.ppwa !== undefined) { const x = pfWho(box.dataset.ppid); waOpen(x.phone, pfMsg(x, num())); return ppDone(box); }
  if (D.ppcopy !== undefined) { const ok = await cpCopy(pfMsg(pfWho(box.dataset.ppid), num())); ppDone(box); return toast(ok ? "نُسخت الرسالة" : "تعذّر النسخ، انسخ الرقم بيدك"); }
  const [k, id] = (D.pfwa || D.pftold).split("|"), x = pfFind(k, id);
  if (D.pfwa) {
    if (!x) return;
    const msg = pfText(x);
    if (waNum(x.phone)) return waOpen(x.phone, msg);
    const copied = await cpCopy(msg);
    return toast(copied ? "رقم واتساب غير صالح؛ نُسخ نص الإبلاغ. بعد تبليغه، سجّل «تم الإبلاغ»." : "رقم واتساب غير صالح. راجع الرقم أو بلّغه بطريقة أخرى.");
  }
  if (!box && D.sure !== "1") { D.sure = "1"; t.textContent = "اضغط مرة ثانية للتأكيد"; return; }
  t.disabled = true; const { data, error } = await sb.rpc("staff_portal_told", { p_kind:k, p_id:id }); if (error) { t.disabled = false; return writeFail(error); }
  if (data?.ok) { if (x) x.stage = "sent"; S.pin = (S.pin || []).filter(y => !(y.id === id && y.stage)); }
  if (box) shut(); render(); toast(data?.ok ? (k === "pin" ? "✓ سُجّل إرسال الرمز الجديد باسمك" : "✓ سُجّل الإبلاغ باسمك") : data?.msg || "لم يُسجَّل"); await paLoad(); if ($("#drawer").hidden) render(); });
/* ARC-02: سجل hooks بدل الغلاف (_after189) */ hookOn("afterRender:chain", function(v){ paPinBtns(); }, "add189:ar1");
