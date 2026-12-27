/* ===== v58: removed from the system at Yousef's request: «القرارات»، «التوصيات»، «الزيارات الميدانية» (pages hidden, stored data kept untouched) ===== */
const GONE58 = ["decisions", "recs", "visits"];
hookOn("go:to", v => GONE58.includes(v) ? "home" : v, "add48:gone");
hookOn("priorities", P0 => { return P0.filter(p => !/قرار جديد من رئيس القسم|توصية/.test(p.t || "")); }, "add48:_prio58");
hookOn("palAll", A0 => { return A0.filter(x => !/توصية|قرار|زيارة/.test((x.t || "") + " " + (x.txt || ""))); }, "add48:_palAll58");
/* sidebar always open: every group expanded, no folding (Yousef's request) */
function ngApply(){ document.querySelectorAll("#nav .ng").forEach(g => { g.classList.remove("cl"); g.querySelector("button.sep")?.setAttribute("aria-expanded", "true"); const d = g.querySelector(".ng-n"); if (d) d.hidden = true; });
  if (!S.admin && S.me) { const b = $('#nav [data-nav="backups"]'), g = b?.closest(".ng"); if (b) { b.hidden = false; b.classList.remove("admin-only"); }   /* النسخ الاحتياطية لكل موظف (قرار المالك)، وبقية «الإدارة» للمديرين */
    if (g) { g.hidden = false; g.classList.remove("admin-only"); g.querySelectorAll("[data-nav]").forEach(x => { if (x !== b) x.hidden = true; }); } }
  try { nav230State(); } catch (e) { logErr("add48:nav", e); } }
try { if (!LS.get("mini58", false)) { $("#app")?.classList.remove("mini"); LS.set("mini", false); LS.set("mini58", true); } localStorage.removeItem("ng"); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ }
/* the 9740 idle lock screen is cancelled (Yousef's request): never shown, and any saved lock is cleared */
try { localStorage.removeItem("jl-lock"); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ }
/* «تأكيد الهوية» (re-typing the password before sensitive actions) removed for good (Yousef's request) */

