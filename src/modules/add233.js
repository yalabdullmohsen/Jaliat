/* v233 (OPS-02): غرفة التحكم للمدير فوق «صحة النظام» (add216) بالأغلفة: اتجاهات 14 يومًا لكل مهمة مجدولة (نجاح/فشل/مدة) برسوم SVG خفيفة،
   سجل حوادث مجمّع (الفشل المتكرر حادثة واحدة بأول/آخر ظهور والتكرار والسبب الأرجح)، النسخ الاحتياطي، التكاملات، حجوم الجداول، وسجل التنظيف.
   المصدر control_room() في الخادم: قراءة فقط، للمدير فقط، أعداد ومقاييس بلا بيانات شخصية. لا يغيّر المراقبة القائمة ولا المهام. */
const CR_JOBS = { "jaliyat-daily-backup":"النسخة الاحتياطية اليومية", "jaliyat-dept-backup":"نسخ الأقسام", "jaliyat-backup-retention":"تنظيف النسخ القديمة",
  "jaliyat-dept-backup-retention":"تنظيف نسخ الأقسام", "jaliyat-health-check":"فحص الصحة كل ساعة", "jaliyat-daily-notify":"التنبيهات اليومية",
  "jaliyat-notif-maintain":"صيانة الإشعارات", "jaliyat-ops-retention":"احتفاظ سجلات التشغيل", "jaliyat-ops-summary":"ملخص التشغيل اليومي",
  "jaliyat-section-alert":"تنبيه الأقسام", "jaliyat-tasks-daily":"متابعة المهام اليومية", "jaliyat-weekly-digest":"الموجز الأسبوعي",
  "jaliyat-ai-retention":"تنظيف ذاكرة المساعد", "jaliyat-client-errors-retention":"تنظيف أخطاء المتصفح", "monthly-report":"التقرير الشهري",
  "portal-expiry-push":"تنبيه انتهاء التصاريح", "portal-sermon-window-push":"نافذة رفع الخطب",
  "portal-topic-push":"موضوع الخطبة الأسبوعي", "sermon-watch":"مراقبة الخطب" };
const CR_INTEG = { "counter-ingest":{ t:"استقبال الكاونتر", man:1 }, "ipc-forward":{ t:"التحويل للجنة التعريف (IPC)", man:1 }, "watheqa-sync":{ t:"مزامنة وثيقة", h:48 } };
const crJob = n => CR_JOBS[n] || n || "—";
const crNum = n => n == null ? "—" : Number(n).toLocaleString("en-US");
const crBytes = b => { b = Number(b) || 0; const u = ["ب","ك.ب","م.ب","ج.ب"]; let i = 0; while (b >= 1024 && i < 3) { b /= 1024; i++; } return `${b < 10 && i ? b.toFixed(1) : Math.round(b)} ${u[i]}`; };
const crAgeH = (t, now) => t ? (now - new Date(t).getTime()) / 36e5 : Infinity;
const crAge = (t, now) => arAgo(t, { now, none:"لا يوجد" }); /* v247: الدالة المركزية */
/* ملخص مهمة: النجاح والفشل ونسبة النجاح ومتوسط المدة في 14 يومًا */
function crJobStats(days){ let ok = 0, f = 0, ms = 0, n = 0; for (const d of days || []) { ok += d.ok || 0; f += d.f || 0; if (d.ms != null) { ms += Number(d.ms); n++; } }
  return { ok, f, rate: ok + f ? (f ? Math.min(99, Math.round(ok * 100 / (ok + f))) : 100) : null, ms: n ? Math.round(ms / n) : null }; }
/* رسم SVG خفيف: أعمدة مكدسة (نجاح أخضر، فشل أحمر) وخط المدة الذهبي؛ الاتجاه من اليمين (الأقدم) إلى اليسار (اليوم) مع RTL */
function crSpark(days){ const D = days || [], W = 168, H = 44, n = D.length || 1, bw = W / n, max = Math.max(1, ...D.map(d => (d.ok || 0) + (d.f || 0))),
    mm = Math.max(1, ...D.map(d => Number(d.ms) || 0)); let bars = "", pts = [];
  D.forEach((d, i) => { const x = W - (i + 1) * bw + 1, w = Math.max(1, bw - 2), tot = (d.ok || 0) + (d.f || 0), hOk = (d.ok || 0) / max * (H - 6), hF = (d.f || 0) / max * (H - 6);
    const tip = `${fmt(d.d)}: نجاح ${d.ok || 0}، فشل ${d.f || 0}${d.ms != null ? `، ${d.ms} م.ث` : ""}`;
    bars += `<g><title>${esc(tip)}</title>${tot ? "" : `<rect class="cr-z" x="${x.toFixed(1)}" y="${H - 2}" width="${w.toFixed(1)}" height="2"/>`}`
      + (hOk ? `<rect class="cr-ok" x="${x.toFixed(1)}" y="${(H - hOk).toFixed(1)}" width="${w.toFixed(1)}" height="${hOk.toFixed(1)}" rx="1"/>` : "")
      + (hF ? `<rect class="cr-f" x="${x.toFixed(1)}" y="${(H - hOk - hF).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(2, hF).toFixed(1)}" rx="1"/>` : "") + `</g>`;
    if (d.ms != null) pts.push(`${(x + w / 2).toFixed(1)},${(H - 2 - (Number(d.ms) / mm) * (H - 10)).toFixed(1)}`); });
  return `<svg class="cr-sp" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="اتجاه 14 يومًا">${bars}${pts.length > 1 ? `<polyline class="cr-ms" points="${pts.join(" ")}"/>` : ""}</svg>`; }
/* دمج حوادث cron وأحداث الصحة في سجل واحد: المفتوح أولًا ثم الأحدث */
function crIncidents(inc){ const L = [];
  for (const i of inc?.cron || []) L.push({ src:crJob(i.job), kind:"مهمة مجدولة", pattern:i.pattern, cause:i.cause, hits:i.hits, first:i.first_seen, last:i.last_seen, open:!!i.open, sev:i.open ? "حرج" : "تحذير" });
  for (const e of inc?.health || []) L.push({ src:e.source, kind:"فحص الصحة", pattern:e.pattern, cause:e.cause, hits:e.hits, first:e.first_seen, last:e.last_seen, open:!!e.open, sev:e.severity || "تحذير" });
  return L.sort((a, b) => (b.open - a.open) || String(b.last || "").localeCompare(String(a.last || ""))); }
/* حالة التكامل: ok / warn / bad / idle بحسب آخر نشاط والفشل والطلبات العالقة */
function crIntegState(i, now){ const c = CR_INTEG[i.key] || { h:72 }, h = crAgeH(i.last, now);
  if (!isFinite(h)) return { s:"idle", why:"لا نشاط مسجّل" };
  if ((i.stale || 0) > 0) return { s:"bad", why:`${arCount(i.stale, "طلب", { adj:"عالق" })} أكثر من 15 دقيقة` };
  if (h > 7 * 24 && !c.man) return { s:"bad", why:"لا نشاط منذ أكثر من أسبوع" };
  if ((i.fail_7d || 0) > 0) return { s:"warn", why:`فشل ${arCount(i.fail_7d, "مرة", { acc:1 })} في 7 أيام${i.cause ? ` · ${i.cause}` : ""}` };
  if (c.man) return { s:"ok", why:"يُحدَّث بطلبك" };   /* أمر يوسف 28/12/2026: لا تحديث تلقائي، فطول المدة ليس عطلًا */
  if (h > c.h) return { s:"warn", why:`لا نشاط منذ ${arCount(Math.round(h), "ساعة", { acc:1 })}` };
  return { s:"ok", why:"يعمل" }; }
function crBackupState(b, now){ const h = crAgeH(b?.last_ok, now);
  if (!isFinite(h) || h > 48) return "bad"; if (h > 26 || (b.job_last_fail && new Date(b.job_last_fail) > new Date(b.last_ok))) return "warn"; return "ok"; }
const CR_CHIP = { ok:"chip ok", warn:"chip warn", bad:"chip bad", idle:"chip" }, CR_TXT = { ok:"سليم", warn:"انتبه", bad:"متعطل", idle:"خامل" };

function crRender(r){ const now = Date.now(), inc = crIncidents(r.incidents), open = inc.filter(i => i.open),
    T = (r.trends || []).map(t => ({ ...t, st:crJobStats(t.days) })).sort((a, b) => (b.st.f - a.st.f) || crJob(a.job).localeCompare(crJob(b.job), "ar")),
    failing = T.filter(t => t.st.f > 0).length, IG = (r.integrations || []).map(i => ({ ...i, ...crIntegState(i, now) })),
    bst = crBackupState(r.backup || {}, now), igBad = IG.filter(i => i.s === "bad" || i.s === "warn").length, maxB = Math.max(1, ...(r.sizes || []).map(s => s.bytes || 0));
  const kpi = (k, label, val, sub) => `<div class="kpi cr-k" style="--k:var(--${k})"><span>${label}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ""}</div>`;
  const incRows = inc.map(i => `<tr class="${i.open ? "cr-open" : ""}"><td><span class="${i.open ? "chip bad" : "chip"}">${i.open ? "مفتوحة" : "مغلقة"}</span></td>
    <td><b>${esc(i.src)}</b><div class="s">${esc(i.kind)}</div></td><td><span class="chip gold">${esc(i.cause || "—")}</span><div class="s cr-pat" dir="auto">${esc(i.pattern || "")}</div></td>
    <td class="cr-n" data-l="التكرار">${crNum(i.hits)}</td><td class="cr-t" data-l="أول ظهور">${esc(hcT(i.first))}</td><td class="cr-t" data-l="آخر ظهور">${esc(hcT(i.last))}</td></tr>`).join("");
  const trend = T.map(t => `<div class="cr-job${t.st.f ? " bad" : ""}"><div class="cr-jh"><b title="${esc(t.job)}">${esc(crJob(t.job))}</b><span class="${t.st.f ? "chip bad" : "chip ok"}">${t.st.rate == null ? "لا تشغيل" : `${t.st.rate}%`}</span></div>
    ${crSpark(t.days)}<div class="cr-jf"><span>${crNum(t.st.ok)} نجاح</span><span>${crNum(t.st.f)} فشل</span><span>${t.st.ms == null ? "—" : `${crNum(t.st.ms)} م.ث`}</span><span dir="ltr" class="cr-sch">${esc(t.schedule || "")}</span></div></div>`).join("");
  const b = r.backup || {};
  const integ = IG.map(i => `<div class="cr-card ${i.s}"><div class="cr-jh"><b>${esc(CR_INTEG[i.key]?.t || i.key)}</b><span class="${CR_CHIP[i.s]}">${CR_TXT[i.s]}</span></div>
    <dl class="cr-dl"><dt>آخر نشاط</dt><dd>${esc(crAge(i.last, now))}</dd><dt>آخر 24 ساعة</dt><dd>${crNum(i.n_1d)}</dd><dt>آخر 7 أيام</dt><dd>${crNum(i.n_7d)}</dd>
    ${i.fail_7d != null ? `<dt>فشل 7 أيام</dt><dd>${crNum(i.fail_7d)}</dd>` : ""}${i.last_fail ? `<dt>آخر فشل</dt><dd>${esc(hcT(i.last_fail))}</dd>` : ""}</dl><div class="s">${esc(i.why)}</div></div>`).join("");
  const sizes = (r.sizes || []).map(s => `<div class="cr-sz"><span dir="ltr">${esc(s.t)}</span><i><u style="width:${Math.max(2, Math.round((s.bytes || 0) * 100 / maxB))}%"></u></i><b>${crBytes(s.bytes)}</b><small>${arCount(crNum(s.rows), "صف")}</small></div>`).join("");
  const clean = (r.cleanup || []).map(c => `<tr><td class="cr-t">${esc(hcT(c.at))}</td><td dir="ltr">${esc(c.target)}</td><td>${esc(c.rule || "")}</td><td class="cr-n">${crNum(c.deleted)}</td><td class="cr-n">${crNum(c.skipped_open)}</td></tr>`).join("");
  return `<div class="cr-bar"><h3>غرفة التحكم</h3><span class="s">آخر قراءة ${esc(hcT(r.checked_at))} · قراءة فقط</span><button type="button" class="btn btn-ghost cr-re" data-cr-reload>تحديث</button></div>
  <div class="kpis cr-kpis">${kpi(open.length ? "bad" : "ok", "حوادث مفتوحة", crNum(open.length), `${crNum(inc.length)} في 30 يومًا`)}
    ${kpi(failing ? "warn" : "ok", "مهام بها فشل", `${crNum(failing)}/${crNum(T.length)}`, "آخر 14 يومًا")}
    ${kpi(bst, "آخر نسخة احتياطية", esc(crAge(b.last_ok, now)), `${arCount(crNum(b.count_7d), "نسخة")} في 7 أيام`)}
    ${kpi(igBad ? "warn" : "ok", "التكاملات", `${crNum(IG.length - igBad)}/${crNum(IG.length)}`, igBad ? "تحتاج انتباهًا" : "كلها تعمل")}
    ${kpi("primary", "حجم القاعدة", crBytes(r.db_bytes), "")}</div>
  <section class="cr-sec"><h4>سجل الحوادث المجمّع</h4><p class="s">الفشل المتكرر بالنمط نفسه يظهر حادثة واحدة بعدد تكراره وأول وآخر ظهور والسبب الأرجح.</p>
    <div class="cr-scroll"><table class="tbl cr-tbl cr-inc"><thead><tr><th>الحالة</th><th>المصدر</th><th>السبب الأرجح والنمط</th><th>التكرار</th><th>أول ظهور</th><th>آخر ظهور</th></tr></thead>
    <tbody>${incRows || `<tr><td colspan="6"><div class="cr-none">لا حوادث في آخر 30 يومًا</div></td></tr>`}</tbody></table></div></section>
  <section class="cr-sec"><h4>اتجاهات المهام المجدولة (14 يومًا)</h4><p class="s cr-leg"><i class="cr-lok"></i>نجاح <i class="cr-lf"></i>فشل <i class="cr-lms"></i>متوسط المدة · الأحدث يسارًا</p>
    <div class="cr-grid">${trend || `<div class="cr-none">لا مهام</div>`}</div></section>
  <section class="cr-sec"><h4>التكاملات</h4><div class="cr-ig">${integ}</div></section>
  <div class="cr-two"><section class="cr-sec"><h4>النسخ الاحتياطي</h4><div class="cr-card ${bst}"><div class="cr-jh"><b>النسخة الكاملة اليومية</b><span class="${CR_CHIP[bst]}">${CR_TXT[bst]}</span></div>
    <dl class="cr-dl"><dt>آخر نجاح</dt><dd>${esc(hcT(b.last_ok))}</dd><dt>نسخ 7 أيام</dt><dd>${crNum(b.count_7d)}</dd><dt>المحفوظ</dt><dd>${arCount(crNum(b.kept), "نسخة")}</dd>
    <dt>نسخ الأقسام</dt><dd>${arCount(crNum(b.dept_count_1d), "قسم")} آخر يوم · ${esc(crAge(b.dept_last_ok, now))}</dd><dt>الحجم</dt><dd>${crBytes(b.bytes)}</dd>
    <dt>آخر فشل للمهمة</dt><dd>${b.job_last_fail ? esc(hcT(b.job_last_fail)) : "لا يوجد"}</dd></dl></div>${crHbCard(r.heartbeat, now)}</section>
    <section class="cr-sec"><h4>حجم الجداول الأساسية</h4><div class="cr-szs">${sizes}</div></section></div>
  <section class="cr-sec"><h4>سجل التنظيف الآلي</h4><div class="cr-scroll"><table class="tbl cr-tbl"><thead><tr><th>الوقت</th><th>الهدف</th><th>القاعدة</th><th>حُذف</th><th>مستثنى</th></tr></thead>
    <tbody>${clean || `<tr><td colspan="5"><div class="cr-none">لم يُحذف شيء بعد (أول تنظيف متوقع منتصف يناير 2027)</div></td></tr>`}</tbody></table></div></section>
  <h3 class="cr-old">تفاصيل صحة النظام</h3>`; }

async function crMount(){ const body = document.querySelector("#drawer .drawer-b"); if (!body) return;
  let box = body.querySelector(".cr-root"); if (!box) { box = document.createElement("div"); box.className = "cr-root"; body.prepend(box); }
  const h = document.querySelector("#drawer .drawer-h h3"); if (h) h.textContent = "غرفة التحكم وصحة النظام";
  box.innerHTML = `<div class="cr-none">جارٍ تحميل غرفة التحكم…</div>`;
  const { data, error } = await sb.rpc("control_room");
  if (!box.isConnected) return;
  if (error || !data) { box.innerHTML = `<div class="cr-none">تعذّر تحميل غرفة التحكم${error?.message ? `: ${esc(error.message)}` : ""}. تفاصيل الصحة أدناه تعمل كالمعتاد.</div>`; return; }
  box.innerHTML = data.scope === "dept" ? crDeptRender(data) : crRender(data); }
/* v250: مدير القسم يرى مؤشرات عامة فقط؛ الرؤية الشاملة لمديري الإدارة العامة */
function crDeptRender(r){ const b = r.backup || {}, t = x => x ? fmtTime(x) : "—";
  return `<div class="panel"><div class="check"><b>مؤشرات عامة لقسمك</b><span>تفاصيل المهام والحوادث والتكاملات وحجوم الجداول لمديري الإدارة العامة.</span></div>
    <div class="kpis"><div class="kpi"><span>آخر نسخة احتياطية</span><b class="num">${esc(t(b.last_ok))}</b></div><div class="kpi"><span>نسخ آخر 7 أيام</span><b class="num">${b.count_7d ?? "—"}</b></div><div class="kpi"><span>آخر نسخة للقسم</span><b class="num">${esc(t(b.dept_last_ok))}</b></div></div></div>`; }
async function healthOpen(){ await healthOpen0(); if (S.admin && !$("#drawer").hidden) await crMount(); }
hookOn("palAll", A0 => { const A = A0; if (S.admin) A.push({ g:"إجراءات", t:"غرفة التحكم", s:"اتجاهات المهام والحوادث والنسخ والتكاملات", ic:"i-lock", run:healthOpen, txt:"غرفة التحكم لوحة تشغيل اتجاهات حوادث تكاملات حجم الجداول وثيقة كاونتر" }); return A; }, "add233:_palAll233");
document.addEventListener("click", ev => { if (ev.target.closest("[data-cr-reload]")) { ev.preventDefault(); crMount(); } });
