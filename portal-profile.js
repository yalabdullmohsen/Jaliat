/* JL-PROFILE (طلب يوسف 2026-12-01): «تحديث بياناتي» في «حسابي» للشيخ والخطيب: الاسم ورقم الهاتف والرقم المدني، والآيبان للخطيب فقط.
   لا يُكتب شيء مباشرة: يُرسل «طلب تحديث بيانات» (الحالي مقابل الجديد) ويعتمده القسم من إنجاز (صفحة البوابة ← «تحديث البيانات»).
   الخادم: portal_me_profile وportal_me_profile_request وportal_me_profile_cancel (docs/migrations/2026-12-01_portal_profile_update.sql)،
   ويعيد الفحص نفسه ويرفض الآيبان لغير الخطيب. المنطق الصرف في PP (يُختبر في tools/tests/portal-profile.test.js). */
const PP = {
  num(t) { return String(t ?? "").replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6F0).replace(/\D/g, ""); },
  phone(t) { let v = PP.num(t); if (v.length === 13 && v.startsWith("00965")) v = v.slice(5); else if (v.length === 11 && v.startsWith("965")) v = v.slice(3); return v; },
  phoneOk(t) { return /^[24569]\d{7}$/.test(PP.phone(t)); },
  civilOk(t) { return /^\d{12}$/.test(PP.num(t)); },
  ibanNorm(t) { return String(t ?? "").replace(/\s/g, "").toUpperCase(); },
  /* آيبان كويتي: KW + رقمان + رمز البنك 4 أحرف + 22 خانة (30 خانة)، وباقي القسمة على 97 = 1 */
  ibanOk(t) { const i = PP.ibanNorm(t); if (!/^KW\d{2}[A-Z]{4}[A-Z0-9]{22}$/.test(i)) return false;
    const r = (i.slice(4) + i.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55); let m = 0; for (const d of r) m = (m * 10 + +d) % 97; return m === 1; },
  nameNorm(t) { return String(t ?? "").trim().replace(/\s+/g, " "); },
  nameOk(t) { const n = PP.nameNorm(t); return n.length >= 5 && n.length <= 80 && /^[؀-ۿA-Za-z .\x27-]+$/.test(n) && !/[0-9٠-٩۰-۹]/.test(n) && /[ء-يA-Za-z]/.test(n); },
  /* الحقول المتغيرة فقط؛ cur = البيانات الحالية (الاسم والهاتف)، والمدني والآيبان الحاليان مخفيان فيُرسلان متى كُتبا */
  build(v, cur, khatib) { const p = {}, c = cur || {};
    const n = PP.nameNorm(v.name); if (n && n !== c.name) { if (!PP.nameOk(n)) return { err: "اكتب الاسم كاملًا بحروف عربية أو لاتينية" }; p.name = n; }
    const ph = PP.phone(v.phone); if (ph && ph !== PP.phone(c.phone).slice(-8)) { if (!PP.phoneOk(ph)) return { err: "رقم الهاتف الكويتي 8 أرقام" }; p.phone = ph; }
    const cv = PP.num(v.civil); if (cv) { if (!PP.civilOk(cv)) return { err: "الرقم المدني 12 رقمًا" }; p.civil = cv; }
    const ib = PP.ibanNorm(v.iban); if (ib) { if (!khatib) return { err: "الآيبان للخطيب فقط" }; if (!PP.ibanOk(ib)) return { err: "الآيبان غير صحيح: KW ثم 28 خانة (30 خانة)" }; p.iban = ib; }
    if (!Object.keys(p).length) return { err: "لم تغيّر أي بيان" };
    return { p }; },
  /* رسائل الخادم تُترجم كذلك */
  MSGS: ["هذه الخدمة للخطيب والمحاضر", "لديك طلب تحديث قيد المراجعة، ألغه أولًا لتقديم طلب جديد", "طلبات كثيرة، حاول غدًا"],
};
if (typeof module !== "undefined") module.exports = PP;

if (typeof window !== "undefined" && typeof vMeSh === "function") (function () {
  const P = { d: null, busy: false, s: null };
  const LB = { name: "الاسم", phone: "رقم الهاتف", civil: "الرقم المدني", iban: "الآيبان" };
  document.addEventListener("pc:who", () => { P.d = P.s = null; P.busy = false; });
  function load() { if (P.busy) return; P.busy = true;
    rpc("portal_me_profile", { p_s: S_ }).then(j => { P.d = j && j.ok ? j : { ok: false }; P.busy = false; if (tab === "me") { const y = scrollY; draw(); scrollTo(0, y); } }).catch(() => { P.busy = false; }); }
  const row = (k, v) => '<div class="row"><div class="tx"><span class="sub">' + _t(LB[k]) + '</span><b><bdi dir="' + (k === "name" ? "auto" : "ltr") + '">' + e(v || "—") + '</bdi></b></div></div>';
  function status(L) { if (!L) return "";
    if (L.status === "pending") return '<div class="card note-card pp-st"><div class="tx"><b>' + _t("طلب تحديث بياناتك قيد المراجعة لدى القسم") + '</b><span>' +
      (L.fields || []).map(k => e(_t(LB[k])) + ': <bdi dir="' + (k === "name" ? "auto" : "ltr") + '">' + e((L.new || {})[k] || "") + '</bdi>').join(" · ") + '</span></div><button type="button" class="btn ghost sm" data-ppcancel>' + _t("إلغاء الطلب") + '</button></div>';
    if (L.status === "rejected") return '<p class="err pp-st">' + _t("لم يُعتمد طلب التحديث") + (L.reason ? ": " + e(L.reason) : "") + '</p>';
    if (L.status === "approved" && L.decided_at && Date.now() - new Date(L.decided_at) < 14 * 864e5) return '<div class="card note-card pp-st"><div class="tx"><b>' + _t("اعتُمد تحديث بياناتك") + '</b></div></div>';
    return ""; }
  function box() { if (P.s !== S_) { P.s = S_; P.d = null; } const d = P.d; if (!d) { load(); return '<div class="card pad" style="margin-top:10px">' + _t("جارٍ التحميل…") + '</div>'; } if (!d.ok) return "";
    const pend = d.last && d.last.status === "pending";
    return '<details class="card pad pp" style="margin-top:10px"' + (pend ? " open" : "") + '><summary>' + _t("تحديث بياناتي") + '</summary>' +
      '<div class="card list" style="margin:12px 0 0">' + row("name", d.name) + row("phone", d.phone) + row("civil", d.civil) + (d.khatib ? row("iban", d.iban) : "") + '</div>' + status(d.last) +
      (pend ? "" : '<form data-form="prof" style="display:grid;gap:12px;margin-top:12px"><p class="note">' + _t("اكتب الجديد فقط واترك ما لم يتغيّر فارغًا. يراجع القسم طلبك قبل اعتماده.") + '</p>' +
        field(_t("الاسم الجديد"), '<input id="pp-n" autocomplete="name" maxlength="80">', 1) +
        '<div class="g2">' + field(_t("رقم الهاتف الجديد"), '<input id="pp-p" inputmode="tel" dir="ltr" maxlength="15" placeholder="5xxxxxxx">', 1) +
        field(_t("الرقم المدني الجديد"), '<input id="pp-c" inputmode="numeric" dir="ltr" maxlength="12">', 1) + '</div>' +
        (d.khatib ? field(_t("الآيبان الجديد"), '<input id="pp-i" dir="ltr" maxlength="40" autocapitalize="characters" placeholder="KW00XXXX0000000000000000000000">', 1) : "") +
        errBox("erpp") + '<button class="btn p" type="submit">' + _t("إرسال للقسم") + '</button></form>') + '</details>'; }
  const _vMeSh = vMeSh;
  vMeSh = function () { return _vMeSh() + box(); };
  document.addEventListener("submit", async ev => { const f = ev.target; if (f.dataset.form !== "prof") return; ev.preventDefault();
    const v = id => ($(id) ? $(id).value : ""), b = f.querySelector('button[type="submit"]'), d = P.d || {};
    const r = PP.build({ name: v("pp-n"), phone: v("pp-p"), civil: v("pp-c"), iban: d.khatib ? v("pp-i") : "" }, d, !!d.khatib);
    if (r.err) return err(r.err, "erpp");
    b.disabled = true; try { const j = await rpc("portal_me_profile_request", { p_s: S_, p: r.p }); if (!j || j.ok === false) { b.disabled = false; return err((j && j.msg) || "تعذّر الإرسال", "erpp"); }
      P.d = null; done(null, _t("وصل طلب تحديث بياناتك"), _t("يراجعه القسم ويعتمده، وتظهر حالته في «حسابي».")); } catch (x) { b.disabled = false; err(x.message, "erpp"); } });
  document.addEventListener("click", async ev => { const t = ev.target.closest("[data-ppcancel]"); if (!t) return;
    if (t.dataset.sure !== "1") { t.dataset.sure = "1"; t.textContent = _t("اضغط للتأكيد"); return; }
    t.disabled = true; try { const j = await rpc("portal_me_profile_cancel", { p_s: S_ }); if (j && j.ok === false && j.msg) throw new Error(j.msg); P.d = null; load(); } catch (x) { t.disabled = false; t.dataset.sure = ""; t.textContent = _t(x.message); } });
})();
