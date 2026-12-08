/* ================= v204 (JL-IBAN، طلب يوسف 08/12/2026): «بحثت عن محفوظ الرحمن في الآيبان لم أجده».
   السبب الجذري: البحث الوحيد عن الآيبان كان في «كشوف البنوك المعتمدة» وهو يبحث في الكشوف المعتمدة فقط (reward_history)،
   أما سجل الآيبان نفسه (khatib_bank) فلم تكن له صفحة، فكل خطيب جديد أو لم يُعتمد له كشف بعد لا يظهر في البحث.
   الحل العام:
   1) تبويب «سجل الآيبان» في صفحة المكافآت: كل آيبانات الخطباء (أساسي واحتياط) مع مساجدهم، وبحث بالاسم أو الرقم المدني أو الآيبان أو المسجد،
      ويظهر فيه أيضًا كل خطيب في قائمة خطب الجمعة بلا آيبان، مع إضافة وتعديل للمحررين.
   2) البحث في «كشوف البنوك المعتمدة» إذا لم يجد في الكشف يعرض نتائج سجل الآيبان تحته مباشرة. */
const IB = { q:"" };
function ibKhMap(){ const M = new Map(); for (const [id, k] of (S.khatibs || new Map())) {
  for (const [who, cidF, nameF, phF] of [["pri", "pid", "pri", "pph"], ["bak", "bid", "bak", "bph"]]) { const cid = String(k[cidF] || "").trim(); if (!/^\d{6,}$/.test(cid)) continue;
    if (!M.has(cid)) M.set(cid, { name:k[nameF] || "", phone:k[phF] || "", roles:[] }); M.get(cid).roles.push({ id, who, mosque:k.mosque || "", comm:k.comm || k.label || "", n:k.n }); } }
  return M; }
function ibRows(){ const K = ibKhMap(), out = [];
  for (const [cid, b] of RH.kb) out.push({ cid, name:b.name || K.get(cid)?.name || "", iban:b.iban || "", bank:b.bank || "", issue:b.issue || "", roles:K.get(cid)?.roles || [], has:true });
  for (const [cid, k] of K) if (!RH.kb.has(cid)) out.push({ cid, name:k.name, iban:"", bank:"", issue:"", roles:k.roles, has:false });
  return out; }
function ibMatch(L, q){ q = nkey(q); return !q ? L : L.filter(r => nkey([r.name, r.cid, r.iban, r.bank, ...r.roles.map(x => x.mosque + " " + x.comm)].join(" ")).includes(q)); }
function ibTable(L){ return `<div class="table-wrap"><table class="stbl rh-t"><thead><tr><th>م</th><th>اسم الخطيب</th><th>آيبان</th><th>الرقم المدني</th><th>البنك</th><th>المسجد</th></tr></thead><tbody>
  ${L.map((r, i) => `<tr><td class="n">${i + 1}</td><td class="nm">${S.canWrite ? `<button type="button" class="lnk" data-ibed="${esc(r.cid)}">${esc(r.name || "—")}</button>` : esc(r.name || "—")}</td>
    <td class="num iban${r.iban && ibanOk(r.iban) ? "" : " bad-i"}" dir="ltr">${r.iban ? esc(r.iban) : `<span class="chip warn">بلا آيبان</span>`}${r.issue ? `<br><span class="s">${esc(r.issue)}</span>` : ""}</td>
    <td class="num">${esc(r.cid)}</td><td>${esc(r.bank || "—")}</td>
    <td>${r.roles.length ? r.roles.map(x => `${esc(x.mosque)} <span class="chip">${x.who === "pri" ? "أساسي" : "احتياط"}</span>`).join("<br>") : `<span class="s">ليس في قائمة الخطب حاليًا</span>`}</td></tr>`).join("")}
  </tbody></table></div>`; }
function vIbanReg(){
  if (!RH.loaded) { rhLoad().then(() => S.view === "rewards" && render()); return `<div class="loading">جارٍ التحميل…</div>`; }
  const all = ibRows(), L = ibMatch(all, IB.q).sort((a, b) => (a.has - b.has) || a.name.localeCompare(b.name, "ar")), miss = all.filter(r => !r.has && r.roles.length).length, bad = all.filter(r => r.has && !ibanOk(r.iban)).length;
  return `<div class="toolbar"><div class="search"><svg><use href="#i-search"/></svg><input class="f" id="ibq" placeholder="ابحث بالاسم أو الرقم المدني أو الآيبان أو المسجد…" value="${esc(IB.q)}"></div>
    ${S.canWrite ? `<button class="btn btn-primary" type="button" data-ibed="">${icon("i-plus")} إضافة آيبان</button>` : ""}<span class="count">${L.length} من ${all.length}</span></div>
    ${miss ? `<div class="check warn"><b>${miss} خطيب في قائمة الخطب بلا آيبان</b><span>تظهر أولًا في الجدول، اضغط الاسم لإضافة الآيبان.</span></div>` : ""}
    ${bad ? `<div class="check warn"><b>${bad} آيبان يحتاج تحقق</b><span>الآيبان الكويتي 30 خانة ورقمه التحققي صحيح؛ المظلل بالأصفر فيه خطأ.</span></div>` : ""}
    <div class="panel">${L.length ? ibTable(L) : `<div class="empty">لا نتيجة لهذا البحث</div>`}</div>`; }
function ibForm(cid){ const r = ibRows().find(x => x.cid === cid) || { cid:"", name:"", iban:"", bank:"", issue:"" };
  openDrawer(cid ? "تعديل آيبان " + esc(r.name) : "إضافة آيبان خطيب", `
    ${fld("ib-cid", "الرقم المدني", `<input class="f num" id="ib-cid" inputmode="numeric" value="${esc(r.cid)}" ${cid ? "readonly" : ""}>`)}
    ${fld("ib-name", "الاسم", `<input class="f" id="ib-name" value="${esc(r.name)}">`)}
    ${fld("ib-iban", "الآيبان", `<input class="f num" id="ib-iban" dir="ltr" placeholder="KW.." value="${esc(r.iban)}">`, "30 خانة تبدأ بـ KW")}
    ${fld("ib-bank", "البنك", `<select class="f" id="ib-bank"><option value="">اختر</option>${[...new Set([...BANK_ORD, r.bank].filter(Boolean))].map(b => `<option${b === r.bank ? " selected" : ""}>${esc(b)}</option>`).join("")}</select>`)}
    ${fld("ib-issue", "ملاحظة (اختياري)", `<input class="f" id="ib-issue" value="${esc(r.issue)}">`)}`,
    `<button class="btn btn-primary" data-ibsave>حفظ</button><button class="btn btn-ghost" data-close>إلغاء</button>`); }
async function ibSave(){ const cid = $("#ib-cid").value.replace(/\D/g, ""), iban = $("#ib-iban").value.replace(/\s/g, "").toUpperCase(), name = $("#ib-name").value.trim(), bank = $("#ib-bank").value;
  if (!/^\d{12}$/.test(cid)) return toast("الرقم المدني 12 رقمًا");
  if (!name) return toast("اكتب الاسم");
  if (!ibanOk(iban)) return toast("الآيبان غير صحيح، تأكد من الخانات الثلاثين");
  const { error } = await sb.from("khatib_bank").upsert({ cid, name, iban, bank:bank || null, issue:$("#ib-issue").value.trim() || null }, { onConflict:"cid" });
  if (error) return writeFail(error);
  await rhLoad(); closeDrawer?.(); render(); toast("حُفظ الآيبان ✓"); }

const _vRewards204 = vRewards;
vRewards = function(){ let h = _vRewards204();
  const btn = `<button type="button" data-srtab="iban" aria-pressed="${SR.tab === "iban"}">سجل الآيبان</button>`;
  if (!h.includes('data-srtab="iban"')) h = h.replace(/(<div class="seg" style="flex:none">[\s\S]*?)(<\/div>)/, `$1${btn}$2`);
  if (SR.tab === "iban") { const seg = (h.match(/<div class="seg" style="flex:none">[\s\S]*?<\/div>/) || [""])[0]; return `<div class="toolbar sr-bar">${seg}</div>` + vIbanReg(); }
  return h; };
/* البحث في الكشوف المعتمدة: إن لم يجد، يعرض من سجل الآيبان */
const _vRewardHist204 = vRewardHist;
vRewardHist = function(){ let h = _vRewardHist204(); if (!RH.loaded || !RH.q.trim()) return h;
  const inSheet = RH.rows.some(r => r.month === RH.m && nkey(r.name + " " + r.cid + " " + (r.iban || "")).includes(nkey(RH.q)));
  if (inSheet) return h; const L = ibMatch(ibRows(), RH.q);
  return h + `<div class="panel"><div class="check"><b>غير موجود في كشف ${monLabel(RH.m)} المعتمد${L.length ? "، ووُجد في سجل الآيبان:" : ""}</b><span>${L.length ? "الكشوف المعتمدة فيها من صُرفت لهم مكافأة ذلك الشهر فقط." : "ولا في سجل الآيبان."}</span></div>${L.length ? ibTable(L) : ""}</div>`; };

document.addEventListener("click", ev => { const t = ev.target.closest("[data-ibed],[data-ibsave]"); if (!t) return; ev.preventDefault();
  if (t.dataset.ibsave !== undefined) return ibSave(); if (!S.canWrite) return; ibForm(t.dataset.ibed); });
document.addEventListener("input", ev => { if (ev.target.id === "ibq") { IB.q = ev.target.value; const p = ev.target.selectionStart; render(); const i = $("#ibq"); if (i) { i.focus(); i.setSelectionRange(p, p); } } });
