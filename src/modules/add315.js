/* ================= v315 (B20 direction، 10/12/2026): تصحيح التصنيف لا يعني اعتمادًا =================
   الاتجاه من مصدر وثيقة (dir) في add17. هذه الوحدة تمنع أن يبني أي مسار اعتمادًا على كتاب اتجاهه غير مؤكد:
   - كتاب بلا اتجاه (dir فارغ) أو داخلي: لا «موافقة» ولا «اعتذار» من نصه؛ يظهر «بحاجة لمراجعة».
   - كتاب أعيد تصنيفه في القاعدة (B20: private.wq_dir_audit بعلامة retro_review، تُقرأ بالدالة wq_dir_review):
     أي حكم «تمت الموافقة» عليه أو على رد عليه يصير «بحاجة لمراجعة» حتى يراجعه موظف. لا اعتماد ولا رفض ولا إلغاء تلقائي.
   قبل تطبيق B20 (الدالة غير موجودة) القائمة فارغة ولا يظهر خطأ. */
/*WQDIR-PURE*/
const WQDIR_REV = "اتجاه الكتاب أُعيد تصنيفه: بحاجة لمراجعة";
const WQDIR_UNK = "اتجاه الكتاب غير محدد: بحاجة لمراجعة";
/* هل يُسمح أن يُبنى على هذا الكتاب حكم اعتماد؟ فقط وارد أو صادر مؤكد، وليس في قائمة إعادة التصنيف */
function wqDirSure(w, rev){ const d = w && w.dir; return (d === "in" || d === "out") && !(rev && rev.has(String(w.id))); }
/* تخفيف حكم الحالة: ما كان «ok» على كتاب غير مؤكد الاتجاه يصير «بحاجة لمراجعة»؛ وما سواه كما هو */
function wqDirGuardState(st, w, rev){ if (!w || wqDirSure(w, rev)) return st; const why = rev && rev.has(String(w.id)) ? WQDIR_REV : WQDIR_UNK;
  if (st && st[1] === "ok") return [why, "warn", st[2] || null];
  if (!(w.dir === "in" || w.dir === "out") && st && st[1] === "bad") return [why, "warn", st[2] || null];
  return st; }
/* تخفيف حكم الموافقة في التصاريح: ok مبني على كتاب (أو رد) غير مؤكد ⇒ انتظار مراجعة */
function wqDirGuardAppr(a, docs, rev){ if (!a || a.k !== "ok") return a; const bad = (docs || []).find(x => x && !wqDirSure(x, rev));
  return bad ? { k:"wait", label:rev && rev.has(String(bad.id)) ? WQDIR_REV : WQDIR_UNK, review:true } : a; }
/*WQDIR-PURE-END*/
if (typeof module !== "undefined") module.exports = { wqDirSure, wqDirGuardState, wqDirGuardAppr, WQDIR_REV, WQDIR_UNK };

if (typeof window !== "undefined") {
  S.wqDirRev = new Set();
  async function wqDirRevLoad(){ try { const { data, error } = await sb.rpc("wq_dir_review"); if (!error) S.wqDirRev = new Set((data || []).map(x => String(x.doc_id))); } catch (e) { /* قبل B20: لا قائمة */ } }
  const _loadWq315 = loadWq;
  loadWq = async function(){ await Promise.all([_loadWq315.apply(this, arguments), wqDirRevLoad()]); };
  const _wqState315 = wqState;
  wqState = function(w, reply){ return wqDirGuardState(_wqState315.apply(this, arguments), w, S.wqDirRev); };
  const _apprOf315 = apprOf;
  apprOf = function(e, c){ const a = _apprOf315.apply(this, arguments); if (!a || a.k !== "ok" || !e || !e.doc || docBy[e.doc]) return a;
    const cx = c || apprCtx(), w = cx.by.get(wqKeyNo(e.doc)); if (!w) return a;
    const docs = [w, ...(typeof wqKids === "function" ? wqKids(w) : []), cx.reply && cx.reply.get(w.id)];
    return wqDirGuardAppr(a, docs, S.wqDirRev); };
}
