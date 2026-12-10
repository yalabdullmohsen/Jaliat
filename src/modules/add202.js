/* ================= v202 (JL-SIDEFOOT، طلب يوسف 06/12/2026): «الزحمة الجانبية، حسّنها ونظّفها» =================
   أسفل القائمة الجانبية كان مزدحمًا: اسمك مكرر مرتين (في «المتصلون» وفي بطاقتك)، والمسمى يلتف على ثلاثة أسطر،
   والأزرار مكدّسة صفوفًا. الترتيب الجديد، من الأعلى:
   1) إكسل · الوضع الليلي (صف واحد صغير)
   2) بطاقتك: الاسم والمسمى في سطر لكل منهما، وبجانبها زرا «كلمة المرور» و«خروج» أيقونتين
   3) المتصلون الآن: سطر واحد، وأسماء غيرك فقط (المسمى عند الوقوف على الاسم)
   4) الاقتراحات · طلب إضافة (صف واحد)
   5) الإصدار وسطر الحقوق بخط صغير هادئ
   يعمل بعد كل عرض فيبقى مرتبًا مهما أضافت الوحدات الأخرى، ولا يغيّر أي زر أو وظيفة (نفس المعرّفات). ================= */
(function sideFootCSS(){ if (document.getElementById("sf202-css")) return;
  document.head.insertAdjacentHTML("beforeend", `<style id="sf202-css">
.side-foot{gap:8px!important;padding-top:10px!important;min-width:0}
.side-foot>*{min-width:0;max-width:100%}
.side-foot .side-tools .btn{min-width:0;overflow:hidden;text-overflow:ellipsis}
.side-foot .btn{min-height:34px;padding-block:6px;font-size:13px}
.side-foot .me{gap:8px;padding:6px 8px;border-radius:12px;background:color-mix(in srgb,currentColor 6%,transparent)}
.side-foot .me>div{flex:1;min-width:0}
.side-foot #me-name{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-weight:700;font-size:13px;line-height:1.45}
.side-foot #me-role{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.side-foot .me .sf-ib{flex:none;width:32px;height:32px;min-height:32px;padding:0;display:grid;place-items:center;border-radius:9px}
.side-foot .me .sf-ib svg{width:16px;height:16px}
.side-foot .me .sf-ib{font-size:0;gap:0}
.side-foot .me .sf-ib span{display:none}
.side-foot .online{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:0 2px;font-size:12px}
.side-foot .online .ol-h{display:flex;align-items:center;gap:6px;color:var(--side-muted)}
.side-foot .online .ol-h i,.side-foot .online .ou i{width:7px;height:7px;border-radius:50%;background:#2fb67c;display:inline-block;flex:none}
.side-foot .online .ou{display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:2px 8px;border-radius:99px;background:color-mix(in srgb,currentColor 7%,transparent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.side-foot .online .ou small{display:none}
.side-foot .sf-links{display:flex;gap:8px}
.side-foot .sf-links .btn{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12.5px;padding-inline:6px}
.side-foot .sf-meta{display:grid;gap:2px;text-align:center;font-size:11px;color:var(--side-muted);line-height:1.6}
.side-foot .sf-meta .app-ver,.side-foot .sf-meta .ij-copy-inline{font-size:11px;margin:0;padding:0;border:0;background:none;color:inherit}
.shell.mini .side-foot .me{flex-direction:column;background:none;padding:0}
.shell.mini .side-foot .sf-links{flex-direction:column}
.shell.mini .side-foot .sf-meta,.shell.mini .side-foot .online{display:none}
<\/style>`); })(); /* الشرطة المائلة قبل /style مقصودة: مُصغِّر البناء يقطع عند أول وسم إغلاق للأنماط */

/* المتصلون: أنت لست في القائمة (اسمك في بطاقتك)، والمسمى عند الوقوف على الاسم */
renderOnline = function(){ const el = $("#online"); if (!el) return; const others = (S.online || []).filter(id => id !== S.me?.id);
  el.innerHTML = `<span class="ol-h"><i></i>${others.length ? `المتصلون الآن: ${others.length + 1}` : "متصل الآن: أنت فقط"}</span>` +
    others.slice(0, 6).map(id => `<span class="ou" title="${esc(whoTitle(id) || "")}"><i></i>${esc(String(whoName(id) || "").split(/\s+/).slice(0, 2).join(" "))}</span>`).join("") +
    (others.length > 6 ? `<span class="ou">+${others.length - 6}</span>` : ""); };

function sideFootTidy(){ const f = document.querySelector("#side .side-foot"); if (!f) return;
  /* 2) بطاقتك: المسمى وحده بلا تكرار، وزرا كلمة المرور والخروج داخلها */
  const me = f.querySelector(".me"), pw = $("#mypass"), lo = $("#logout");
  const role = $("#me-role"); if (role && S.me?.title && role.textContent !== S.me.title) role.textContent = S.me.title;
  if (me && pw && lo && pw.parentElement !== me) { const row = pw.parentElement;
    if (!pw.querySelector("svg")) pw.insertAdjacentHTML("afterbegin", `<svg><use href="#i-lock"/></svg>`);
    if (!lo.querySelector("svg")) lo.insertAdjacentHTML("afterbegin", `<svg><use href="#i-ext"/></svg>`);
    [pw, lo].forEach(b => [...b.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) { const sp = document.createElement("span"); sp.textContent = n.textContent.trim(); n.replaceWith(sp); } }));
    pw.className = lo.className = "btn sf-ib"; pw.style.flex = lo.style.flex = ""; pw.title = "تغيير كلمة المرور"; lo.title = "خروج";
    me.append(pw, lo); if (row && !row.children.length) row.remove(); }
  [pw, lo].forEach(b => b && b.classList.contains("sf-ib") && [...b.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) { const sp = document.createElement("span"); sp.textContent = n.textContent.trim(); n.replaceWith(sp); } }));
  /* 3) المتصلون تحت البطاقة */
  const on = $("#online"); if (on && me && on.previousElementSibling !== me) me.after(on);
  /* 4) الاقتراحات وطلب الإضافة في صف واحد */
  const sg = $("#sugg-btn"), rq = f.querySelector("[data-dpfreq]");
  if (sg || rq) { let L = f.querySelector(".sf-links"); if (!L) { L = document.createElement("div"); L.className = "sf-links"; }
    [sg, rq].forEach(b => { if (b && b.parentElement !== L) L.append(b); }); if (rq) { rq.title = "طلب إضافة للنظام"; if (!rq.dataset.sf) { rq.dataset.sf = 1; rq.innerHTML = `${icon("i-spark")} طلب إضافة`; } }
    (on || me) ? (on || me).after(L) : f.append(L); }
  /* 5) الإصدار والحقوق في الأسفل */
  const ver = $("#app-ver"), cp = f.querySelector(".ij-copy-inline");
  if (ver || cp) { let M = f.querySelector(".sf-meta"); if (!M) { M = document.createElement("div"); M.className = "sf-meta"; }
    [ver, cp].forEach(x => { if (x && x.parentElement !== M) M.append(x); }); if (M.parentElement !== f || f.lastElementChild !== M) f.append(M); } }
hookOn("afterRender", () => sideFootTidy(), "add202:sideFootTidy");   /* ARC-02 (v256): الخطأ يُسجَّل عبر hookRun بدل ابتلاعه */
setTimeout(() => { try { renderOnline(); sideFootTidy(); } catch (e) { logErr("add202:67", e); } }, 0);
setTimeout(() => { try { sideFootTidy(); } catch (e) { logErr("add202:68", e); } }, 2500); /* بعد سطر الحقوق (brand.js مؤجَّل) */
