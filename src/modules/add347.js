/* add347 (v367، طلب يوسف 15/12/2026): «حسابي»: كل موظف يغيّر اسمه الظاهر واسم المستخدم الذي يدخل به بنفسه
   (manage-users: rename_self). يظهر في أعلى نافذة كلمة المرور (زر الحساب في الشريط الجانبي) وفي لوحة الأوامر.
   اسم مستخدم مديري النظام ثابت لأن صلاحياتهم مربوطة به. */
const MY347_FIXED = ["yousef", "fayez", "esraa"];
function my347Box(){ const me = S.me || {}, fixed = MY347_FIXED.includes(me.username);
  return `<div class="panel my347"><h3>الاسم واسم المستخدم</h3>
    ${fld("my-name", "الاسم الكامل", `<input class="f" id="my-name" value="${esc(me.name || "")}" autocomplete="name">`)}
    ${fld("my-user", "اسم المستخدم للدخول (بالإنجليزي)", `<input class="f" id="my-user" dir="ltr" autocapitalize="none" spellcheck="false" value="${esc(me.username || "")}"${fixed ? " disabled" : ""}>`)}
    <span class="hint">${fixed ? "اسم مستخدم مديري النظام ثابت لأن الصلاحيات مربوطة به." : "بعد التغيير ادخل في المرة القادمة باسم المستخدم الجديد وكلمة المرور نفسها."}</span>
    <button type="button" class="btn btn-primary" data-mysave>حفظ الاسم واسم المستخدم</button></div><h3 class="my347-pw">تغيير كلمة المرور</h3>`; }
const _passForm347 = passForm;
passForm = function(){ const r = _passForm347.apply(this, arguments);
  const t = $("#drawer .drawer-h h3"); if (t) t.textContent = "حسابي";
  const b = $("#drawer .drawer-b"); if (b && !b.querySelector(".my347")) b.insertAdjacentHTML("afterbegin", my347Box());
  return r; };
async function my347Save(btn){
  const name = $("#my-name")?.value.trim(), user = $("#my-user")?.value.trim().toLowerCase(), me = S.me || {};
  const body = { action:"rename_self" }; if (name && name !== me.name) body.name = name; if (user && user !== me.username) body.username = user;
  if (!body.name && !body.username) return toast("لا يوجد تغيير");
  if (body.username && !/^[a-z0-9._-]{3,30}$/.test(body.username)) return toast("اسم المستخدم بحروف إنجليزية أو أرقام (3 أحرف على الأقل)");
  btn.disabled = true; const { data, error } = await sb.functions.invoke("manage-users", { body }).catch(e => ({ error:e })); btn.disabled = false;
  let m = data?.error; if (error && !m) { try { m = (await error.context.json()).error; } catch (_) { m = "تعذّر الحفظ، حاول مرة أخرى"; } }
  if (m) return toast(m);
  if (data?.name) me.name = data.name; if (data?.username) me.username = data.username;
  const p = (S.profiles || []).find(x => x.id === me.id); if (p) Object.assign(p, { name:me.name, username:me.username });
  toast(data?.username ? `حُفظ ✓ ادخل في المرة القادمة باسم المستخدم «${data.username}»` : "حُفظ الاسم ✓"); closeDrawer(); render();
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-mysave]"); if (b) { ev.preventDefault(); my347Save(b); } });
hookOn("palAll", A0 => { const A = A0; A.unshift({ g:"إجراءات", t:"حسابي: الاسم واسم المستخدم", s:"تغيير الاسم الظاهر واسم الدخول", ic:"i-users", run:passForm, txt:"حسابي تغيير اسم المستخدم الاسم يوزر username اعدادات" }); return A; }, "add347:pal");
hookOn("afterRender:chain", function(){ const p = $("#mypass"); if (p && p.title !== "حسابي: الاسم واسم المستخدم وكلمة المرور") p.title = "حسابي: الاسم واسم المستخدم وكلمة المرور"; }, "add347:t");
