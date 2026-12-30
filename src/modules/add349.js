/* ================= v375: قسم التعريف بالإسلام (نساء) daw_w فقط بلا بوابة المنسقين والخطباء، ولا المنسقين ولا المساجد (ومنها «هل المسجد متاح؟») ولا الخطباء (قرار يوسف 15/12/2026؛ الجاليات نساء com_w كما هو) =================
   تُزال عناصرها من القائمة والاختصارات، وأي فتح لها يعود للرئيسية. بيانات القسم وقواعد الفصل كما هي. ================= */
const DAWW_OFF = new Set(["portal", "accounts", "coords", "mosques", "khatibs", "khdb", "fsched", "swaps", "sermrec", "rewards", "sent", "coordeval", "inbox", "renew", "avail"]);
/* ووثيقة لقسم الجاليات رجال وحده (30/12/2026، wqOn في add95) */
const WQ_OFF = new Set(["watheqa"]); DAWW_OFF.add("watheqa");
const dawwOn = () => typeof jlSec === "function" && jlSec() === "daw_w";
const secOff = () => dawwOn() ? DAWW_OFF : wqOn() ? null : WQ_OFF;
function dawwNav(){ secOff()?.forEach(v => document.querySelectorAll(`[data-nav="${v}"],[data-go="${v}"]`).forEach(b => b.remove())); }
hookOn("render:pre", () => { if (secOff()?.has(S.view)) S.view = "home"; }, "add349:view"); hookOn("render:post", () => dawwNav(), "add349:nav");
hookOn("afterRender:chain", function(){ dawwNav(); }, "add349:nav:2");
