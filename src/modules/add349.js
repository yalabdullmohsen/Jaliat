/* ================= v375: قسم التعريف بالإسلام (نساء) daw_w فقط بلا بوابة المنسقين والخطباء، ولا المنسقين ولا المساجد (ومنها «هل المسجد متاح؟») ولا الخطباء (قرار يوسف 15/12/2026؛ الجاليات نساء com_w كما هو) =================
   تُزال عناصرها من القائمة والاختصارات، وأي فتح لها يعود للرئيسية. بيانات القسم وقواعد الفصل كما هي. ================= */
const DAWW_OFF = new Set(["portal", "coords", "mosques", "khatibs", "khdb", "fsched", "swaps", "sermrec", "rewards", "sent", "coordeval", "inbox", "renew", "avail"]);
const dawwOn = () => typeof jlSec === "function" && jlSec() === "daw_w";
function dawwNav(){ if (!dawwOn()) return; DAWW_OFF.forEach(v => document.querySelectorAll(`[data-nav="${v}"],[data-go="${v}"]`).forEach(b => b.remove())); }
const _render349 = render;
render = function(){ if (dawwOn() && DAWW_OFF.has(S.view)) S.view = "home"; const r = _render349.apply(this, arguments); dawwNav(); return r; };
hookOn("afterRender:chain", function(){ dawwNav(); }, "add349:nav");
