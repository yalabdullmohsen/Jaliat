/* ================= القسم في القائمة الجانبية (v659، طلب يوسف 22/12/2026: لا يظهر أعلى الصفحات) =================
   لمن يبدّل: صف واحد باسم القسم ولونه، والضغط عليه يفتح بقية الأقسام. ولغيره: اسم قسمه تحت الشعار. ويبقى خط لون القسم أعلى الرأس.
   الفصل الفعلي في قاعدة البيانات (سياسة dept_jl المقيِّدة على كل جداول الأقسام). ================= */
const SEC348_HINT = { com_m:"قسم الجاليات ورعاية المهتدين وطلبة البعوث (رجال)", daw_w:"قسم التعريف بالإسلام (نساء)", com_w:"قسم الجاليات ورعاية المهتدين وطلبة البعوث (نساء)" };
function sec348Mount(){
  if (!S.me || typeof jlSec !== "function") return;
  const sec = jlSec(), sw = $("#jl-sw");
  const s = $(".brand span"); if (s) { s.textContent = "قسم " + JL_NAMES[sec]; s.hidden = !!sw; }
  if (sw && !sw.dataset.s348) {
    sw.dataset.s348 = "1"; sw.classList.add("sw348");
    const l = sw.querySelector(".jl-sw-l"); if (l) l.outerHTML = `<button type="button" class="sw348-cur" data-sw348 aria-expanded="false" title="${esc(SEC348_HINT[sec] || "")}"><i class="sw348-dot" aria-hidden="true"></i><span><small>القسم</small><b>${esc(JL_NAMES[sec])}</b></span><svg aria-hidden="true"><use href="#i-chev"/></svg></button>`;
    sw.querySelectorAll("[data-jlsec]").forEach(b => { const c = b.dataset.jlsec;
      b.innerHTML = `<i class="sw348-dot" aria-hidden="true"></i><span>${esc(JL_NAMES[c])}</span>${c === sec && !needsDeptChoice() ? `<em>مفتوح الآن</em>` : `<em>دخول</em>`}`; b.title = SEC348_HINT[c] || ""; });
  }
  /* v379: لا زر «إضافة» في شريط الجوال لمن لا يكتب؛ ومن يسند المهام يفتح له إسناد مهمة */
  const add = $("#tab-add"); if (add && !S.canWrite) { const mgr = typeof tkMgr === "function" && tkMgr(); add.hidden = !mgr; const n = [...add.childNodes].find(x => x.nodeType === 3 && x.textContent.trim()); if (mgr && n) n.textContent = "إسناد مهمة"; }
}
hookOn("afterRender:pre", function(){ sec348Mount(); }, "add348:sec");
const _start348 = start;
start = async function(session){ await _start348(session); sec348Mount(); };
document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-sw348]"); if (b) b.setAttribute("aria-expanded", String(b.parentElement.classList.toggle("open"))); });
