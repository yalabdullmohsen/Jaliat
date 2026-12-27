/* ================= v199 (JL-WOMEN): قسم «التعريف بالإسلام للنساء» (daw_w) =================
   نسخة وظيفية من صفحات الجاليات نفسها ببيانات منفصلة. الفصل الحقيقي في قاعدة البيانات:
   كل جدول جاليات عليه عمود dept وسياسة dept_jl = القسم الحالي فقط (cur_dept)، فموظف الجاليات لا يقرأ صف نساء ولا العكس.
   القسم الحالي: قسم الموظف إن كان com_m أو daw_w، وإلا (المدير العام ومراقبة الجاليات) اختياره في المبدّل (profiles.view_dept).
   القوائم المرجعية (refs) للقسم النسائي بمعرّفات مسبوقة (daw_w:comms)، وتُقرأ هنا بأسمائها المعتادة. ================= */
const JL_NAMES = { com_m:"الجاليات ورعاية المهتدين وطلبة البعوث (رجال)", daw_w:"التعريف بالإسلام (نساء)", com_w:"الجاليات ورعاية المهتدين وطلبة البعوث (نساء)" };
function jlSec(){ const p = S.me || {}; return JL_SECS.includes(p.dept) ? p.dept : JL_SECS.includes(p.view_dept) ? p.view_dept : "com_m"; }
function jlRef(r){ return jlSec() === "com_m" ? r : jlSec() + ":" + r; }
const jlCanSwitch = () => !!S.me && (S.me.dept === "all" || S.me.dept === "ctl_com");

function putRow(tbl, row){
  if (tbl === "notes" && row && row.id === RRM_ID) { RRM.marks = { ...(row.data?.marks || {}) }; S.notes.delete(RRM_ID); return; }
  if (tbl === "refs" && row && String(row.id).includes(":")) row = { ...row, id: row.id.slice(row.id.indexOf(":") + 1) };
  return putRow0(tbl, row);
}

function jlMount(){
  if (!S.me || !JL_SECS.includes(jlSec())) return;
  const sec = jlSec(); document.body.dataset.sec = sec;
  if (sec !== "com_m") { const s = $(".brand span"); if (s) s.textContent = "قسم " + JL_NAMES[sec]; document.title = "إنجاز، قسم " + JL_NAMES[sec]; }
  if (!jlCanSwitch() || $("#jl-sw")) return;
  const nav = $("#nav"); if (!nav) return;
  nav.insertAdjacentHTML("beforebegin", `<div id="jl-sw" class="jl-sw" role="group" aria-label="القسم المعروض">
    <span class="jl-sw-l">القسم المعروض</span>
    <div class="jl-sw-b">${JL_SECS.map(c => `<button type="button" data-jlsec="${c}" class="${c === sec ? "on" : ""}" aria-pressed="${c === sec}">${esc(JL_NAMES[c])}</button>`).join("")}</div></div>`);
}

async function jlSwitchBase(code){
  if (code === jlSec()) { S.view = "home"; render(); return; }
  if (!jlCanSwitch()) return;
  const { error } = await sb.rpc("set_view_dept", { p: code });
  if (error) return toast(arFail("تعذّر التبديل", error)); secMoved(code);
  try { Object.keys(localStorage).filter(k => k.startsWith("enjaz-c1-")).forEach(k => localStorage.removeItem(k)); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ }
  toast("جارٍ فتح قسم " + JL_NAMES[code] + "…");
  location.hash = ""; location.reload();
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-jlsec]"); if (!b) return; ev.preventDefault(); jlSwitch(b.dataset.jlsec); });

