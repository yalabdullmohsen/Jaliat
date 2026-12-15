/* add345 (v358، طلب يوسف 15/12/2026): زر إنشاء حساب الموظفين والموظفات في add23.
   هنا: طلبات حسابات «قسم التعريف بالإسلام» (رجال ونساء) يوافق عليها يوسف وحده، ولا تظهر لغيره من المالكين،
   والقسم عند الموافقة مقفول على قسم التعريف بالإسلام المطلوب فلا يختلط الحساب بقسم الجاليات (الفصل في قاعدة البيانات بعمود dept). */
const arDaw = r => /^daw_/.test(deptOfTitle(r?.title));
const arYousef = () => ["yousef", "esraa"].includes(S.me?.username); /* v366: ومديرة النظام إسراء */
const _loadAcctReqs345 = loadAcctReqs;
loadAcctReqs = async function(){ await _loadAcctReqs345.apply(this, arguments); if (!arYousef()) S.acctReqs = (S.acctReqs || []).filter(r => !arDaw(r)); };
const _arView345 = arView;
arView = function(id){ const r = (S.acctReqs || []).find(x => x.id === id);
  if (r && arDaw(r) && !arYousef()) return toast("طلبات قسم التعريف بالإسلام يوافق عليها يوسف فقط");
  const out = _arView345.apply(this, arguments);
  if (r && arDaw(r)) { const d = deptOfTitle(r.title), sel = $("#ar-dept2");
    if (sel) { [...sel.options].forEach(o => { if (o.value !== d) o.remove(); }); sel.value = d; sel.disabled = true; }
    $(".q-meta")?.insertAdjacentHTML("afterend", `<div class="check"><b>حساب لقسم التعريف بالإسلام</b><span>يُنشأ في قسمه فقط، ولا يرى بيانات قسم الجاليات.</span></div>`); }
  return out; };
