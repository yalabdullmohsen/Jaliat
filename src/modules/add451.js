/* ================= v713 (أمر يوسف 25/12/2026): موظفان على السجل نفسه =================
   الحفظ يرسل ما تغيّر وحده (T.save وT.ref في النواة). إن غيّر زميل الحقل نفسه بعد فتح النافذة لا يُكتب شيء،
   وتظهر هنا قيمته وقيمتك، والموظف يختار. الحقول التي لم يختلفا فيها لا تُعرض ولا تُمس. */
const CF_L = { lect:"المحاضر", mosque:"المسجد", comm:"الجالية", time:"الوقت", days:"الأيام", doc:"رقم الموافقة", start:"البداية", end:"النهاية", status:"الحالة", notes:"الملاحظات", note:"ملاحظة", title:"العنوان", type:"النوع", gov:"المحافظة",
  area:"المنطقة", name:"الاسم", phone:"الهاتف", role:"الصفة", lang:"اللغة", subj:"الموضوع", date:"التاريخ", pri:"الخطيب الأساسي", bak:"الخطيب الاحتياط", pid:"الرقم المدني للأساسي", bid:"الرقم المدني للاحتياط", pph:"هاتف الأساسي", bph:"هاتف الاحتياط",
  body:"النص", prio:"الأولوية", reply:"الرد", acts:"أنشطة الطلب", owner:"المسؤول", until:"نهاية التصريح", sheikh:"المحاضر", hall:"القاعة", day:"اليوم", t_from:"من", t_to:"إلى", rep:"التكرار", coord:"المنسق", topic:"الموضوع", daily:"يومي" };
function cfVal(f, v){
  if (v == null || v === "") return "فارغ";
  if (f === "mosque" && mosBy[v]) return mosBy[v].name;
  if (f === "days" && Array.isArray(v)) return v.map(x => DAYS[x]).join("، ");
  if (typeof v === "boolean") return v ? "نعم" : "لا";
  if (/^\d{4}-\d\d-\d\d$/.test(v)) return fmt(v);
  return typeof v === "object" ? "بيانات أخرى" : String(v).slice(0, 160); }
/* حقل اختلفا فيه واختار الموظف قيمته: يُعتمد ما في الخادم الآن أساسًا لهذا الحقل وحده، فلا يُمحى غيره من تعديل زميله */
function cfRebase(e){
  const k = e.tbl + ":" + String(e.id).replace(/^.*:/, e.tbl === "refs" ? "" : "$&"), t = S.snap?.get(k), l = SRV_L[e.tbl];
  if (l && S.snapL?.[l]) { S.snapL[l] = S.snapL[l].map(x => { if (x.id !== e.id) return x; const y = { ...x, data:{ ...x.data } }; for (const c of e.conflicts) (c.f in x && c.f !== "data" ? y : y.data)[c.f] = c.now ?? null; return y; }); return; }
  if (!t) return;
  const b = JSON.parse(t);
  for (const c of e.conflicts) if (e.tbl === "refs") { const r = String(e.id).replace(/^.*:/, ""), it = b.list.find(x => refKey(r, x) === c.item); if (it) it[c.f] = c.now ?? ""; } else b[c.f] = c.now ?? "";
  S.snap.set(k, JSON.stringify(b)); }
function saveConflict(e){
  const who = e.row?.updated_by && e.row.updated_by !== S.me?.id ? whoName(e.row.updated_by) : "زميلك", box = $("#drawer").hidden ? null : $(".drawer-b");
  if (e.gone) return toast("حُذف هذا السجل قبل حفظك. حدّث القائمة");
  if (!box || !e.conflicts.length || e.conflicts.some(c => c.why)) {
    const w = e.conflicts.find(c => c.why)?.why;
    if ($("#drawer").hidden) schedule();
    return toast(w === "exists" ? "أضافه زميلك قبلك، وهو في القائمة الآن" : w === "gone" ? "حذفه زميلك قبل حفظك" : `عدّله ${who} قبل حفظك، وظهر تعديله الآن. أعد المحاولة`); }
  box.querySelector(".cf-b")?.remove(); S.cfErr = e;
  box.insertAdjacentHTML("afterbegin", `<div class="check warn cf-b" role="alert"><b>${esc(`عدّل ${who} هذا السجل بعد أن فتحته`)}</b>` +
    e.conflicts.map(c => `<span><b>${esc(CF_L[c.f] || "بيان آخر")}</b>: ${esc("عنده «" + cfVal(c.f, c.now) + "»، وعندك «" + cfVal(c.f, c.mine) + "»")}</span>`).join("") +
    `<span class="br-acts"><button type="button" class="btn btn-primary" data-cf="mine">احفظ قيمتي</button><button type="button" class="btn" data-cf="his">اترك تعديله</button></span></div>`);
  box.scrollTop = 0; box.querySelector("[data-cf]").focus(); }
document.addEventListener("click", ev => { const t = ev.target.closest?.("[data-cf]"); if (!t || !S.cfErr) return;
  const e = S.cfErr; S.cfErr = null; t.closest(".cf-b").remove();
  if (t.dataset.cf === "his") { closeDrawer(); schedule(); return toast("بقي تعديل زميلك"); }
  cfRebase(e); const b = $("#drawer [data-save]"); if (b) b.click(); else toast("اضغط زر الحفظ مرة أخرى"); });
