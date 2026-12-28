/* ================= v713 (أمر يوسف 25/12/2026): مسار المعاملة داخل كل سجل =================
   الطلب والكتاب والموافقة والنشاط والتصريح معاملة واحدة لها رقم واحد. الشريط يقول أين وصلت، وما التالي، ومن المسؤول، ومتى المهلة.
   المصدر دالة tx_flow وحدها (مشتقة من مركز المعاملات)، فلا يختلف السجل عن المركز. الضغط على مرحلة يفتح سجلها. */
const FLOW = { c:new Map() };
const FLOW_ST = { done:"تمّت", now:"الحالية", wait:"لم تبدأ", none:"غير مسجّل", stop:"توقفت" };
function flowHTML(f, own){ const o = f.owner ? whoName(f.owner) : "", due = f.open && f.due ? (f.late > 0 ? `متأخرة ${arCount(f.late, "يوم", { acc:1 })}` : `المهلة ${fmt(f.due)}`) : "";
  const inReq = String(own || "").startsWith("req:");   /* داخل الطلب «الإجراء المطلوب» مكتوب في رأسه، فلا يتكرر */
  const flowStep = s => { const txt = s.l, can = s.tok && s.st !== "none" && s.tok !== own;
    return `<li class="${esc(s.st)}"${s.st === "now" ? ' aria-current="step"' : ""}>${can ? `<button type="button" data-flow="${esc(s.tok)}">${esc(txt)}</button>` : `<span>${esc(txt)}</span>`}<small>${esc(s.n || (s.at && s.st === "done" ? fmt(s.at) : FLOW_ST[s.st] || ""))}</small></li>`; };
  return `<section class="flow" aria-label="مسار المعاملة"><ol>${f.steps.map(flowStep).join("")}</ol><div class="flow-n"><span>${inReq ? "" : `<b>${esc(f.next || "لا إجراء مطلوب الآن")}</b>`}${[o, due].filter(Boolean).map(x => `<small${f.late > 0 && x === due ? ' class="bad"' : ""}>${esc(x)}</small>`).join("")}</span>
    ${f.next && f.tok && f.tok !== own ? `<button type="button" class="btn btn-primary" data-flow="${esc(f.tok)}">${/^wq:/.test(f.tok) && inReq ? "فتح الكتاب" : "تنفيذ"}</button>` : ""}<button type="button" class="btn btn-ghost" data-flowtx="${esc(f.ref)}">الخط الزمني</button></div></section>`; }
async function flowShow(t, id, own, after){   /* after: عنصر يأتي الشريط بعده، وإلا فأول النافذة */
  if (!id || !S.canWrite || !["com_m", "com_w"].includes(jlSec())) return; const F = S.form, b = $(".drawer-b"), k = t + ":" + id; if (!F || !b) return;
  const flowPut = f => { if (f && S.form === F && !$("#drawer").hidden && b.isConnected && !b.querySelector(".flow")) (after ? after.insertAdjacentHTML("afterend", flowHTML(f, own)) : b.insertAdjacentHTML("afterbegin", flowHTML(f, own))); };
  const hit = FLOW.c.get(k); if (hit && Date.now() - hit.at < 3e4) return flowPut(hit.f);
  const { data, error } = await sb.rpc("tx_flow", { p_t:t, p_id:String(id) }); if (error) return logErr("flow", error);
  FLOW.c.set(k, { f:data, at:Date.now() }); flowPut(data); }
hookOn("listForm:done", (kind, id) => { if (kind === "doc" && id !== undefined) void flowShow("doc", id, "doc:" + id); }, "add453:listForm");
document.addEventListener("click", ev => { const t = ev.target.closest?.("[data-flow],[data-flowtx]"); if (!t) return; ev.preventDefault();
  if (t.dataset.flow) return void openLink(t.dataset.flow); closeDrawer(); openLink("tx:" + t.dataset.flowtx); });
/* مسار المعاملة داخل السجل المفتوح (lkOpen) */
function flowAfter(kind, id){ const t = { act:"act", permitv:"permit", bk:"booking" }[kind]; if (t && S.form?.kind === kind && S.form.id === id) void flowShow(t, id, (t === "act" ? "act:" : t === "permit" ? "permit:" : "bk:") + id); }
