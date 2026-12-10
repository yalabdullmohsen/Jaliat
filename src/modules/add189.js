/* ===== v189 JL-PIN (طلب يوسف 2026-12-01): «تغيير الرقم السري» لحساب في البوابة =====
   أي موظف في القسم يكتب رقمًا سريًا جديدًا (مع التأكيد) لحساب منسق أو شيخ نسي رقمه، بدل رمز التفعيل 72 ساعة.
   الدالة staff_portal_set_pin (docs/migrations/2026-12-01_portal_pin_reset.sql): القواعد كما في البوابة (4 إلى 8 أرقام)،
   وتُصفّر المحاولات الخاطئة وتلغي رمز التفعيل وتغلق طلب «نسيت الرقم السري» المعلّق، ولا تُعيد الرقم ولا تسجّله.
   الزر في تبويب «الحسابات»، ومن «فتح» على طلب «نسيت الرقم السري» في «طلبات البوابة». */
function paPinBtns(){ if (S.view !== "portal") return;
  document.querySelectorAll(".pv-r [data-pacts]").forEach(b => { const r = b.closest(".pv-r"); if (!r || r.querySelector("[data-papin]")) return;
    b.insertAdjacentHTML("afterend", `<button type="button" class="btn btn-ghost" data-papin="${esc(b.dataset.pacts)}">تغيير الرقم السري</button>`); }); }
function paPinOpen(id, who){ const a = (S.pacc || []).find(x => x.id === id), nm = a?.name || who || "";
  openDrawer("تغيير الرقم السري", `<form id="pp-f" data-ppid="${esc(id)}" autocomplete="off">
    <div class="check"><b>${esc(nm)}</b><span>${a ? esc(a.comm) + " · " : ""}يُحفظ الرقم الجديد لكل حسابات صاحب الرقم المدني نفسه، وتُغلق جلساته المفتوحة. أبلغه الرقم بنفسك، ولا يظهر هنا مرة أخرى.</span></div>
    ${fld("pp-1", "الرقم السري الجديد", `<input class="f" id="pp-1" type="password" inputmode="numeric" dir="ltr" maxlength="8" autocomplete="new-password" placeholder="من 4 إلى 8 أرقام">`)}
    ${fld("pp-2", "تأكيد الرقم السري", `<input class="f" id="pp-2" type="password" inputmode="numeric" dir="ltr" maxlength="8" autocomplete="new-password">`)}
    <p class="err" id="pp-e" hidden></p>
    <button type="submit" class="btn btn-primary">حفظ الرقم السري</button></form>`);
  setTimeout(() => $("#pp-1")?.focus(), 50); }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-papin]"); if (!t) return; paPinOpen(t.dataset.papin); });
document.addEventListener("submit", async ev => { const f = ev.target; if (f.id !== "pp-f") return; ev.preventDefault();
  const p1 = digits($("#pp-1").value).trim(), p2 = digits($("#pp-2").value).trim() /* JL-DIGITS: الأرقام العربية تُقبل */, er = $("#pp-e"), b = f.querySelector("[type=submit]");
  const bad = m => { er.textContent = m; er.hidden = false; };
  if (!/^\d{4,8}$/.test(p1)) return bad("الرقم السري من 4 إلى 8 أرقام");
  if (p1 !== p2) return bad("الرقمان غير متطابقين");
  b.disabled = true;
  const { data, error } = await sb.rpc("staff_portal_set_pin", { p_id:f.dataset.ppid, p_pin:p1 });
  b.disabled = false;
  if (error) return writeFail(error);
  if (!data?.ok) return bad(data?.msg || "تعذّر الحفظ");
  closeDrawer(); toast("حُفظ الرقم السري الجديد، أبلغه لصاحب الحساب"); await paLoad(); render(); });
/* ARC-02: سجل hooks بدل الغلاف (_after189) */ hookOn("afterRender:chain", function(v){ paPinBtns(); }, "add189:ar1");
