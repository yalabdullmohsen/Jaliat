/* ================= v715 (أمر يوسف 25/12/2026): التحقق بخطوتين، جاهز ومطفأ من الخادم =================
   لا يظهر شيء قبل تشغيل settings.mfa بموافقة المالك. من ربط جهازه يُطلب منه رمز التطبيق بعد كلمة المرور، والخادم يرفض عمله بدونه (private.mfa_pass).
   ضاع الجوال: رمز من عشرة رموز استعادة يلغي الجهاز القديم وحده. ضاع الاثنان: المالك يلغي جهاز الموظف بسبب مكتوب (mfa_reset). */
const mfaDevice = ses => (ses?.user?.factors || []).find(f => f.status === "verified" && f.factor_type === "totp");
function mfaLevel(ses){ try { return JSON.parse(atob(ses.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).aal || "aal1"; } catch (_) { return "aal1"; } }
async function mfaAsk(ses){
  if (!mfaDevice(ses) || mfaLevel(ses) === "aal2") return false;
  showLogin(); if ($("#mfa-f")) return true; $("#lg-form").hidden = true;
  $("#lg-form").insertAdjacentHTML("afterend", `<form id="mfa-f" class="lg-form" data-tx-off novalidate><div class="fld"><label for="mfa-c">الرمز من تطبيق المصادقة، أو رمز استعادة</label><input class="f" id="mfa-c" autocomplete="one-time-code" autocapitalize="none" spellcheck="false" dir="ltr" maxlength="20"></div>
    <p class="err" id="mfa-e" role="alert" hidden></p><button class="btn btn-primary btn-lg" type="submit">متابعة</button><button class="btn btn-ghost" type="button" data-mfaout>الدخول بحساب آخر</button></form>`);
  $("#mfa-c").focus();
  $("#mfa-f").addEventListener("submit", async ev => { ev.preventDefault(); const c = $("#mfa-c").value.replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[\s-]/g, ""), b = ev.target.querySelector("[type=submit]"), mfaNo = t => { b.disabled = false; $("#mfa-e").hidden = false; $("#mfa-e").textContent = t; };
    if (c.length < 6) return mfaNo("اكتب الرمز كاملًا"); b.disabled = true;
    if (/^\d{6}$/.test(c)) { const { error } = await sb.auth.mfa.challengeAndVerify({ factorId:mfaDevice(ses).id, code:c }); return error ? mfaNo("الرمز غير صحيح أو انتهى. اكتب الرمز الظاهر الآن") : location.reload(); }
    const { data, error } = await sb.rpc("mfa_recover", { p_code:c }); if (error || !data?.ok) return mfaNo(data?.msg || "تعذّر التحقق الآن");
    await sb.auth.refreshSession(); location.reload(); });
  return true; }
document.addEventListener("click", async ev => { const t = ev.target.closest?.("[data-mfaout],[data-mfa]"); if (!t) return;
  if (t.dataset.mfaout !== undefined) { await leaveDevice(); return location.reload(); }
  t.disabled = true; try { await ({ link:mfaLink, verify:mfaVerify, codes:mfaCodes, prove:mfaProve, print:() => print() })[t.dataset.mfa](); } finally { t.disabled = false; } });
/* قسم «التحقق بخطوتين» في «حسابي» */
async function mfaBox(){ const { data:m } = await sb.rpc("mfa_state"), b = $("#drawer .drawer-b"); if (!m?.on || !b || b.querySelector("#mfa-box") || !b.querySelector(".my347")) return;
  b.querySelector(".my347").insertAdjacentHTML("afterend", `<div class="panel my347" id="mfa-box" data-tx-off><h3>التحقق بخطوتين</h3><span class="hint">${m.ready ? `مفعّل. بقي لك ${esc(arCount(m.codes, "رمز"))} للاستعادة.` : m.factor ? "جهازك مربوط. أكمل حفظ رموز الاستعادة لتعمل الحماية." : "رمز من جوالك بعد كلمة المرور، فلا يدخل أحد بكلمة المرور وحدها."}</span>
    ${m.factor ? `<button type="button" class="btn" data-mfa="codes">${m.ready ? "رموز استعادة جديدة" : "إكمال التفعيل"}</button>` : `<button type="button" class="btn btn-primary" data-mfa="link">ربط تطبيق المصادقة</button>`}</div>`); }
let mfaNew = null;
async function mfaLink(){ const { data:L } = await sb.auth.mfa.listFactors(); for (const f of (L?.all || []).filter(x => x.status !== "verified")) await sb.auth.mfa.unenroll({ factorId:f.id });
  const { data, error } = await sb.auth.mfa.enroll({ factorType:"totp", friendlyName:"إنجاز " + Date.now() }); if (error) return toast("تعذّر الربط الآن"); mfaNew = data.id;
  $("#mfa-box").innerHTML = `<h3>التحقق بخطوتين</h3><ol class="hint"><li>افتح تطبيق المصادقة في جوالك وامسح الرمز.</li><li>اكتب الأرقام الستة الظاهرة فيه.</li></ol><img class="mfa-qr" alt="رمز الربط" src="${esc(data.totp.qr_code)}"><p class="hint">أو اكتب المفتاح: <bdi dir="ltr">${esc(data.totp.secret)}</bdi></p>
    ${fld("mfa-n", "الأرقام الستة", `<input class="f" id="mfa-n" inputmode="numeric" autocomplete="one-time-code" dir="ltr" maxlength="6">`)}<button type="button" class="btn btn-primary" data-mfa="verify">تأكيد الربط</button>`; }
async function mfaVerify(){ const { error } = await sb.auth.mfa.challengeAndVerify({ factorId:mfaNew, code:$("#mfa-n").value.trim() }); if (error) return toast("الأرقام غير صحيحة. اكتب الظاهر الآن"); await mfaCodes(); }
async function mfaCodes(){ const { data, error } = await sb.rpc("mfa_codes_new"); if (error) return writeFail(error);
  $("#mfa-box").innerHTML = `<h3>رموز الاستعادة</h3><div class="check warn"><b>احفظها الآن، فلن تظهر مرة أخرى</b><span>كل رمز يُستعمل مرة واحدة إن ضاع جوالك. لا تحفظها في الجوال نفسه.</span></div><ul class="mfa-codes">${data.codes.map(c => `<li><bdi dir="ltr">${esc(c.slice(0, 4) + "-" + c.slice(4, 8) + "-" + c.slice(8))}</bdi></li>`).join("")}</ul><button type="button" class="btn" data-mfa="print">طباعة</button>
    ${fld("mfa-p", "بعد حفظها: اكتب واحدًا منها للتأكد", `<input class="f" id="mfa-p" autocomplete="off" autocapitalize="none" spellcheck="false" dir="ltr" maxlength="20">`)}<button type="button" class="btn btn-primary" data-mfa="prove">حفظتها، فعّل الحماية</button>`; }
/* لا يُفرض شيء على الحساب قبل هذه الخطوة: جهاز يعمل ورمز استعادة محفوظ */
async function mfaProve(){ const { data, error } = await sb.rpc("mfa_ready", { p_code:$("#mfa-p").value }); if (error) return writeFail(error); if (!data.ok) return toast(data.msg); $("#mfa-box").innerHTML = `<h3>التحقق بخطوتين</h3><div class="check ok"><b>الحماية مفعّلة على حسابك</b><span>يُطلب رمز التطبيق عند كل دخول جديد.</span></div>`; }
