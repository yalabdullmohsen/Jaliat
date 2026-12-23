/* ================= v390 (طلب يوسف 16/12/2026) =================
   موقع التسجيل: هل سُجّلت الخطبة أو الدرس في المسجد؟ يُعرض للموظف للتدقيق فقط، ولا يُرفض به تسجيل.
   المرجع: موقع المسجد الذي اعتمده القسم من تسجيل صحيح (mosque_geo)، وقبل اعتماده يُقارن بمنطقة المسجد تقريبًا. */
const GL = { m:new Map() };
/* مراكز المناطق تقريبية (GeoNames، رخصة CC BY 4.0) */
const GL_AREA = [["حولي", 29.3328, 48.0286], ["بيان", 29.3032, 48.0488], ["السالمية", 29.3339, 48.0761], ["الشامية", 29.3472, 47.9617], ["الرميثية", 29.3117, 48.0742], ["الرقة", 29.1458, 48.0947], ["الوفرة", 28.6392, 47.9306], ["المنقف", 29.0961, 48.1328], ["المهبولة", 29.145, 48.1303], ["الجهراء", 29.3375, 47.6581], ["الفنيطيس", 29.2253, 48.1017], ["الفحيحيل", 29.0825, 48.1303], ["الفنطاس", 29.1739, 48.1211], ["الفروانية", 29.2775, 47.9586], ["الأحمدي", 29.0769, 48.0839], ["الدسمة", 29.365, 48.0014], ["سلوى", 29.2958, 48.0786], ["المرقاب", 29.3656, 47.9781], ["الرابية", 29.295, 47.9331], ["صباح السالم", 29.2572, 48.0572], ["المسايل", 29.2393, 48.0886], ["أبو فطيرة", 29.1975, 48.1028]];
const GL_WHY = { denied:"لم يُسمح بالموقع على الجوال", timeout:"لم يلتقط الجوال الموقع", off:"الموقع مغلق في الجوال", none:"لم يصل موقع" };
const glDist = (a, b) => { const R = 6371000, t = Math.PI / 180, x = (b.lng - a.lng) * t * Math.cos((a.lat + b.lat) / 2 * t), y = (b.lat - a.lat) * t; return Math.round(R * Math.hypot(x, y)); };
const glTx = m => m < 1000 ? `${Math.round(m / 10) * 10} م` : `${(m / 1000).toFixed(1)} كم`;
const glArea = n => { const s = String(n || "").replace(/\(.*?\)|ق\s?\d+/g, "").trim(), x = GL_AREA.find(z => z[0] === s); return x ? { n:x[0], lat:x[1], lng:x[2] } : null; };
function glState(r){ const p = r.proof || {}, g = p.geo; if (!g) return null; if (g.lat === undefined) return { c:"warn", t:"بلا موقع", d:GL_WHY[g.err] || GL_WHY.none };
  const st = +new Date(p.started || r.recorded_at), en = +new Date(p.ended || st + (r.secs || 0) * 1000), at = +new Date(g.at), off = at < st - 9e5 ? Math.round((st - at) / 6e4) : at > en + 9e5 ? -Math.round((at - en) / 6e4) : 0;
  const when = off ? `، حُدد ${off > 0 ? "قبل التسجيل" : "بعد التسجيل"} بنحو ${arCount(Math.abs(off), "دقيقة")}` : "", acc = g.acc || 0, near = GL_AREA.map(x => ({ n:x[0], m:glDist(g, { lat:x[1], lng:x[2] }) })).sort((a, b) => a.m - b.m)[0], at0 = near && near.m < 3000 ? "قرب " + near.n : "موقع مسجّل", base = `دقة الموقع نحو ${glTx(acc)}${when}`;
  if (acc > 1500) return { c:"", t:"موقع غير دقيق", d:`${at0}. ${base}`, g };
  const ref = GL.m.get(r.mosque || ""); if (ref) { const m = glDist(g, ref); return m <= 250 + acc ? { c:off ? "warn" : "ok", t:"في المسجد", d:`يبعد نحو ${glTx(m)} عن موقع المسجد المعتمد. ${base}`, g, ref } : { c:"bad", t:`بعيد عن المسجد ${glTx(m)}`, d:`${at0}. ${base}`, g, ref }; }
  const ar = glArea((S.mosques.find(m => m.name === r.mosque) || {}).area); if (ar) { const m = glDist(g, ar); if (m > 6000 + acc) return { c:"warn", t:`بعيد عن منطقة المسجد`, d:`${at0}، والمسجد في ${ar.n} على بعد نحو ${glTx(m)}. ${base}`, g }; }
  return { c:"", t:at0, d:`لم يُعتمد موقع هذا المسجد بعد للمقارنة. ${base}`, g }; }
async function glLoad(){ const { data, error } = await sb.rpc("mosque_geo_list"); if (!error && Array.isArray(data)) GL.m = new Map(data.map(x => [x.mosque, { lat:+x.lat, lng:+x.lng }])); }
{ const _l = srecLoad; srecLoad = async function(){ await Promise.all([_l.apply(this, arguments), glLoad()]); }; }
hookOn("boot9", bootLate(() => { glLoad().then(() => { if ($("#drawer").hidden && S.view === "sermrec") render(); }).catch(e => logErr("add362:load", e)); }), "add362:boot");
hookOn("afterRender:chain", function(){ if (S.view !== "sermrec") return; for (const r of S.srecs) { const a = document.getElementById("sra-" + r.id), x = a && !a.parentElement.querySelector(".gl-b") && glState(r); if (!x) continue;
  const map = x.g ? `<button type="button" class="btn btn-ghost" data-glcp="${esc(x.g.lat + "," + x.g.lng)}">نسخ الموقع</button><a class="btn btn-ghost" target="_blank" rel="noopener noreferrer" href="${esc("https://www.google.com/maps?q=" + x.g.lat + "," + x.g.lng)}">فتح في الخرائط</a>` : "", can = S.canWrite && x.g && r.mosque && (x.g.acc || 9999) <= 200 && (!x.ref || x.c === "bad");
  a.insertAdjacentHTML("beforebegin", `<div class="gl-b"><span class="${esc("chip " + x.c)}">${esc(x.t)}</span><span class="s">${esc(x.d)}</span><span class="gl-a">` + map + (can ? `<button type="button" class="btn btn-ghost" data-glset="${esc(r.id)}">اعتماده موقعًا للمسجد</button>` : "") + `</span></div>`); } }, "add362:geo");
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-glset],[data-glcp]"); if (!t || t.disabled) return;
  /* v393: فتح خرائط Google بقرار المالك (س4، 16/12/2026)، يفتحها الموظف بضغطة */
  if (t.dataset.glcp) { try { await navigator.clipboard.writeText(t.dataset.glcp); toast("نُسخ الموقع، الصقه في تطبيق الخرائط"); } catch (_) { toast(t.dataset.glcp); } return; }
  const r = S.srecs.find(x => x.id === t.dataset.glset); if (!r) return;
  if (!(await uiDialog({ title:"موقع المسجد", msg:`يُعتمد موقع هذا التسجيل موقعًا لمسجد «${r.mosque}»، وتُقارن به كل تسجيلاته. اعتمده فقط إن تأكدت أن التسجيل من داخل المسجد.`, ok:"اعتماد" }))) return;
  t.disabled = true; const { error } = await sb.rpc("mosque_geo_set", { p_rec:r.id }); if (error) { t.disabled = false; return toast(/[؀-ۿ]/.test(error.message || "") ? error.message : "تعذّر الحفظ، حاول مرة أخرى"); } await glLoad(); render(); toast("✓ اعتُمد موقع المسجد"); });
