/* ===== v66: the permit opens only on its days and within its prayer period; default validity 6 months ===== */
const PD_ALL = [6, 0, 1, 2, 3, 4, 5];
const pdText = d => !d?.length || d.length === 7 ? "يوميًا" : "كل " + WEEK.filter(x => d.includes(x)).map(x => DAYS[x].replace(/^ال/, "")).join(" و");
hookOn("permitForm", (_r, preset, grant) => { if (S.form?.kind !== "permit") return;
  const act = preset?.act_id ? S.byId?.get(preset.act_id) : null;
  let days = preset?.days || (act ? (act.daily ? [...PD_ALL] : act.days || []) : []);
  if (!days.length) { const d = $("#p-date")?.value; if (d) days = [dOf(d).getDay()]; }
  $(".pr-pray-w")?.insertAdjacentHTML("afterend", `<div class="fld"><label>أيام الدرس <span class="s">(التصريح يفتح في هذه الأيام فقط)</span></label><div class="pd-days" id="pd-days">${pdBtns(days)}</div></div>`);
  const dur = $("#p-dur"); if (dur && !preset?.dur && !grant) dur.value = "180"; }, "add54:permitForm");
const pdBtns = days => PD_ALL.map(x => `<button type="button" class="pd-d${days.includes(x) ? " on" : ""}" data-pdd="${x}">${DAYS[x]}</button>`).join("");
const pdGet = () => [...document.querySelectorAll("#pd-days .pd-d.on")].map(b => +b.dataset.pdd);
document.addEventListener("click", ev => { const b = ev.target.closest("[data-pdd]"); if (!b) return; b.classList.toggle("on"); });
/* issue: store the days and show them with the prayer period («كل ثلاثاء وخميس، بعد صلاة المغرب») */

