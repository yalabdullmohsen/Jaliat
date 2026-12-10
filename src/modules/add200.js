/* ================= v200 (JL-WOMEN-2): القسم النسائي بلا خطب الجمعة (قرار يوسف 02/12/2026: «النساء ما عندهم خطب الجمعة») =================
   لا صفحة ولا عنصر قائمة ولا مؤشر ولا أولوية للخطب في daw_w. المنع الحقيقي في قاعدة البيانات (سياسة jl_friday_men على جداول الخطب)،
   ودوال الخطب ترجع فارغة للقسم النسائي بلا رسالة خطأ. قسم الجاليات (رجال) كما هو تمامًا. ================= */
const JL_FRI_VIEWS = new Set(["khatibs", "rewards", "fsched", "sermrec"]);
function jlFri(){ return typeof jlSec !== "function" || jlSec() === "com_m"; }
function jlFriNav(){ if (jlFri()) return; JL_FRI_VIEWS.forEach(v => document.querySelectorAll(`[data-nav="${v}"]`).forEach(b => b.remove())); }
const _render200 = render;
render = function(){ if (!jlFri() && JL_FRI_VIEWS.has(S.view)) S.view = "home"; const r = _render200.apply(this, arguments); jlFriNav(); return r; };
/* ARC-02: سجل hooks بدل الغلاف (_afterRender200) */
hookOn("afterRender:chain", function(v){ jlFriNav(); }, "add200:ar1");
const JL_FRI_RX = /خطب|خطيب|الجمعة|آيبان/;
const _prio200 = priorities;
priorities = function(){ const P = _prio200(); return jlFri() ? P : P.filter(p => !JL_FRI_RX.test(`${p.t || ""} ${p.s || ""}`)); };
/* رابط البوابة: حسابات القسم النسائي تُطلب من رابط ?sec=daw_w (قائمة جالياته ومنسقيه، وبلا خطب) */
function jlPortalQ(){ return typeof jlSec === "function" && jlSec() !== "com_m" ? "?sec=" + jlSec() : ""; }
