/* add345 (v358، طلب يوسف 15/12/2026): زر إنشاء حساب الموظفين والموظفات في add23.
   هنا: طلبات حسابات «قسم التعريف بالإسلام» (رجال ونساء) يوافق عليها يوسف وحده، ولا تظهر لغيره من المالكين،
   والقسم عند الموافقة مقفول على قسم التعريف بالإسلام المطلوب فلا يختلط الحساب بقسم الجاليات (الفصل في قاعدة البيانات بعمود dept). */
const arDaw = r => /^daw_/.test(deptOfTitle(r?.title));
const arYousef = () => S.me?.username === "yousef"; /* v370: يوسف وحده */
const _loadAcctReqs345 = loadAcctReqs;
loadAcctReqs = async function(){ await _loadAcctReqs345.apply(this, arguments); if (!arYousef()) S.acctReqs = (S.acctReqs || []).filter(r => !arDaw(r)); };
