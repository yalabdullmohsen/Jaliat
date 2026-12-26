/* v97 — مسار التجديد المترابط: الموافقة المنتهية ← تذكير المنسق ← طلب المنسق الوارد ← كتاب وثيقة، في كل مكان (التذكيرات، الوثائق، طلبات المنسقين) */
const RQC = { "جديد":"gold", "قيد المراجعة":"warn", "معتمد":"ok", "مرفوض":"bad" };
const rnReq = no => S.reqs.filter(r => !["مرفوض", "ملغى"].includes(r.status) && ((r.data?.renew_of || "") === no || (r.data?.kind === "تجديد" && String(r.data?.subj || "").includes(no)))).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
const rnOut = no => (S.wqOutR || []).filter(o => o.src === "renew:" + no && o.status !== "cancelled").sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
async function rnLoad(){ if (S.wqOutR || S.wqOutRBusy) return; S.wqOutRBusy = true; try { const { data } = await sb.from("watheqa_outbox").select("id,no,status,src,created_at").order("created_at", { ascending:false }).limit(150); S.wqOutR = data || S.wqOutR || []; } catch (_) { S.wqOutR = []; } S.wqOutRBusy = false; if (["renew", "docs", "inbox"].includes(S.view) && $("#drawer")?.hidden !== false) render(); }

/* صفحة الوثائق: عمود «التجديد» للموافقات القريبة من الانتهاء أو المنتهية */
/* عمود «التجديد» في جدول الموافقات (vDocs): أين وصل تجديد كل موافقة قاربت الانتهاء */
function rnDocCell(d){ const left = d.end ? diffDays(TODAY, d.end) : NaN; if (!(left <= WARN_DAYS && left >= -90)) return "";
  const rq = rnReq(d.no), an = S.renewAns?.get(d.no);
  return (rq ? `<span class="chip ${RQC[rq.status] || "ok"}">وصل طلب تجديد</span>` : "") + (an?.decided ? ` <span class="chip">${an.answer === "نعم" ? "قُرّر التجديد" : "قُرّر عدم التجديد"}</span>` + (S.canWrite ? ` <button type="button" class="btn btn-ghost" data-rndec="${an.answer === "نعم" ? "لا" : "نعم"}|${esc(d.no)}">تغيير القرار</button>` : "") : "")
    + (rnOut(d.no)?.status === "drafted" ? ` <span class="chip ok">مسودة وثيقة</span>` : ""); }
