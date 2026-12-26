/* v97 — مسار التجديد المترابط: الموافقة المنتهية ← تذكير المنسق ← طلب المنسق الوارد ← كتاب وثيقة، في كل مكان (التذكيرات، الوثائق، طلبات المنسقين) */
const RQC = { "جديد":"gold", "قيد المراجعة":"warn", "معتمد":"ok", "مرفوض":"bad" };
const rnReq = no => S.reqs.filter(r => !["مرفوض", "ملغى"].includes(r.status) && ((r.data?.renew_of || "") === no || (r.data?.kind === "تجديد" && String(r.data?.subj || "").includes(no)))).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
const rnOut = no => (S.wqOutR || []).filter(o => o.src === "renew:" + no && o.status !== "cancelled").sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
async function rnLoad(){ if (S.wqOutR || S.wqOutRBusy) return; S.wqOutRBusy = true; try { const { data } = await sb.from("watheqa_outbox").select("id,no,status,src,created_at").order("created_at", { ascending:false }).limit(150); S.wqOutR = data || S.wqOutR || []; } catch (_) { S.wqOutR = []; } S.wqOutRBusy = false; if (["renew", "docs", "inbox"].includes(S.view) && $("#drawer")?.hidden !== false) render(); }

/* صفحة الوثائق: عمود «التجديد» للموافقات القريبة من الانتهاء أو المنتهية */
hookOn("vDocs", h => { if (!S.wqOutR) rnLoad(); const live = d => d.end && diffDays(TODAY, d.end) <= WARN_DAYS && diffDays(TODAY, d.end) >= -90;
  h = h.replace(/(<th>الأن[^<]*<\/th>)(<\/tr>)/, "$1<th>التجديد</th>$2");
  return h.replace(/<tr data-open="doc:([^"]*)">(.*?)<\/tr>/gs, (m, no, body) => { no = no.replace(/&quot;/g, '"'); const d = S.docs.find(x => x.no === no); let c = "";
    if (d && live(d)) { const rq = rnReq(no), ou = rnOut(no); c = rq ? `<span class="chip ${RQC[rq.status] || "ok"}">وصل طلب تجديد</span>` : ""; const an = S.renewAns?.get(no); if (an?.decided) c += ` <span class="chip">${an.answer === "نعم" ? "قُرّر التجديد" : "قُرّر عدم التجديد"}</span>` + (S.canWrite ? ` <button type="button" class="btn btn-ghost" data-rndec="${an.answer === "نعم" ? "لا" : "نعم"}|${esc(no)}">تغيير القرار</button>` : ""); if (ou?.status === "drafted") c += ` <span class="chip ok">مسودة وثيقة</span>`; }
    return `<tr data-open="doc:${no}">${body}<td>${c}</td></tr>`; }); }, "add67:vDocs");
