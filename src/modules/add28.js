/* v28: سجل رسائل المنسقين (renew_reminders). تذكير التجديد يصل المنسق من البوابة وحدها (أمر يوسف 25/12/2026، v711) */
S.renewLog = [];
async function loadRenew(){ const { data } = await sbAll("renew_reminders", { order:[["sent_at", false]] }); S.renewLog = data || S.renewLog || []; }
let rnCh = null;
hookOn("boot9", bootLate(() => { loadRenew().then(() => { if (rnCh) sb.removeChannel(rnCh); rnCh = sb.channel("rn").on("postgres_changes", { event:"INSERT", schema:"public", table:"renew_reminders" }, p => { if (!S.renewLog.some(r => r.id === p.new.id)) S.renewLog = [p.new, ...S.renewLog]; if (S.view === "renew" && $("#drawer").hidden) render(); }).subscribe(); if (S.view === "renew") render(); }); }), "add28:_boot9r28");
