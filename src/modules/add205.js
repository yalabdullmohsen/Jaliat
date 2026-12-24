/* ================= v205 (JL-NADWA، طلب يوسف 08/12/2026): «أضف ندوة في الأنشطة تصبح للقاعات».
   1) نوع نشاط رابع «ندوة» في كل الأماكن (النموذج، الفلاتر، التقويم، الإحصائيات).
   2) الندوة مكانها قاعة لا مسجد: عند اختيار «ندوة» يتحول حقل المسجد إلى «القاعة» (قائمة القاعات نفسها) مع وقت من/إلى بالساعة.
   3) حفظ الندوة يحجز القاعة تلقائيًا في «حجز القاعات» (ويحدّث الحجز عند التعديل)، ويمنع الحفظ إن كانت القاعة محجوزة بالوقت نفسه.
   المكان يُحفظ في النشاط mosque = "hall:<id>" فيعمل كشف التعارض بين ندوتين في القاعة نفسها كما يعمل للمساجد. */
const NADWA = "ندوة";
if (!TYPES.includes(NADWA)) TYPES.push(NADWA);
TK[NADWA] = "gold"; TPL[NADWA] = "ندوات";
const isHallMos = m => String(m || "").startsWith("hall:");
const hallOfMos = m => isHallMos(m) ? String(m).slice(5) : "";

/* المكان في كل العروض: اسم القاعة ومبناها بدل «مسجد …» */
const _effAct205 = effAct;
effAct = function(id, a){
  if (isHallMos(a.mosque) && !mosBy[a.mosque]) { const h = hallBy[hallOfMos(a.mosque)]; if (h) mosBy[a.mosque] = { id:a.mosque, name:`${h.name}، ${h.venue}`, area:h.venue, gov:a.gov || "العاصمة", hall:true }; }
  const e = _effAct205(id, a); if (isHallMos(a.mosque)) { const h = hallBy[hallOfMos(a.mosque)]; if (h) { e.mosName = hallName(h.id); e.area = h.venue; } }
  e.grp = actGroup(e.st); return e; };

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
const _readAct205 = readAct;
/* يضم هنا ما كان في غلافي add61 (اللغة للجاليات المتعددة) وadd76 (الجمهور) بالترتيب نفسه: D-02 */
readAct = function(){ const v = _readAct205(); if (v && isMulti(v.comm)) v.lang = $("#f-lang")?.value || "";
  if (v) { const s = $("#f-aud")?.value; v.aud = s ? (s === "رجال" ? "" : s) : (S.acts.get(S.form?.id)?.aud || ""); }
  if (S.form?.type !== NADWA) return v;
  const hall = $("#f-hall")?.value || "", tf = $("#f-tf")?.value || "", tt = $("#f-tt")?.value || "", day = v.start || "";
  const w = day ? dOf(day).getDay() : null;
  return { ...v, mosque:hall ? "hall:" + hall : "", gov:v.gov || "العاصمة", tf, tt, time:tf && tt ? `من ${t12(tf)} إلى ${t12(tt)}` : "", end:day, days:w === null ? [] : [w], daily:false }; };
/* وقت الندوة بالساعة يدخل كشف التعارض */
const _slot205 = slot;
slot = function(t){ const m = /من\s*(\d{1,2}):(\d{2})\s*([صم])\s*إلى\s*(\d{1,2}):(\d{2})\s*([صم])/.exec(t || ""); if (m) { const f = (h, mi, ap) => ((+h % 12) + (ap === "م" ? 12 : 0)) * 60 + +mi; const a = f(m[1], m[2], m[3]), b = f(m[4], m[5], m[6]); if (b > a) return [a, b]; } return _slot205(t); };
const _saveAct205 = saveAct;
saveAct = async function(){ if (S.form?.type !== NADWA) return _saveAct205();
  const v = readAct(), hall = hallOfMos(v.mosque);
  if (!v.comm) return toast("اختر الجالية");
  if (!hall) return toast("اختر القاعة");
  if (!v.start) return toast("اختر تاريخ الندوة");
  if (!v.tf || !v.tt || hm(v.tt) <= hm(v.tf)) return toast("حدّد وقت الندوة من وإلى");
  await loadBks(); const old = S.form.id ? S.acts.get(S.form.id) || {} : {}, bid = old.bk || null;
  if (bkClash(hall, v.start, v.tf, v.tt, bid).length) return toast(`${hallName(hall)} محجوزة في هذا الوقت`);
  const row = { hall, day:v.start, t_from:v.tf, t_to:v.tt, status:v.status === "ملغى" ? "ملغى" : "مؤكد", data:{ title:v.title || "ندوة", comm:v.comm, coord:"", phone:"", count:"", src:"act", lect:v.lect || "" } };
  try { let id = bid;
    if (bid && S.bks.some(b => b.id === bid)) { const { error } = await sb.from("bookings").update({ ...row, updated_at:new Date().toISOString() }).eq("id", bid); if (error) throw error; const o = S.bks.find(b => b.id === bid); if (o) Object.assign(o, row); }
    else { const { data, error } = await sb.from("bookings").insert(row).select().single(); if (error) throw error; id = data.id; S.bks.push(data); }
    S.form.bk = id;
  } catch (e) { return bkErr(e); }
  return _saveAct205(); };
/* رقم الحجز يُحفظ مع النشاط ليُحدَّث الحجز عند التعديل */
const _tput205 = T.put;
T.put = function(tbl, id, body){ if (tbl === "acts" && S.form?.kind === "act" && S.form.type === NADWA && S.form.bk) body = { ...body, bk:S.form.bk }; return _tput205.call(this, tbl, id, body); };
document.addEventListener("click", ev => { if (ev.target.closest("#f-type [data-type]")) setTimeout(ndToggle, 0); });
/* حذف الندوة يلغي حجز قاعتها */
const _doDelete205 = doDelete;
doDelete = async function(){ const F = S.form, a = F?.kind === "act" && F.id ? S.acts.get(F.id) : null;
  if (a?.bk) { const { error } = await sb.from("bookings").update({ status:"ملغى", updated_at:new Date().toISOString() }).eq("id", a.bk); if (!error) { const o = S.bks.find(b => b.id === a.bk); if (o) o.status = "ملغى"; } }
  return _doDelete205(); };
{ const st = document.createElement("style"); st.textContent = `.dot.gold{background:var(--gold)}.tb.gold,.pill.gold{background:var(--gold-soft,#f6eedb);color:var(--gold)}`; document.head.appendChild(st); }
const _issues205 = issues;
issues = function(e){ const L = _issues205(e); return e && e.type === NADWA ? L.map(i => ({ ...i, t:i.t.replace("المسجد", "القاعة").replace("في المسجد نفسه", "في القاعة نفسها") })) : L; };
