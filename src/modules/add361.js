/* ================= v389 (طلبات يوسف 16/12/2026) =================
   1) جدول الخطباء: تحديد الجالية مع منسقها لكل مسجد بضغطة، ولوحة «مساجد وأنشطة لم يُحدد منسقها»؛ فتظهر للمنسق مساجده وخطباؤها وأنشطته.
   2) طلبات المنسقين فتح تسجيل درس: موافقة أو رفض من صفحة التسجيلات.
   3) تسجيل تراجع عنه المنسق قبل اطلاع القسم: يبقى محفوظًا بعلامة واضحة، ولا يُعد جديدًا. */
const CA = { asks:[] };
/* اسم جالية عام («الهندية – الأوردية») له أكثر من منسق: المرشحون منسقو المجموعة نفسها */
const caKey = s => String(s || "").replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
const caCands = cm => (S.comms || []).filter(c => c.group && caKey(c.group) === caKey(cm)).map(c => c.name);
const caOpen = cm => !commNames.includes(cm) && caCands(cm).length > 0;
const caOpts = (cm, first) => { const C = caCands(cm), R = commNames.filter(c => !C.includes(c)); return `<option value="">${esc(first)}</option>` + (C.length ? `<optgroup label="منسقو ${esc(cm)}">${C.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}</optgroup>` : "") + `<optgroup label="كل الجاليات">${R.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}</optgroup>`; };
function caPanel(){ if (!S.canWrite) return ""; const K = [...S.khatibs].filter(([, k]) => caOpen(k.comm)), A = S.E.filter(e => e.now && caOpen(e.comm)), by = new Map(); if (!K.length && !A.length) return "";
  const put = (cm, t, x) => { if (!by.has(cm)) by.set(cm, { k:[], a:[] }); by.get(cm)[t].push(x); }; K.forEach(x => put(x[1].comm, "k", x)); A.forEach(e => put(e.comm, "a", e));
  const row = (t, id, b, s, cm) => `<label class="ca-r"><span><b>${esc(b)}</b><span class="s">${esc(s)}</span></span><select class="f" data-ca="${esc(t + ":" + id)}" aria-label="${esc("منسق " + b)}">` + caOpts(cm, "حدد المنسق") + `</select></label>`;
  return `<details class="panel ca-p"${S.f.caop ? " open" : ""} data-cap><summary><b>لم يُحدد منسقها</b>${[K.length && arCount(K.length, "مسجد"), A.length && arCount(A.length, "نشاط")].filter(Boolean).map(x => `<span class="chip warn">${esc(x)}</span>`).join("")}<span class="s">تظهر الآن لكل منسقي الجالية كمشتركة. حدد منسق كل واحد لتظهر له وحده.</span></summary>` +
    [...by].map(([cm, v]) => `<section><h4>${esc(cm)}</h4>` + (v.k.length ? `<div class="ca-all"><span class="s">كل مساجد هذه الجالية لمنسق واحد</span><select class="f" data-caall="${esc(cm)}" aria-label="منسق كل المساجد">` + caOpts(cm, "اختر المنسق") + `</select></div>` : "") +
      `<div class="ca-g">` + v.k.map(([id, k]) => row("k", id, k.mosque || "مسجد", [k.area, k.pri && "الخطيب: " + k.pri].filter(Boolean).join(" · "), cm)).join("") + v.a.map(e => row("a", e.id, [e.type, e.lect].filter(Boolean).join(" · "), [e.mosName, daysText(e), e.time].filter(x => x && x !== "—").join(" · "), cm)).join("") + `</div></section>`).join("") + `</details>`; }
async function caSet(keys, comm){ for (const x of keys) { const i = x.indexOf(":"), t = x.slice(0, i), id = x.slice(i + 1);
    if (t === "k") { const k = S.khatibs.get(id); if (!k) continue; const v = { ...k, comm }; await T.put("khatibs", id, v); S.khatibs.set(id, v); }
    else { const a = S.acts.get(id); if (!a) continue; const v = { ...a, comm }; await T.put("acts", id, v); S.acts.set(id, v); } }
  derive(); }
document.addEventListener("change", async ev => { const t = ev.target, D = t.dataset || {}; if (!t.value || (!D.ca && !D.caall)) return; t.disabled = true;
  const keys = D.ca ? [D.ca] : [...S.khatibs].filter(([, k]) => k.comm === D.caall).map(([id]) => "k:" + id);
  if (D.caall && !(await uiDialog({ title:"تحديد المنسق", msg:`تُحدَّد ${arCount(keys.length, "مسجد")} من «${D.caall}» للمنسق «${t.value}».`, ok:"تحديد" }))) { t.disabled = false; t.value = ""; return; }
  try { await caSet(keys, t.value); S.f.caop = 1; const y = scrollY; render(); scrollTo(0, y); toast(`✓ حُدد المنسق: ${t.value}`); } catch (e) { t.disabled = false; writeFail(e); } });
document.addEventListener("toggle", ev => { if (ev.target.dataset?.cap !== undefined) S.f.caop = ev.target.open ? 1 : ""; }, true);
{ const _v = vKhatibs; vKhatibs = function(){ return caPanel() + _v(); }; }

/* ---------- طلبات فتح التسجيل ---------- */
const CA_WHY = { permit:"لم يصدر تصريح الدرس", approval:"لا موافقة مسجلة للدرس", ended:"انتهت موافقة الدرس", soon:"لم تبدأ مدة الموافقة" };
async function caLoad(){ const { data, error } = await sb.rpc("rec_open_list"); if (!error) CA.asks = Array.isArray(data) ? data : []; }
hookOn("boot9", () => { caLoad().then(() => { if ($("#drawer").hidden && S.view === "sermrec") render(); }).catch(e => logErr("add361:load", e)); }, "add361:boot");
{ const _l = srecLoad; srecLoad = async function(){ await Promise.all([_l.apply(this, arguments), caLoad()]); }; }
{ const _v = vSermRec; vSermRec = function(){ const L = CA.asks, all = S.srecs, live = all.filter(r => !r.proof?.withdrawn); let h; S.srecs = [...live, ...all.filter(r => r.proof?.withdrawn)]; try { h = _v(); } finally { S.srecs = all; } if (!L.length) return h;
  return `<section class="panel ca-o"><div class="panel-h"><h3>طلبات فتح تسجيل درس</h3><span class="chip warn">${esc(String(L.length))}</span></div>${L.map(x => `<article class="sw-r"><div class="sw-m"><b>${esc(x.label || "درس")}</b><span>${esc([x.by, x.comm].filter(Boolean).join(" · "))}</span><span>${esc("السبب: " + (x.reason || "—"))}</span><span class="s">${esc([CA_WHY[x.why] || "", "اليوم المطلوب " + fmt(x.due), "أُرسل " + fmtTime(x.at)].filter(Boolean).join(" · "))}</span></div>
    ${S.canWrite ? `<div class="sw-a"><input class="f" type="date" id="${esc("ca-d-" + x.id)}" value="${esc(x.due || TODAY)}" min="${esc(TODAY)}" aria-label="متاح حتى"><button type="button" class="btn btn-ok" data-caok="${esc(x.id)}">فتح التسجيل</button><button type="button" class="btn btn-ghost bad-t" data-cano="${esc(x.id)}">رفض</button></div>` : ""}</article>`).join("")}</section>` + h; }; }
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-caok],[data-cano]"); if (!t || t.disabled) return; const id = t.dataset.caok || t.dataset.cano, ok = !!t.dataset.caok; if (!ok && !t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "تأكيد الرفض"; return; }
  t.disabled = true; const { error } = await sb.rpc("rec_open_decide", { p_id:id, p_ok:ok, p_due:document.getElementById("ca-d-" + id)?.value || null }); if (error) { t.disabled = false; return toast(/[؀-ۿ]/.test(error.message || "") ? error.message : "تعذّر حفظ القرار، حاول مرة أخرى"); }
  await caLoad(); render(); toast(ok ? "✓ فُتح التسجيل وأُبلغ المنسق" : "رُفض الطلب وأُبلغ المنسق"); });
hookOn("afterRender:chain", function(){ if (S.view !== "sermrec") return; for (const r of S.srecs) if (r.proof?.withdrawn) { const b = document.getElementById("sra-" + r.id); if (b && !b.querySelector(".ca-w")) { b.insertAdjacentHTML("beforeend", `<span class="chip bad ca-w">${esc("تراجع عنه المنسق " + fmtTime(r.proof.withdrawn))}</span>`); b.closest(".sr-i")?.classList.remove("sr-new"); } } }, "add361:wd");
