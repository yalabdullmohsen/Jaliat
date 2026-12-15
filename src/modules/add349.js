/* ================= v374/v375: قسم التعريف بالإسلام (نساء) daw_w فقط (صحّحه يوسف 15/12/2026؛ الجاليات نساء com_w كما هو) بلا بوابة المنسقين والخطباء، ولا المنسقين ولا المساجد ولا الخطباء (قرار يوسف 15/12/2026) =================
   تُزال عناصرها من القائمة والاختصارات، وأي فتح لها يعود للرئيسية. بيانات القسم وقواعد الفصل كما هي. ================= */
const COMW_OFF = new Set(["portal", "coords", "mosques", "khatibs", "khdb", "fsched", "sermrec", "rewards", "sent", "coordeval"]);
const comwOn = () => typeof jlSec === "function" && jlSec() === "daw_w";
function comwNav(){ if (!comwOn()) return; COMW_OFF.forEach(v => document.querySelectorAll(`[data-nav="${v}"],[data-go="${v}"]`).forEach(b => b.remove())); }
const _render349 = render;
render = function(){ if (comwOn() && COMW_OFF.has(S.view)) S.view = "home"; const r = _render349.apply(this, arguments); comwNav(); return r; };
hookOn("afterRender:chain", function(){ comwNav(); }, "add349:nav");
