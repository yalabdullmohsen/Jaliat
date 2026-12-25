
/* ================= v402 (أمر يوسف 16/12/2026): «كل شيء مترابط، والتعديل واحد» =================
   الانتقال نفسه في الخادم (act_link_sync، ref_link_sync، permit_link_back، booking_link)، وهنا يظهر سجله: ماذا تغيّر، ومن أين جاء، ومن عدّل.
   المصدر الواحد: النشاط وموافقته ومسجده ومنسقه. التصريح والحجز والبوابة تتبعه. */
const SERM_SINCE = "2027-01-01";   /* الخطب والمكافآت: الاعتماد بالنظام من هذا التاريخ، ولا تنبيه نقص قبله (tracking_epochs.rewards) */
const LK_F = { sheikh:"المحاضر", lect:"المحاضر", mosque:"المسجد", time:"الوقت", days:"", daily:"", comm:"الجالية والمنسق", coord:"المنسق", phone:"", until:"ينتهي", end:"نهاية الموافقة", lang:"اللغة", topic:"الموضوع", kind:"النوع", gov:"المحافظة", note:"", prayer:"", t_from:"", t_to:"", time_mode:"" };
const lkTxt = (k, v) => v == null || v === "" ? "بلا" : k === "until" || k === "end" ? fmt(String(v)) : k === "coord" ? (typeof v === "object" ? v.name || "بلا" : String(v)) : k === "mosque" && /^m\d+$/.test(String(v)) ? (S.mosques.find?.(m => m.id === v)?.name || String(v)) : typeof v === "object" ? "" : String(v);
const lkItem = r => { const L = Object.keys(r.after || {}).filter(k => LK_F[k]).map(k => `<span class="lk-f"><b>${esc(LK_F[k])}</b> ${esc(lkTxt(k, (r.before || {})[k]))} ← ${esc(lkTxt(k, r.after[k]))}</span>`);
  return `<li><span class="s">${esc([fmtTime(r.at), r.why, r.by ? whoName(r.by) : "النظام"].filter(Boolean).join(" · "))}</span>` + L.join("") + (r.err ? `<span class="chip bad">${esc("لم ينتقل، راجعه: " + r.err)}</span>` : "") + `</li>`; };
async function lkShow(kind, tbl, id){ if (!id) return; const { data, error } = await sb.from("link_changes").select("*").eq("tbl", tbl).eq("row_id", String(id)).order("id", { ascending:false }).limit(20); if (error) return logErr("add369:log", error);
  const b = $(".drawer-b"); if (!(data || []).length || !b || !S.form || S.form.kind !== kind || S.form.id !== id || b.querySelector(".lk-log")) return;
  b.insertAdjacentHTML("beforeend", `<details class="lk-log"><summary>${esc("سجل التغييرات المنتقلة تلقائيًا")} <span class="chip">${esc(String(data.length))}</span></summary><ol>` + data.map(lkItem).join("") + `</ol></details>`); }
/* نوافذ النشاط والتصريح والحجز: تُفتح ثم يظهر سجل تغييراتها */
const lkAfter = (r, kind, tbl, id) => { if (id) Promise.resolve(r).then(() => setTimeout(() => { hookRun("lkAfter", kind, id); lkShow(kind, tbl, id); }, 60), () => {}); return r; };
function actForm(id){ return lkAfter(actFormPc(...arguments), "act", "acts", id); }
function permitView(id){ return lkAfter(permitOpen(id), "permitv", "permits", id); }
function bkForm(id){ return lkAfter(bkFormPc(...arguments), "bk", "bookings", id); }
/* أيقونة «التعاميم» لكل موظف: في الشريط العلوي على الحاسوب، وبجانب الترحيب في الرئيسية على الجوال حيث لا يتسع الشريط. وعند من يعتمد (سياسة الخادم) عدد ما ينتظر اعتماده */
const CIRC_SVG = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h3l8 4V6l-8 4H4z"/><path d="M18.5 9.5a4 4 0 010 5M8 14.5V19h2.5v-3.6"/></svg>`;
function circIcon(v){ if (!S.me || !circCan()) return; const at = $("#bell") || $("#add-act"), view = $("#view");
  if (!$("#circ-b") && at) at.insertAdjacentHTML("beforebegin", `<button class="btn bell" id="circ-b" type="button" data-circgo title="التعاميم" aria-label="التعاميم">` + CIRC_SVG + `<span class="bn" hidden></span></button>`);
  const hd = v === "home" && view && view.querySelector(".hf-h"); if (hd && !$("#circ-q")) hd.insertAdjacentHTML("beforeend", `<button class="btn btn-ghost" id="circ-q" type="button" data-circgo>` + CIRC_SVG + `<span>التعاميم</span><span class="bn" hidden></span></button>`);
  const n = circApprover() ? circWait().length : 0; document.querySelectorAll("[data-circgo] .bn").forEach(s => { s.textContent = n ? String(n) : ""; s.hidden = !n; }); }
hookOn("afterRender:chain", circIcon, "add369:icon");
document.addEventListener("click", ev => { if (!(ev.target.closest && ev.target.closest("[data-circgo]"))) return; CIRC.loaded = false; go("circ"); });
