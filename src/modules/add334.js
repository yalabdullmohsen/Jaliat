/* ================= v339: «مسودة كتاب لوثيقة» تُنشئ الكتاب في وثيقة تلقائيًا (طلب يوسف 14/12/2026) =================
   بدل رابط «فتح إنشاء كتاب في وثيقة» (يفتح صفحة فارغة في أي متصفح): زر «إنشاء الكتاب في وثيقة تلقائيًا».
   يضع الكتاب في طابور وثيقة، وتنفّذه إضافة «جسر إنجاز» في كروم بحساب الموظف: تفتح وثيقة والكتاب معبّأ (الجهة والموضوع والنص)،
   ولا يُرسل شيء آليًا: الموظف يراجع ويضغط «إرسال» بنفسه داخل وثيقة. إن لم تكن الإضافة في هذا المتصفح، يُنفَّذ الكتاب
   تلقائيًا في أول نافذة إنجاز مفتوحة في كروم بحسابه. */
const _wqxDraftForm334 = wqxDraftForm;
wqxDraftForm = function(origin){ _wqxDraftForm334(origin);
  const a = document.querySelector(`.drawer-f a[href$="/Documents/Compose"]`); if (!a || !S.canWrite) return;
  a.outerHTML = `<button type="button" class="btn btn-ok" data-wqxdq="${esc(origin || "")}">${ei("send")}إنشاء الكتاب في وثيقة تلقائيًا</button>`; };
const wqxHtml = t => String(t || "").split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
async function wqxQueue(btn){ const v = wqxDraftVals(); if (!v.to_whom || !v.subj || !v.body) return toast("اكتب الجهة والموضوع والنص أولًا");
  const cfg = await wqCfgLoad(), mode = (cfg.direct || []).includes(S.me?.id) ? "send" : "draft";
  btn.disabled = true; btn.textContent = "جارٍ التجهيز…";
  const { error } = await sb.from("watheqa_outbox").insert({ src:"wqx", to_whom:v.to_whom, subj:v.subj, html:`<div dir="rtl">${wqxHtml(v.body)}</div>`, attach:[], mode });
  if (error) { btn.disabled = false; btn.textContent = "إنشاء الكتاب في وثيقة تلقائيًا"; if (error.code === "23505") return toast("الكتاب نفسه قيد التجهيز في وثيقة الآن"); return writeFail(error); }
  closeDrawer(); woLoad();
  toast(wqBridge() === "ok" ? (mode === "send" ? "تُفتح وثيقة الآن والكتاب معبّأ، راجعه واضغط «إرسال»" : "يُحفظ الكتاب مسودة في وثيقة خلال لحظات") : "جُهّز الكتاب، ويُنشأ في وثيقة تلقائيًا عند فتح إنجاز في كروم (فيه إضافة جسر إنجاز)");
  setTimeout(() => { try { wqTick(); } catch (e) { logErr("add334", e); } }, 500); }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-wqxdq]"); if (t) wqxQueue(t); });
