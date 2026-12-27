/* ===== v75: «نشاط الموظفين» — what every employee did on a day (from the change log), hours, and «سجّل إنجازًا» ===== */
Object.assign(TITLES, { staffday:"نشاط الموظفين" });
S.sd = { day:null, rows:null };
const SD_T = { acts:"الأنشطة", khatibs:"خطب الجمعة (المساجد)", sermons:"سجل الخطب", refs:"الجاليات والمنسقين والوثائق", notes:"الملاحظات", tasks:"المهام", requests:"الطلبات الواردة", bookings:"حجوزات القاعات", permits:"التصاريح", docs:"الوثائق" };
/* COH-1: تسمية أفعال التدقيق من المصدر الموحّد (add400) عبر axLabel() بدل خريطة محلية */
const sdT = d => d ? kwClock(d) : "—";   /* COH-1: مصدر وقت الكويت الموحّد (add400) */
async function sdLoad(day){ if (S.sd.busy === day) return; S.sd.day = day; S.sd.rows = null; S.sd.busy = day; render();
  let rows; try { const { data, error } = await sb.rpc("staff_activity", { p_day:day }); rows = error ? [] : (data || []); } catch (_) { rows = []; }
  if (S.sd.busy !== day) return; /* وصل طلب أحدث (يوم آخر) فنتجاهل هذا الرد */
  S.sd.busy = null; S.sd.rows = rows; if (S.view === "staffday") render(); }
function sdHours(r){ if (!r.first) return 0; return Math.max(0.1, (+new Date(r.last) - +new Date(r.first)) / 36e5); }
function sdSummary(r){ const B = r.by || {}, L = [];
  const g = {}; for (const [k, n] of Object.entries(B)) { const [t, a] = k.split(":"); (g[t] = g[t] || []).push(`${axLabel(a)} ${n}`); }
  for (const [t, v] of Object.entries(g)) L.push(`${SD_T[t] || t}: ${v.join("، ")}`);
  if (r.tasks_done) L.push(`أنجز ${arCount(r.tasks_done, "مهمة", { acc:1 })}`); if (r.questions) L.push(`${arCount(r.questions, "سؤال")} وإجابة`); if (r.chats) L.push(arCount(r.chats, "رسالة"));
  return L; }
function vStaffDay(){ if (!S.admin) return `<div class="empty">هذه الصفحة لرئيس القسم ومدير النظام</div>`;
  const day = S.sd.day || TODAY; if (S.sd.day !== day || !S.sd.rows) { if (S.sd.busy !== day) setTimeout(() => sdLoad(day)); return `<div class="empty">جارٍ التحميل…</div>`; }
  const R = S.sd.rows.filter(r => r.n || r.tasks_done || r.questions || r.chats), idle = S.sd.rows.filter(r => !(r.n || r.tasks_done || r.questions || r.chats));
  return `<div class="toolbar"><button type="button" class="btn" data-sdday="${addDays(day, -1)}">› اليوم السابق</button><input type="date" class="f" id="sd-d" value="${day}" style="max-width:170px"><button type="button" class="btn" data-sdday="${addDays(day, 1)}"${day >= TODAY ? " disabled" : ""}>اليوم التالي ‹</button><span class="count">${arCount(R.length, "موظف")} ${arAgree(R.length, "عمل", "عملا", "عملوا")} · ${idle.length} بلا نشاط مسجّل</span></div>
  <div class="sd-l">${R.map(r => { const h = sdHours(r), S2 = sdSummary(r);
    return `<div class="panel sd-i"><div class="sd-h"><div><b>${esc(r.name)}</b> <span class="s">${r.role === "admin" ? "مدير" : "موظف"}</span></div>
      <div class="sd-k"><div><span>من</span><b class="num">${sdT(r.first)}</b></div><div><span>إلى</span><b class="num">${sdT(r.last)}</b></div><div><span>المدة</span><b class="num">${h ? (h < 1 ? Math.round(h * 60) + " د" : h.toFixed(1) + " س") : "—"}</b></div><div><span>تعديلات</span><b class="num">${r.n}</b></div></div></div>
      <ul class="sd-s">${S2.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
      ${(r.items || []).length ? `<details class="sd-d"><summary>التفاصيل (${r.items.length})</summary><div>${r.items.map(i => `<div><span class="num">${sdT(i.at)}</span> ${esc(axLabel(i.act))} · ${esc(SD_T[i.tbl] || i.tbl)} · ${esc(i.s || "")}</div>`).join("")}</div></details>` : ""}
      <div class="sd-f"><button type="button" class="btn btn-primary" data-sdach="${r.id}"><svg class="ei" aria-hidden="true"><use href="#i-star"/></svg>سجّل إنجازًا له</button></div></div>`; }).join("") || `<div class="empty">لا يوجد نشاط مسجّل في هذا اليوم</div>`}</div>
  ${idle.length ? `<div class="panel" style="margin-top:12px"><div class="panel-h"><h3>بلا نشاط مسجّل</h3></div><div class="panel-b">${idle.map(r => `<div class="sd-idle"><b>${esc(r.name)}</b><span class="s">آخر دخول: ${r.last_login ? fmt(String(r.last_login).slice(0, 10)) + " " + sdT(r.last_login) : "لم يدخل بعد"}</span></div>`).join("")}</div></div>` : ""}`; }
function sdAch(id){ const r = (S.sd.rows || []).find(x => x.id === id); if (!r) return; const h = sdHours(r);
  const det = `عمل يوم ${fmt(S.sd.day)} من ${sdT(r.first)} إلى ${sdT(r.last)} (نحو ${h < 1 ? arCount(Math.round(h * 60), "دقيقة", { acc:1 }) : arCount(h.toFixed(1), "ساعة", { acc:1 })}):\n` + sdSummary(r).map(x => "• " + x).join("\n");
  S.form = { kind:"sdach", id };
  openDrawer(`تسجيل إنجاز: ${esc(r.name)}`, `${fld("sa-t", "العنوان", `<input class="f" id="sa-t" placeholder="مثال: توزيع الموافقات القديمة على المنسقين">`)}${fld("sa-d", "التفاصيل", `<textarea class="f" id="sa-d" rows="7">${esc(det)}</textarea>`)}${fld("sa-n", "كلمة شكر (اختياري)", `<input class="f" id="sa-n" value="جهد مميز، شكرًا لك">`)}<span class="hint">يُسجَّل في «سجل إنجاز الموظفين» باسمه، ويصله إشعار، ويراه رئيس القسم والموظفون.</span>`,
    `<button class="btn btn-primary" data-sdsave>تسجيل الإنجاز</button><button class="btn btn-ghost" data-close>إلغاء</button>`); }
async function sdSave(btn){ const shut = drawerNow(); const F = S.form; const t = $("#sa-t").value.trim(); if (!t) return toast("اكتب عنوان الإنجاز"); btn.disabled = true;
  const { error } = await insNew("tasks", { id:formId(F), title:t, details:$("#sa-d").value.trim(), assignee:F.id, assigner:S.me.id, due:S.sd.day, prio:"عالية", status:"منجزة", done_at:F.at ||= new Date().toISOString(), link:"", done_note:$("#sa-n").value.trim() || null });
  if (error) { btn.disabled = false; return writeFail(error); } shut(); toast("سُجّل الإنجاز ✓"); try { loadTasks?.(); } catch (e) { logErr("add59:35", e); } }
document.addEventListener("click", ev => { const t = ev.target.closest("button"); if (!t) return; const D = t.dataset;
  if (D.sdday) return sdLoad(D.sdday); if (D.sdach) return sdAch(D.sdach); if (D.sdsave !== undefined) return sdSave(t); });
document.addEventListener("change", ev => { if (ev.target.id === "sd-d" && ev.target.value) sdLoad(ev.target.value); });

/* زر OneDrive العائم يظهر في صفحة «الحفظ في OneDrive» فقط */
/* ARC-02: سجل hooks بدل الغلاف (_afterRender61) */
hookOn("afterRender:chain", function(v){ document.body.dataset.view = v; }, "add59:ar2");
