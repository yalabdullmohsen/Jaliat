/* ================= v205 (JL-NADWA، طلب يوسف 08/12/2026): «أضف ندوة في الأنشطة تصبح للقاعات».
   1) نوع نشاط رابع «ندوة» في كل الأماكن (النموذج، الفلاتر، التقويم، الإحصائيات).
   2) الندوة مكانها قاعة لا مسجد: عند اختيار «ندوة» يتحول حقل المسجد إلى «القاعة» (قائمة القاعات نفسها) مع وقت من/إلى بالساعة.
   3) حفظ الندوة يحجز القاعة تلقائيًا في «حجز القاعات» (ويحدّث الحجز عند التعديل)، ويمنع الحفظ إن كانت القاعة محجوزة بالوقت نفسه.
   المكان يُحفظ في النشاط mosque = "hall:<id>" فيعمل كشف التعارض بين ندوتين في القاعة نفسها كما يعمل للمساجد. */
const NADWA = "ندوة";
if (!TYPES.includes(NADWA)) TYPES.push(NADWA);
TK[NADWA] = "gold"; TPL[NADWA] = "ندوات"; TCOUNT[NADWA] = { one:"ندوة واحدة", two:"ندوتان", few:"ندوات", many:"ندوة", s:"ندوة" };
const isHallMos = m => String(m || "").startsWith("hall:");
const hallOfMos = m => isHallMos(m) ? String(m).slice(5) : "";

/* المكان في كل العروض: اسم القاعة ومبناها بدل «مسجد …» */
function effAct(id, a){
  if (isHallMos(a.mosque) && !mosBy[a.mosque]) { const h = hallBy[hallOfMos(a.mosque)]; if (h) mosBy[a.mosque] = { id:a.mosque, name:`${h.name}، ${h.venue}`, area:h.venue, gov:a.gov || "العاصمة", hall:true }; }
  const e = effAct0(id, a); if (isHallMos(a.mosque)) { const h = hallBy[hallOfMos(a.mosque)]; if (h) { e.mosName = hallName(h.id); e.area = h.venue; } }
  e.grp = actGroup(e.st); return e; }

function ndToggle(){ const nd = S.form?.kind === "act" && S.form.type === NADWA;
  const mosRow = $("#f-mos")?.closest(".two"), box = $("#f-nd"); if (!mosRow || !box) return;
  mosRow.hidden = nd; box.hidden = !nd; const nm = $("#newmos"); if (nm && nd) nm.hidden = true;
  const tRow = $("#f-time")?.closest(".two"); if (tRow) tRow.hidden = nd;
  const dRow = $("#f-days")?.closest(".fld"); if (dRow) dRow.hidden = nd;
  const rp = $("#f-rep")?.closest(".fld"); if (rp) rp.hidden = nd;
  const e = $("#f-end")?.closest(".fld"); if (e) e.hidden = nd;
  const s = $("#f-start")?.closest(".fld")?.querySelector(".lbl,label"); if (s) s.textContent = nd ? "تاريخ الندوة" : "من تاريخ"; }
/* التكرار: كل أسبوع أو أسبوع محدد من الشهر. قبل v701 لم يكن في النموذج، فكان تعديل نشاط شهري يعيده أسبوعيًا */
hookOn("actForm", (_r, id, preset) => { const days = $("#f-days")?.closest(".fld"); if (S.form?.kind !== "act" || !days) return;
  days.insertAdjacentHTML("afterend", fld("f-rep", "التكرار", '<select class="f" id="f-rep"></select>')); const el = $("#f-rep"), rep = (id ? S.acts.get(id) : preset)?.rep || "";
  [["", "كل أسبوع"], ...PREP.filter(x => PORD[x[0]])].forEach(([k, l]) => el.add(new Option(l, k, false, k === rep))); el.disabled = !S.canWrite; }, "add205:rep");
hookOn("actForm", (_r, id) => { if (S.form?.kind !== "act") return;
  const a = id ? S.acts.get(id) || {} : {}, hid = hallOfMos(a.mosque);
  const row = $("#f-mos")?.closest(".two"); if (!row) return;
  row.insertAdjacentHTML("afterend", `<div id="f-nd" hidden><div class="two">${fld("f-hall", "القاعة", `<select class="f" id="f-hall"${dis()}><option value="">اختر القاعة</option>${HALLS.map(h => `<option value="${h.id}"${h.id === hid ? " selected" : ""}>${esc(h.name)}، ${esc(h.venue)}</option>`).join("")}</select>`)}
      <div class="two">${fld("f-tf", "من الساعة", `<input type="time" class="f" id="f-tf" value="${esc(a.tf || "")}"${dis()}>`)}${fld("f-tt", "إلى الساعة", `<input type="time" class="f" id="f-tt" value="${esc(a.tt || "")}"${dis()}>`)}</div></div>
    <div class="hint" id="f-nd-h">تُحجز القاعة تلقائيًا في «حجز القاعات» عند الحفظ.</div></div>`);
  ndToggle(); }, "add205:actForm");
/* يضم هنا ما كان في غلافي add61 (اللغة للجاليات المتعددة) وadd76 (الجمهور) بالترتيب نفسه: D-02 */
function readAct(){ const v = readAct0(); if (v && isMulti(v.comm)) v.lang = $("#f-lang")?.value || "";
  if (v) { const s = $("#f-aud")?.value; v.aud = s ? (s === "رجال" ? "" : s) : (S.acts.get(S.form?.id)?.aud || ""); }
  if (S.form?.type !== NADWA) return v;
  const hall = $("#f-hall")?.value || "", tf = $("#f-tf")?.value || "", tt = $("#f-tt")?.value || "", day = v.start || "";
  const w = day ? dOf(day).getDay() : null;
  return { ...v, mosque:hall ? "hall:" + hall : "", gov:v.gov || "العاصمة", tf, tt, time:tf && tt ? `من ${t12(tf)} إلى ${t12(tt)}` : "", end:day, days:w === null ? [] : [w], daily:false }; }
/* وقت الندوة بالساعة يدخل كشف التعارض */
function slot(t){ const m = /من\s*(\d{1,2}):(\d{2})\s*([صم])\s*إلى\s*(\d{1,2}):(\d{2})\s*([صم])/.exec(t || ""); if (m) { const f = (h, mi, ap) => ((+h % 12) + (ap === "م" ? 12 : 0)) * 60 + +mi; const a = f(m[1], m[2], m[3]), b = f(m[4], m[5], m[6]); if (b > a) return [a, b]; } return slot0(t); }
/* نشاط جديد حُفظ (أُغلقت نافذته): تُمحى مسودته */
async function saveActRow(){ const wasNew = !S.form?.id; await saveAct0(); if (wasNew && !S.form) LS.del("draft"); }
async function saveAct(){ const F = S.form; if (!F || F.saving) return; F.saving = true; try { await saveAct1(F); } finally { F.saving = false; } }   /* ضغطتان لا تنشئان نشاطين */
async function saveAct1(F){ if (S.form?.type !== NADWA) { const was = S.form?.id ? S.acts.get(S.form.id) : null; await saveActRow(); if (!S.form && bkStill(was)) toast(BK_STILL); return; }
  const v = readAct(), hall = hallOfMos(v.mosque);
  if (!v.comm) return toast("اختر الجالية");
  if (!hall) return toast("اختر القاعة");
  if (!v.start) return toast("اختر تاريخ الندوة");
  if (!v.tf || !v.tt || hm(v.tt) <= hm(v.tf)) return toast("حدّد وقت الندوة من وإلى");
  await loadBks(); const old = S.form.id ? S.acts.get(S.form.id) || {} : {}, bid = S.form.bk || old.bk || null;   /* حجز ثبت في محاولة لم يكتمل نشاطها: يُستعمل نفسه ولا يُعدّ تعارضًا */
  if (bkClash(hall, v.start, v.tf, v.tt, bid).length) return toast(`${hallName(hall)} محجوزة في هذا الوقت`);
  const row = { hall, day:v.start, t_from:v.tf, t_to:v.tt, status:v.status === "ملغى" ? "ملغى" : "مؤكد", data:{ title:v.title || "ندوة", comm:v.comm, coord:"", phone:"", count:"", src:"act", lect:v.lect || "" } };
  try { let id = bid;
    if (bid && S.bks.some(b => b.id === bid)) { const { data:bd, ...bc } = row; const o = S.bks.find(b => b.id === bid); await T.save("bookings", bid, o.data, { ...o.data, ...bd }, bc, Object.fromEntries(Object.keys(bc).map(k => [k, o[k]]))); }
    else { const { data, error } = await sb.from("bookings").insert(row).select().single(); if (error) throw error; id = data.id; S.bks.push(data); }
    S.form.bk = id;
  } catch (e) { return bkErr(e); }
  await saveActRow(); if (S.form === F && !old.bk) toast("لم يُحفظ النشاط، وحجز القاعة ثبت. أعد الحفظ وسيُستعمل الحجز نفسه"); }
/* رقم الحجز يُحفظ مع النشاط ليُحدَّث الحجز عند التعديل */
const _tput205 = T.put;
T.put = function(tbl, id, body){ if (tbl === "acts" && S.form?.kind === "act" && S.form.type === NADWA && S.form.bk) body = { ...body, bk:S.form.bk }; return _tput205.call(this, tbl, id, body); };
document.addEventListener("click", ev => { if (ev.target.closest("#f-type [data-type]")) setTimeout(ndToggle, 0); });
/* حذف الندوة يلغي حجز قاعتها: يُحذف النشاط أولًا، فإن مُنع الحذف بقي الحجز، وإن تعذّر الإلغاء قيل للموظف */
async function doDelete(){ const F = S.form, a = F?.kind === "act" && F.id ? S.acts.get(F.id) : null;
  await doDelete0(); if (!a?.bk || S.form === F) return;
  const { data, error } = await sb.from("bookings").update({ status:"ملغى", updated_at:new Date().toISOString() }).eq("id", a.bk).select("id");
  if (error || !data?.length) { logErr("bk:cancel", error || "0"); return toast(BK_STILL); } const o = S.bks.find(b => b.id === a.bk); if (o) o.status = "ملغى"; }
/* النشاط لم يعد ندوة قائمة وحجز قاعته ما زال مؤكدًا: يُنبَّه الموظف ولا يُلغى الحجز وحده */
const BK_STILL = "حجز القاعة ما زال قائمًا، ألغه من «حجز القاعات» إن لم تعد تحتاجه";
const bkStill = a => !!a?.bk && S.bks.some(b => b.id === a.bk && !BK_OFF.includes(b.status));
{ const st = document.createElement("style"); st.textContent = `.dot.gold{background:var(--gold)}.tb.gold,.pill.gold{background:var(--gold-soft,#f6eedb);color:var(--gold)}`; document.head.appendChild(st); }
