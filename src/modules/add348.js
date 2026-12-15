/* ================= v372: دخول واضح للأقسام =================
   1) مبدّل القسم: زر لكل قسم بعرض كامل ولون مميّز وسطر «أنت الآن في قسم …».
   2) شريط ثابت أعلى كل صفحة باسم القسم ولونه، ليعرف الموظف دائمًا بيانات أي قسم أمامه.
   الفصل الفعلي في قاعدة البيانات (سياسة dept_jl المقيِّدة على كل جداول الأقسام). ================= */
const SEC348_HINT = { com_m:"قسم الجاليات ورعاية المهتدين وطلبة البعوث (رجال)", daw_w:"قسم التعريف بالإسلام (نساء)", com_w:"قسم الجاليات ورعاية المهتدين وطلبة البعوث (نساء)" };
function sec348Mount(){
  if (!S.me || typeof jlSec !== "function") return;
  const sec = jlSec(), sw = $("#jl-sw");
  const s = $(".brand span"); if (s) s.textContent = "قسم " + JL_NAMES[sec];
  if (sw && !sw.dataset.s348) {
    sw.dataset.s348 = "1"; sw.classList.add("sw348");
    const l = sw.querySelector(".jl-sw-l"); if (l) l.innerHTML = `أنت الآن في: <b>${esc(JL_NAMES[sec])}</b>`;
    sw.querySelectorAll("[data-jlsec]").forEach(b => { const c = b.dataset.jlsec; b.dataset.sec = c;
      b.innerHTML = `<i class="sw348-dot" aria-hidden="true"></i><span>${esc(JL_NAMES[c])}</span>${c === sec ? `<em>مفتوح الآن</em>` : `<em>دخول</em>`}`; b.title = SEC348_HINT[c] || ""; });
  }
  const top = $("header.top"); if (!top) return;
  let chip = $("#sec348"); if (!chip) { top.querySelector("#title")?.insertAdjacentHTML("afterend", `<span id="sec348" class="sec348"></span>`); chip = $("#sec348"); }
  if (chip && chip.dataset.sec !== sec) { chip.dataset.sec = sec; chip.textContent = S.canWrite ? JL_NAMES[sec] : JL_NAMES[sec].replace(" ورعاية المهتدين وطلبة البعوث", "") + " · عرض فقط"; chip.title = SEC348_HINT[sec] || ""; }
  const ro = $("#ro"); if (ro) ro.hidden = true;   /* «عرض فقط» صارت في شريحة القسم وشريطه */
  /* للجوال: شريط تحت الرأس بعرض الشاشة (الشريحة في الرأس تضيق) */
  let bar = $("#sec348m"); if (!bar) { top.insertAdjacentHTML("afterend", `<div id="sec348m" class="sec348m"></div>`); bar = $("#sec348m"); }
  if (bar && bar.dataset.sec !== sec) { bar.dataset.sec = sec; bar.innerHTML = `<i aria-hidden="true"></i>أنت في: <b>${esc(SEC348_HINT[sec] || JL_NAMES[sec])}</b>${S.canWrite ? "" : `<em>عرض فقط</em>`}`; }
  /* v379: لا زر «إضافة» في شريط الجوال لمن لا يكتب؛ ومن يسند المهام يفتح له إسناد مهمة */
  const add = $("#tab-add"); if (add && !S.canWrite) { const mgr = typeof tkMgr === "function" && tkMgr(); add.hidden = !mgr; const n = [...add.childNodes].find(x => x.nodeType === 3 && x.textContent.trim()); if (mgr && n) n.textContent = "إسناد مهمة"; }
}
hookOn("afterRender:pre", function(){ sec348Mount(); }, "add348:sec");
const _start348 = start;
start = async function(session){ await _start348(session); sec348Mount(); };
