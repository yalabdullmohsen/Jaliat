/* ================= v392 (طلب يوسف 16/12/2026) =================
   رابط واحد عام لتسجيل خطب الجمعة والدروس (portal.html#rec): ينشئ الخطيب حسابه بنفسه، والحساب للتسجيل فقط.
   عند الموظف: نسخ الرابط من «تسجيلات الخطب»، وإشارة على ما وصل من حساب رقمه غير موجود في كشف الخطباء.
   إيقاف الحساب وإعادة تعيين رمزه من «حسابات البوابة» القائمة. */
const recPubURL = () => `${location.origin}${location.pathname.replace(/[^/]*$/, "")}portal.html#rec`;
{ const _v = vSermRec; vSermRec = function(){ const u = recPubURL();
  return `<section class="panel rp-l"><div class="rp-t"><b>الرابط العام لتسجيل الخطب والدروس</b><span class="s">أرسله لأي خطيب أو محاضر: ينشئ حسابه ويسجّل في أي وقت، ولا يرى غير التسجيل.</span><bdi dir="ltr" class="s">${esc(u)}</bdi></div><div class="rp-a"><button type="button" class="btn btn-primary" data-recpub="cp">نسخ الرابط</button><button type="button" class="btn" data-recpub="wa">${icon("i-wa")} واتساب</button></div></section>` + _v(); }; }
hookOn("afterRender:chain", function(v){ if (v !== "sermrec") return; for (const r of S.srecs) { const p = r.proof || {}; if (!p.open) continue; const c = document.getElementById("sra-" + r.id)?.closest(".sr-i")?.querySelector(".sr-c"); if (!c || c.querySelector(".rp-c")) continue;
  c.insertAdjacentHTML("beforeend", p.open_unv ? `<span class="chip warn rp-c" title="لم يُعثر على رقم هاتفه في كشف الخطباء ولا في حسابات البوابة، تأكد منه">رقمه غير مسجل لدينا</span>` : `<span class="chip rp-c">حساب تسجيل</span>`); } }, "add364:chip");
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-recpub]"); if (!t) return; const u = recPubURL();
  if (t.dataset.recpub === "wa") return window.open("https://wa.me/?text=" + encodeURIComponent(waMsg({ t:"تسجيل الخطب والدروس", who:"الشيخ الفاضل", s:"سجّلوا الخطبة أو الدرس من هذا الرابط.", d:[["أول مرة", "أنشئوا حسابكم بالاسم ورقم الهاتف"]], l:["رابط التسجيل", u], n:"وبعد اعتماد الحساب تسجّلون منه في أي وقت." })), "_blank");
  const done = () => toast("نُسخ الرابط"); if (navigator.clipboard?.writeText) navigator.clipboard.writeText(u).then(done, () => cpFallback(u, done)); else cpFallback(u, done); });
