/* add345 (v358، طلب يوسف 15/12/2026): «اجعل الموظفات في إنجاز يسوون حسابات جديدة باسم مستخدم وكلمة مرور، لا رقم مدني».
   زر واضح في شاشة دخول الموظفين «موظف أو موظفة جديدة؟ أنشئ حسابك» يفتح نموذج «طلب إنشاء حساب» القائم (add23):
   الاسم والقسم واسم مستخدم وكلمة مرور تختارها صاحبة الطلب، بلا رقم مدني. لا يُفعَّل الحساب إلا بموافقة مدير النظام. */
const _arStatusLine345 = arStatusLine;
arStatusLine = function(){ const p = _arStatusLine345.apply(this, arguments);
  const f = $("#lg-form"); if (f && !$("#lg-new")) f.insertAdjacentHTML("afterend", `<button type="button" class="btn btn-lg lg-new" id="lg-new" data-arnew>موظف أو موظفة جديدة؟ أنشئ حسابك</button><p class="lg-new-s">باسم مستخدم وكلمة مرور تختارها بنفسك، بلا رقم مدني. يُفعَّل بعد موافقة مدير النظام.</p>`);
  const fine = lgFine(); if (fine) fine.innerHTML = fine.innerHTML.replace(/\s*<button type="button" class="lnk" data-arnew>طلب إنشاء حساب<\/button>\s*·?/, " ");
  return p; };
const _arForm345 = arForm;
arForm = function(){ const r = _arForm345.apply(this, arguments); $("#lg-new")?.setAttribute("hidden", ""); $(".lg-new-s")?.setAttribute("hidden", "");
  const s = $("#ar-form .ar-s"); if (s) s.textContent = "سجّل باسم مستخدم وكلمة مرور تختارها بنفسك، بلا رقم مدني. يصل طلبك لمدير النظام ويُفعَّل الحساب بعد موافقته.";
  return r; };
const _arBack345 = arBack;
arBack = function(){ const r = _arBack345.apply(this, arguments); $("#lg-new")?.removeAttribute("hidden"); $(".lg-new-s")?.removeAttribute("hidden"); return r; };
/* طلبات حسابات «قسم التعريف بالإسلام» (رجال ونساء) يوافق عليها يوسف وحده، ولا تظهر لغيره من المالكين،
   والقسم عند الموافقة مقفول على قسم التعريف بالإسلام المطلوب فلا يختلط الحساب بقسم الجاليات (الفصل في قاعدة البيانات بعمود dept). */
const arDaw = r => /^daw_/.test(deptOfTitle(r?.title));
const arYousef = () => S.me?.username === "yousef";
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
