/* ================= v204 (JL-IBAN، طلب يوسف 08/12/2026): «بحثت عن محفوظ الرحمن في الآيبان لم أجده».
   السبب الجذري: البحث الوحيد عن الآيبان كان في «كشوف البنوك المعتمدة» وهو يبحث في الكشوف المعتمدة فقط (reward_history)،
   أما سجل الآيبان نفسه (khatib_bank) فلم تكن له صفحة، فكل خطيب جديد أو لم يُعتمد له كشف بعد لا يظهر في البحث.
   الحل العام:
   1) تبويب «سجل الآيبان» في صفحة المكافآت: كل آيبانات الخطباء (أساسي واحتياط) مع مساجدهم، وبحث بالاسم أو الرقم المدني أو الآيبان أو المسجد،
      ويظهر فيه أيضًا كل خطيب في قائمة خطب الجمعة بلا آيبان، مع إضافة وتعديل للمحررين.
   2) البحث في «كشوف البنوك المعتمدة» إذا لم يجد في الكشف يعرض نتائج سجل الآيبان تحته مباشرة. */
const IB = { q:"" };
/* (طلب يوسف 08/12/2026) تعديل الآيبان لفايز ويوسف وعبدالكريم فقط: الصلاحية iban_edit في الخادم (سياسات khatib_bank)، والواجهة تتبعها */
const canIban = () => (S.perms || []).includes("iban_edit"), IB_ONLY = "تعديل الآيبان لفايز ويوسف وعبدالكريم فقط";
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
  ${L.map((r, i) => `<tr><td class="n">${i + 1}</td><td class="nm">${canIban() ? `<button type="button" class="lnk" data-ibed="${esc(r.cid)}">${esc(r.name || "—")}</button>` : esc(r.name || "—")}</td>
    <td class="num iban${r.iban && ibanOk(r.iban) ? "" : " bad-i"}" dir="ltr">${r.iban ? esc(r.iban) : `<span class="chip warn">بلا آيبان</span>`}${r.issue ? `<br><span class="s">${esc(r.issue)}</span>` : ""}</td>
    <td class="num">${esc(r.cid)}</td><td>${esc(r.bank || "—")}</td>
    <td>${r.roles.length ? r.roles.map(x => `${esc(x.mosque)} <span class="chip">${x.who === "pri" ? "أساسي" : "احتياط"}</span>`).join("<br>") : `<span class="s">ليس في قائمة الخطب حاليًا</span>`}</td></tr>`).join("")}
  </tbody></table></div>`; }
function vIbanReg(){
  if (!RH.loaded) { rhLoad().then(() => S.view === "rewards" && render()); return `<div class="loading">جارٍ التحميل…</div>`; }
  const all = ibRows(), L = ibMatch(all, IB.q).sort((a, b) => (a.has - b.has) || a.name.localeCompare(b.name, "ar")), miss = all.filter(r => !r.has && r.roles.length).length, bad = all.filter(r => r.has && !ibanOk(r.iban)).length;
  return `<div class="toolbar"><div class="search"><svg><use href="#i-search"/></svg><input class="f" id="ibq" placeholder="ابحث بالاسم أو الرقم المدني أو الآيبان أو المسجد…" value="${esc(IB.q)}"></div>
    ${canIban() ? `<button class="btn btn-primary" type="button" data-ibed="">${icon("i-plus")} إضافة آيبان</button>` : `<span class="s">${IB_ONLY}</span>`}<span class="count">${L.length} من ${all.length}</span></div>
    ${miss ? `<div class="check warn"><b>${miss} خطيب في قائمة الخطب بلا آيبان</b><span>تظهر أولًا في الجدول${canIban() ? "، اضغط الاسم لإضافة الآيبان" : ""}.</span></div>` : ""}
    ${bad ? `<div class="check warn"><b>${bad} آيبان يحتاج تحقق</b><span>الآيبان الكويتي 30 خانة ورقمه التحققي صحيح؛ المظلل بالأصفر فيه خطأ.</span></div>` : ""}
    <div class="panel">${L.length ? ibTable(L) : `<div class="empty">لا نتيجة لهذا البحث</div>`}</div>`; }
function ibForm(cid){ const r = ibRows().find(x => x.cid === cid) || { cid:"", name:"", iban:"", bank:"", issue:"" };
  openDrawer(cid ? "تعديل آيبان " + r.name : "إضافة آيبان خطيب", `
    ${fld("ib-cid", "الرقم المدني", `<input class="f num" id="ib-cid" inputmode="numeric" value="${esc(r.cid)}" ${cid ? "readonly" : ""}>`)}
    ${fld("ib-name", "الاسم", `<input class="f" id="ib-name" value="${esc(r.name)}">`)}
    ${fld("ib-iban", "الآيبان", `<input class="f num" id="ib-iban" dir="ltr" placeholder="KW.." value="${esc(r.iban)}">`, "30 خانة تبدأ بـ KW")}
    ${fld("ib-bank", "البنك", `<select class="f" id="ib-bank"><option value="">اختر</option>${[...new Set([...BANK_ORD, r.bank].filter(Boolean))].map(b => `<option${b === r.bank ? " selected" : ""}>${esc(b)}</option>`).join("")}</select>`)}
    ${fld("ib-issue", "ملاحظة (اختياري)", `<input class="f" id="ib-issue" value="${esc(r.issue)}">`)}`,
    `<button class="btn btn-primary" data-ibsave>حفظ</button><button class="btn btn-ghost" data-close>إلغاء</button>`); }
async function ibSave(){ if (!canIban()) return toast(IB_ONLY); const cid = $("#ib-cid").value.replace(/\D/g, ""), iban = $("#ib-iban").value.replace(/\s/g, "").toUpperCase(), name = $("#ib-name").value.trim(), bank = $("#ib-bank").value;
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
  if (t.dataset.ibsave !== undefined) return ibSave(); if (!canIban()) return toast(IB_ONLY); ibForm(t.dataset.ibed); });
document.addEventListener("input", ev => { if (ev.target.id === "ibq") { IB.q = ev.target.value; const p = ev.target.selectionStart; render(); const i = $("#ibq"); if (i) { i.focus(); i.setSelectionRange(p, p); } } });

/* ================= v204ب (طلب يوسف 08/12/2026): «أضف في الخطباء أيقونة تعديل بيانات المستفيد، كل شيء، حتى يسهل التعديل».
   زر في كل صف من جدول خطباء الجاليات يفتح نموذجًا واحدًا للخطيبين الأساسي والاحتياط:
   الاسم والهاتف والرقم المدني والآيبان والبنك. يحفظ في جدول الخطباء وسجل الآيبان معًا، فيظهر التعديل في كل مكان (الكشف، كشوف البنوك، سجل الآيبان). */
{ const st = document.createElement("style"); st.textContent = `.kh-ben{width:34px;height:34px;display:inline-grid;place-items:center;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--primary);cursor:pointer}
.kh-ben:hover{background:var(--primary-soft)}.kh-ben svg{width:17px;height:17px}th.kh-bh,td.kh-bc{width:44px;text-align:center}
.bn-sec{border:1px solid var(--line);border-radius:14px;padding:12px;margin-bottom:12px}.bn-sec h4{margin:0 0 8px;font-size:14px}
@media print{th.kh-bh,td.kh-bc{display:none}}`; document.head.appendChild(st); }
const _vKhatibs204 = vKhatibs;
vKhatibs = function(){ let h = _vKhatibs204(); if (!S.canWrite) return h;
  h = h.replace('<tr class="kh-h1"><th rowspan="2" class="kh-i">م</th>', '<tr class="kh-h1"><th rowspan="2" class="kh-i">م</th><th rowspan="2" class="kh-bh">تعديل</th>');
  return h.replace(/(<tr data-open="kh:([^"]+)"[^>]*><td class="n kh-i">\d+<\/td>)/g, (m, a, id) => `${a}<td class="kh-bc"><button type="button" class="kh-ben" data-khben="${id}" title="تعديل بيانات المستفيد" aria-label="تعديل بيانات المستفيد">${icon("i-users")}</button></td>`); };
async function benForm(id){ const k = S.khatibs.get(id); if (!k) return; if (!RH.loaded) await rhLoad();
  const sec = (p, t, nm, ph, ci) => { const b = RH.kb.get(String(k[ci] || "").trim()) || {};
    return `<div class="bn-sec"><h4>${t}</h4>
      ${fld(`bn-${p}n`, "الاسم", `<input class="f" id="bn-${p}n" value="${esc(k[nm] || "")}">`)}
      ${fld(`bn-${p}p`, "الهاتف", `<input class="f num" id="bn-${p}p" inputmode="tel" value="${esc(k[ph] || "")}">`)}
      ${fld(`bn-${p}c`, "الرقم المدني", `<input class="f num" id="bn-${p}c" inputmode="numeric" value="${esc(k[ci] || "")}">`)}
      ${fld(`bn-${p}i`, "الآيبان", `<input class="f num" id="bn-${p}i" dir="ltr" placeholder="KW.." value="${esc(b.iban || "")}"${canIban() ? "" : " disabled"}>`, canIban() ? "30 خانة تبدأ بـ KW" : IB_ONLY)}
      ${fld(`bn-${p}b`, "البنك", `<select class="f" id="bn-${p}b"${canIban() ? "" : " disabled"}><option value="">اختر</option>${[...new Set([...BANK_ORD, b.bank].filter(Boolean))].map(x => `<option${x === b.bank ? " selected" : ""}>${esc(x)}</option>`).join("")}</select>`)}</div>`; };
  S.form = { kind:"kh", id }; /* «kh» ليعمل زر الحذف المعتاد (doDelete) بتأكيده */
  const mos = `<div class="bn-sec"><h4>المسجد</h4>
      ${fld("bn-mq", "اسم المسجد", `<input class="f" id="bn-mq" list="bn-dl" value="${esc(k.mosque || "")}">`)}
      <div class="two">${fld("bn-ar", "المنطقة", `<input class="f" id="bn-ar" value="${esc(k.area || "")}">`)}${fld("bn-gv", "المحافظة", `<select class="f" id="bn-gv">${opts(GOVS, k.gov, "اختر")}</select>`)}</div>
      ${fld("bn-cm", "الجالية", `<select class="f" id="bn-cm">${opts([...new Set([...commNames, k.comm].filter(Boolean))], k.comm, "اختر")}</select>`)}
      ${fld("bn-nt", "ملاحظات", `<textarea class="f" id="bn-nt" rows="2">${esc(k.note || "")}</textarea>`)}
      <datalist id="bn-dl">${(S.mosques || []).map(m => `<option value="${esc(m.name)}">${esc(m.area || "")}</option>`).join("")}</datalist></div>`;
  openDrawer("تعديل بيانات المستفيد · " + (k.mosque || ""), mos + sec("p", "الخطيب الأساسي", "pri", "pph", "pid") + sec("b", "الخطيب الاحتياط", "bak", "bph", "bid"),
    `<button class="btn btn-primary" data-bnsave="${esc(id)}">حفظ</button><button class="btn btn-ghost" data-close>إلغاء</button>${S.admin || (S.perms || []).includes("kh_delete") ? `<span style="margin-inline-start:auto" id="delwrap"><button class="btn btn-danger" data-del>حذف</button></span>` : ""}`); }
async function benSave(id){ const k = S.khatibs.get(id); if (!k) return; const v = x => ($("#bn-" + x)?.value || "").trim(), bank = [];
  for (const p of ["p", "b"]) { const t = p === "p" ? "الأساسي" : "الاحتياط", cid = v(p + "c").replace(/\D/g, ""), iban = v(p + "i").replace(/\s/g, "").toUpperCase();
    if (/\d/.test(v(p + "c")) && !/^\d{12}$/.test(cid)) return toast(`الرقم المدني للخطيب ${t} 12 رقمًا`);
    if (iban && canIban()) { if (!ibanOk(iban)) return toast(`آيبان الخطيب ${t} غير صحيح`); if (!cid) return toast(`اكتب الرقم المدني للخطيب ${t} ليُحفظ آيبانه`);
      bank.push({ cid, name:v(p + "n") || RH.kb.get(cid)?.name || "", iban, bank:v(p + "b") || null }); } }
  if (!v("mq") || !v("pn")) return toast("اكتب اسم المسجد والخطيب الأساسي");
  const body = { ...k, mosque:v("mq"), area:v("ar"), gov:v("gv") || k.gov || "", comm:v("cm") || k.comm || "", label:(v("cm") || k.comm) === k.comm && k.label ? k.label : (v("cm") || k.comm || ""), note:v("nt"), pri:v("pn"), pph:v("pp"), pid:v("pc").replace(/\D/g, "") || v("pc"), bak:v("bn"), bph:v("bp"), bid:v("bc").replace(/\D/g, "") || v("bc") };
  try { await T.put("khatibs", id, body);
    if (bank.length) { const { error } = await sb.from("khatib_bank").upsert(bank, { onConflict:"cid" }); if (error) throw error; await rhLoad(); }
    closeDrawer(); render(); toast("حُفظت بيانات المستفيد ✓"); } catch (e) { writeFail(e); } }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-khben],[data-bnsave]"); if (!t) return; ev.preventDefault(); ev.stopPropagation();
  if (t.dataset.bnsave) return benSave(t.dataset.bnsave); benForm(t.dataset.khben); }, true);

/* ================= v204ج (طلب يوسف 08/12/2026): «حط أيضًا تعديل الآيبان معاهم».
   نموذج الخطيب نفسه (فتح الصف أو «إضافة خطيب») فيه الآن آيبان وبنك الأساسي والاحتياط تحت الرقم المدني لكل منهما،
   ويُحفظان في سجل الآيبان مع حفظ الخطيب. */
const _khForm204 = khForm;
khForm = function(id){ _khForm204(id); if (S.form?.kind !== "kh") return;
  const add = async () => { if (!RH.loaded) await rhLoad(); const k = id ? S.khatibs.get(id) || {} : {};
    for (const [p, ci, t] of [["p", "pid", "الأساسي"], ["b", "bid", "الاحتياط"]]) { const at = $("#k-" + ci)?.closest(".fld"); if (!at || $("#kb-" + p + "i")) continue;
      const b = RH.kb.get(String(k[ci] || "").trim()) || {};
      at.insertAdjacentHTML("afterend", `<div class="two">${fld(`kb-${p}i`, "آيبان " + t, `<input class="f num" id="kb-${p}i" dir="ltr" placeholder="KW.." value="${esc(b.iban || "")}"${canIban() ? "" : " disabled"}>`, canIban() ? "" : IB_ONLY)}${fld(`kb-${p}b`, "بنك " + t, `<select class="f" id="kb-${p}b"${canIban() ? "" : " disabled"}><option value="">اختر</option>${[...new Set([...BANK_ORD, b.bank].filter(Boolean))].map(x => `<option${x === b.bank ? " selected" : ""}>${esc(x)}</option>`).join("")}</select>`)}</div>`); } };
  add(); };
const _saveKh204 = saveKh;
saveKh = async function(){ if (S.form?.kind !== "kh" || !$("#kb-pi") || !canIban() || !($("#k-mosque")?.value.trim() && $("#k-pri")?.value.trim())) return _saveKh204();
  const v = x => ($("#" + x)?.value || "").trim(), bank = [];
  for (const [p, ci, t] of [["p", "pid", "الأساسي"], ["b", "bid", "الاحتياط"]]) { const iban = v("kb-" + p + "i").replace(/\s/g, "").toUpperCase(), cid = v("k-" + ci).replace(/\D/g, "");
    if (!iban) continue; if (!ibanOk(iban)) return toast(`آيبان الخطيب ${t} غير صحيح`); if (!/^\d{12}$/.test(cid)) return toast(`اكتب الرقم المدني للخطيب ${t} (12 رقمًا) ليُحفظ آيبانه`);
    const old = RH.kb.get(cid) || {}, bk = v("kb-" + p + "b") || old.bank || null; if (old.iban === iban && (old.bank || null) === bk) continue;
    bank.push({ cid, name:v("k-" + (p === "p" ? "pri" : "bak")) || old.name || "", iban, bank:bk }); }
  if (bank.length) { const { error } = await sb.from("khatib_bank").upsert(bank, { onConflict:"cid" }); if (error) return writeFail(error); await rhLoad(); }
  return _saveKh204(); };

/* ================= v204ح (طلب يوسف 08/12/2026): «لم يظهر الحذف في قائمة المساجد… يظهر بسهولة لكن يحتاج تأكيد، لأن فيه خطيبين مع بعض».
   زر حذف في كل صف من جدول خطباء الجاليات (لمن له الحذف: المدراء وصلاحية kh_delete) يفتح نافذة تأكيد صغيرة فيها ثلاثة خيارات:
   حذف الخطيب الأساسي فقط، أو الاحتياط فقط (تُمسح بياناته ويبقى المسجد)، أو حذف المسجد كاملًا بالخطيبين. */
const canKhDel = () => !!S.admin || (S.perms || []).includes("kh_delete");
{ const st = document.createElement("style"); st.textContent = `.kh-ben.kh-del{color:var(--bad);margin-inline-start:4px}.kh-ben.kh-del:hover{background:#fdecec}.kd-o{display:flex;flex-direction:column;gap:10px}.kd-o .btn{display:flex;flex-direction:column;align-items:flex-start;gap:3px;width:100%;text-align:start;white-space:normal;height:auto;min-height:0;padding:12px 14px}.kd-o .btn.on{outline:2px solid var(--bad)}.kd-o .btn span{display:block;font-weight:400;font-size:12.5px;opacity:.8}`; document.head.appendChild(st); }
const _vKhatibs204h = vKhatibs;
vKhatibs = function(){ const h = _vKhatibs204h(); if (!canKhDel()) return h;
  return h.replace(/(<button type="button" class="kh-ben" data-khben="([^"]+)"[\s\S]*?<\/button>)/g, (m, a, id) => `${a}<button type="button" class="kh-ben kh-del" data-khdel="${id}" title="حذف" aria-label="حذف"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></button>`)
    .replace('<th rowspan="2" class="kh-bh">تعديل</th>', '<th rowspan="2" class="kh-bh" style="width:84px">تعديل / حذف</th>'); };
function khDelAsk(id){ const k = S.khatibs.get(id); if (!k) return; S.form = { kind:"khdel", id };
  const has = x => x && !/^لا يوجد$/.test(String(x).trim());
  openDrawer("حذف · " + (k.mosque || "مسجد"), `<p class="s" style="margin-top:0">اختر ما تريد حذفه، ثم أكّد:</p><div class="kd-o">
    ${has(k.pri) ? `<button type="button" class="btn" data-kdo="pri"><b>حذف الخطيب الأساسي فقط</b><span>${esc(k.pri)}، ويبقى المسجد والاحتياط</span></button>` : ""}
    ${has(k.bak) ? `<button type="button" class="btn" data-kdo="bak"><b>حذف الخطيب الاحتياط فقط</b><span>${esc(k.bak)}، ويبقى المسجد والأساسي</span></button>` : ""}
    <button type="button" class="btn btn-danger" data-kdo="all"><b>حذف المسجد كاملًا</b><span>${esc(k.mosque || "")} مع الخطيبين من جدول خطب الجمعة</span></button></div>
    <div id="kd-ok" hidden style="margin-top:14px"></div>`, `<button class="btn btn-ghost" data-close>إلغاء</button>`); }
function khDelPick(o){ const F = S.form; if (F?.kind !== "khdel") return; F.o = o; const k = S.khatibs.get(F.id) || {};
  const t = o === "all" ? `حذف مسجد «${esc(k.mosque || "")}» كاملًا؟` : `حذف الخطيب ${o === "pri" ? "الأساسي" : "الاحتياط"} «${esc(o === "pri" ? k.pri : k.bak)}»؟`;
  document.querySelectorAll("[data-kdo]").forEach(b => b.classList.toggle("on", b.dataset.kdo === o));
  const w = $("#kd-ok"); w.hidden = false; w.innerHTML = `<div class="check warn"><b>${t}</b><span>آيبانه يبقى في «سجل الآيبان».</span></div><button type="button" class="btn btn-danger" data-kdgo style="margin-top:8px">نعم، احذف</button>`; }
async function khDelGo(){ const F = S.form; if (F?.kind !== "khdel" || !F.o) return; const k = S.khatibs.get(F.id); if (!k) return;
  try { if (F.o === "all") await T.del("khatibs", F.id);
    else { const z = F.o === "pri" ? { pri:"", pph:"", pid:"" } : { bak:"", bph:"", bid:"" }; await T.put("khatibs", F.id, { ...k, ...z }); }
    closeDrawer(); render(); toast("حُذف ✓"); } catch (e) { writeFail(e); } }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-khdel],[data-kdo],[data-kdgo]"); if (!t) return; ev.preventDefault(); ev.stopPropagation(); const D = t.dataset;
  if (D.khdel) return canKhDel() ? khDelAsk(D.khdel) : toast("الحذف لفايز ويوسف وإبراهيم");
  if (D.kdo) return khDelPick(D.kdo); if (D.kdgo !== undefined) return khDelGo(); }, true);
