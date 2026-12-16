/* ================= v34: one community per coordinator، distribute the old shared groups in one tap per approval ================= */
const pendingComms = () => S.comms.filter(c => c.pending);
var splitItems;
const shortCo = n => String(n).split(" - ").slice(1).join(" - ") || n;
var splitHTML;
async function splitAssign(kind, key, comm, btn){
  btn.disabled = true; const { error } = await sb.rpc("assign_comm", { p_kind:kind, p_key:key, p_comm:comm }); if (error) { btn.disabled = false; return writeFail(error); }
  if (kind === "doc") { for (const [, a] of S.acts) if (a.doc === key) a.comm = comm; const d = docBy[key]; if (d) d.comm = comm; }
  else if (kind === "act") { const a = S.acts.get(key); if (a) a.comm = comm; }
  else { const k = S.khatibs.get(key); if (k) k.comm = comm; }
  S.comms = S.comms.filter(c => !c.pending || S.docs.some(d => d.comm === c.name) || [...S.acts.values()].some(a => a.comm === c.name) || [...S.khatibs.values()].some(k => k.comm === c.name));
  derive(); render(); toast(`✓ نُقلت إلى ${shortCo(comm)}`); }

// communities page: shared old groups are not communities any more، one banner leads to the distribution
const _vComms34 = vComms;
vComms = function(){ const P = pendingComms(); const real = S.comms; S.comms = real.filter(c => !c.pending);
  let h; try { h = S.comms.length ? _vComms34() : `<div class="empty">لا توجد جاليات مسجّلة في هذا القسم بعد.</div>`; } finally { S.comms = real; }
  const n = splitItems().length;
  return (n ? `<div class="check warn sp-ban"><b>${arCount(n, "عنصر")} (موافقة أو خطبة) من الجاليات المشتركة القديمة ${arAgree(n, "يحتاج", "يحتاجان", "تحتاج")} تحديد منسقها</b><span>${esc(P.map(c => c.name).join("، "))}</span><button type="button" class="btn btn-primary" data-sp-go>وزّعها الآن</button></div>` : "") + h; };
document.addEventListener("click", ev => { const t = ev.target.closest("button"); if (!t) return; const D = t.dataset;
  if (D.spk) return splitAssign(D.spk, D.spkey, D.spc, t);
  if (D.spGo !== undefined) { S.f.fixt = "split"; return go("fix"); } });
hookOn("priorities", P0 => { const P = P0; const n = splitItems().length; if (n && S.canWrite) P.push({ w:95, k:"warn", t:`${arCount(n, "موافقة")} من الجاليات المشتركة ${arAgree(n, "تحتاج", "تحتاجان", "تحتاج")} تحديد منسقها`, s:"كل منسق صار جالية مستقلة", act:{ go:"fix", l:"وزّعها" } }); return P.sort((a, b) => b.w - a.w); }, "add34:_prio34");
