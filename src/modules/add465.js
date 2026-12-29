/* ================= v790 (طلب يوسف 28/12/2026): أين كتابنا الآن، وما الخطوة =================
   حالة واحدة لكل كتاب أرسلناه ولم يُحسم: عند الجهة، أو رجع بلا قرار (متابعة)، أو رجع بطلب من الجهة (تُنفَّذ الملاحظة، والمتابعة لا تفيد)، أو كُتب رده ولم يرجع.
   للعرض والاقتراح فقط: لا يعتمد ولا يرفض ولا يرسل. المصدر حركات الكتاب نفسها (rxRows)، بلا سجل ثانٍ. */
/* WQPLACE-PURE-START */
const WP_DEC = /لا ?مانع|موافق|لا يوجد (?:اي )?تعارض|نعتذر|يتعذر|تعذر|عدم|تعارض/, WP_YES = /لا ?مانع|ليس لدي\S* (?:اي )?مانع|تمت? الموافقه/, WP_ASK = /ارفاق|تزويد|موافات|استكمال|استيفاء|مطلوب|المطلوب|اختصاص|تعديل|توضيح|يرج[يى] (?!التوجيه|التحويل|الاطلاع|العلم)|نرجو/;
const WP = { wait:["عند الجهة", ""], late:["تأخر الرد", "warn"], back:["رجع بلا قرار", "warn"], ask:["الجهة تطلب شيئًا", "gold"], written:["الرد مكتوب ولم يرجع", "t1"] };
/* أيام العمل بين تاريخين (الجمعة والسبت عطلة) */
function wpWork(a, b){ let n = 0; for (let t = Date.parse(a + "T00:00:00Z") + 864e5, e = Date.parse(b + "T00:00:00Z"); t <= e; t += 864e5) if (![5, 6].includes(new Date(t).getUTCDay())) n++; return n; }
/* o: {rows, norm, unread} حيث rows حركات الكتاب (rxRows) وunread = رابط رد لم يصل أو رد وصل */
function wqPlace(w, o){ const R = o.rows, N = o.norm; if (!R.length) return null;
  const words = s => N(s).split(" ").filter(x => x && !/^#?\d+$/.test(x)), me = words(R[0].head).slice(0, 3).join(" "); if (me.split(" ").length < 3) return null;
  const own = r => words(r.head).join(" ").startsWith(me + " ") || words(r.head).join(" ") === me, back = r => !own(r) && (" " + words(r.head).join(" ") + " ").includes(" " + me + " ");
  /* أعدنا إرساله إلى الجهة بعد رجوعه: يبدأ الانتظار من جديد، والتحويل الداخلي عندنا ليس إعادة إرسال */
  const b0 = R.findLastIndex(back), acts = [...new Set(R.slice(0, b0 + 1).filter(r => !own(r)).map(r => words(r.head).slice(0, 2).join(" ")))], sent = R.findLastIndex((r, j) => j > b0 && b0 >= 0 && own(r) && acts.some(a => a && words(r.head).join(" ").includes(a)));
  const i = sent >= 0 ? -1 : b0, notes = R.filter((r, j) => !own(r) && r.note && j > sent).map(r => ({ t:r.note, n:N(r.note) })), wpDay = r => r.at.split(" ")[0], last = wpDay(R.at(-1)), days = wpWork(last, o.today);
  const dec = notes.some(x => WP_YES.test(x.n) || WP_DEC.test(x.n) && !WP_ASK.test(x.n)), ask = notes.findLast(x => WP_ASK.test(x.n) && !WP_YES.test(x.n));
  if (i < 0) return { k:o.reply || dec ? "written" : ask ? "ask" : days > 3 ? "late" : "wait", at:last, days, note:dec ? "" : ask?.t || "" };
  if (o.reply || dec) return null; return { k:ask ? "ask" : "back", at:wpDay(R[i]), days:wpWork(wpDay(R[i]), o.today), note:ask?.t || "" }; }
/* كتاب بمواعيد مؤرخة بلا مدة ممتدة: آخرها، وإلا فارغ (كحارس القاعدة permit_dates_why) */
/* مواعيده كلها مضت (محاضرة أو حجز بتاريخ، بلا مدة ممتدة): المتابعة لا تفيد. تواريخ الكتب السابقة المشار إليها لا تُحسب مواعيد */
function wpOnce(body, from){ if (/لمدة (?:سنة|عام|شهر)|[0-9ةه)] ?[أا]شهر(?![ء-ي])|شهرين|شهور|كل [أا]سبوع|[أا]سبوعي|[أا]سابيع|تجديد|اعتبار|ابتداء/.test(body || "")) return "";
  const D = [...String(body || "").matchAll(/(\d{1,2})\/(\d{1,2})\/(20\d\d)/g)].map(m => `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`).filter(d => d > from); return D.sort().at(-1) || ""; }
function wpPast(body, from, today){ const d = wpOnce(body, from); return !!d && d < today; }
/* آخر حركة: من ومع من الكتاب الآن. الاسمان ملتصقان في صف وثيقة، والمرسل هو من استلم في الصف السابق */
function wpLast(rows){ const n = rows.length, wpNames = i => rows[i].head.split(" ").filter(x => x && !/^#?\d+$/.test(x)); if (!n || !rows[n - 1].at) return null; const at = rows[n - 1].at.split(" ")[0], b = wpNames(n - 1);
  for (let j = n - 2; j >= 0; j--) { const a = wpNames(j); for (let k = Math.min(a.length, b.length - 1); k >= 2; k--) if (a.slice(-k).join(" ") === b.slice(0, k).join(" ")) return { at, from:b.slice(0, k).join(" "), to:b.slice(k).join(" ").replace(/ (?:لعمل|لاجراء|للاحاطة|للإحاطة|للحفظ).*$/, "") }; }
  return { at, from:"", to:"" }; }
/* WQPLACE-PURE-END */
if (typeof module !== "undefined") module.exports = { wqPlace, wpWork, wpPast, wpOnce, wpLast, WP };

/* الحركات لا تُحمَّل مع القائمة: تُجلب دفعة واحدة لما ينتظر وحده */
const WPL = { asked:new Set(), busy:false };
const wpOpen = (rep, days = 60) => (S.wq || []).filter(w => !wpPast(w.body0 ?? w.body, wqDate(w), TODAY) && w.dir === "out" && w.kind === "طلب" && wqIsJal(w) && wqDate(w) >= addDays(TODAY, -days) && !rep.has(w.id));
async function wpLoad(L){ const N = L.filter(w => w.actions === undefined && !WPL.asked.has(w.id)); if (WPL.busy || !N.length) return; WPL.busy = true; N.forEach(w => WPL.asked.add(w.id));
  const { data, error } = await sb.from("watheqa_docs").select("id,actions").in("id", N.map(w => w.id)); WPL.busy = false; if (error) return logErr("wpLoad", error);
  for (const r of data || []) { const w = wqById(r.id); if (w) w.actions = r.actions ?? null; } if (["watheqa", "permits"].includes(S.view) && $("#drawer").hidden) render(); }
const wpLastQ = new Set(), wpLastOf = w => { if (w && w.actions === undefined && !WPL.asked.has(w.id)) { if (!wpLastQ.size) setTimeout(() => { const L = [...wpLastQ]; wpLastQ.clear(); wpLoad(L); }, 0); wpLastQ.add(w); } return w?.actions ? wpLast(rxRows(w.actions)) : null; };
/* كتاب لاحق منا يغني عن المتابعة: يذكر رقمه، أو يطلب الدروس نفسها (المحاضر والمسجد) */
function wpNewer(w, outs){ const d = wqDate(w), R = wtRead(w)?.rows || [], wpKey = r => norm(r.lect + "|" + r.mosque);
  return outs.find(x => x !== w && wqDate(x) > d && (`${x.subj} ${x.body}`.includes(w.no) || R.length > 0 && (T => T.length > 0 && R.every(r => T.includes(wpKey(r))))((wtRead(x)?.rows || []).map(wpKey)))); }
/* ردود كتبنا التي يذكرها وثيقة ولم تصل: يظهر النقص برقم كتابه بدل أن يسقط بصمت */
const wpMissing = () => { const ids = new Set(S.wq.map(w => String(w.id))); return S.wq.filter(w => w.dir === "out" && wqIsJal(w) && wqDate(w) >= addDays(TODAY, -60) && (w.links || []).some(l => !ids.has(String(l)))); };
function wpList(){ const rep = wqIndex(), L = wpOpen(rep), outs = S.wq.filter(w => w.dir === "out"), miss = new Set(wpMissing().map(w => w.id)); wpLoad(L).catch(e => logErr("wpLoad", e));
  return L.filter(w => w.actions).map(w => ({ w, p:wqPlace(w, { rows:rxRows(w.actions), norm:rxNorm, today:TODAY, reply:miss.has(w.id) }) })).filter(x => x.p && x.p.k !== "wait" && !wpNewer(x.w, outs)); }
const WP_ORD = ["ask", "back", "late", "written"];
/* متابعة جهّزها موظف خلال أسبوعين: لا يجهّزها زميله ثانية. الملغاة والمتعثرة لا تُحتسب */
const wpDone = w => (S.wqOut || []).find(o => o.src === `follow:${w.no}` && !["cancelled", "failed"].includes(o.status) && kwIso(o.created_at) >= addDays(TODAY, -14));
function wpBox(){ if (!S.canWrite || S.f.wqt && S.f.wqt !== "all") return ""; const L = wpList().sort((a, b) => WP_ORD.indexOf(a.p.k) - WP_ORD.indexOf(b.p.k) || b.p.days - a.p.days); if (!L.length) return "";
  const wpRow = ({ w, p }) => { const dn = p.k === "back" || p.k === "late" ? wpDone(w) : null; return `<div class="wp-r"><button type="button" class="wp-t" data-wq="${esc(w.id)}"><b>${esc(w.subj || "")}</b><span class="s"><bdi dir="ltr">${esc(w.no)}</bdi> · ${esc(p.k === "late" ? "بلا حركة منذ" : "منذ")} ${esc(fmt(p.at))}${p.note ? ` · ${esc("ملاحظة الجهة: " + p.note)}` : ""}</span></button><span class="chip ${WP[p.k][1]}">${esc(WP[p.k][0])}</span>` + (dn ? `<span class="s">جُهّزت المتابعة ${esc(fmt(kwIso(dn.created_at)))}</span>` : p.k === "back" || p.k === "late" ? `<button type="button" class="btn" data-wpfu="${esc(w.id)}">كتاب متابعة</button>` : "") + `</div>`; };
  return `<details class="panel wp"${S.wpOpen === false ? "" : " open"}><summary class="panel-b"><b>كتب تحتاج حركة <span class="num">${L.length}</span></b></summary><div class="panel-b wp-l">${L.slice(0, 15).map(wpRow).join("")}${L.length > 15 ? `<span class="s">و${arCount(L.length - 15, "كتاب", { adj:"آخر" })} تظهر بعد إنجاز ما فوق.</span>` : ""}</div></details>`; }
/* كتاب المتابعة بقالب كتب القسم. يُعرض للمراجعة، ولا يُحفظ في وثيقة إلا بضغطة الموظف هناك */
function wpLetter(w){ const T = wtRead(w), sj = String(w.subj || "").replace(/^متابعة\s+/, "").replace(/\s*\(كتابنا رقم [^)]*\)/, ""), quran = /تحفيظ|حلق/.test(sj), hall = /حجز/.test(sj), wpP = t => `<p dir="rtl" style="${LT339_F};text-align:right">${esc(t)}</p>`;
  const why = hall ? "وحرصًا على استكمال الترتيبات قبل الموعد" : `ونظرًا لما ${quran ? "لهذه الحلقات من أثر طيب في تعليم كتاب الله تعالى" : "لهذه الأنشطة من أثر طيب في توعية أبناء الجالية وإرشادهم"}، وحرصًا على انتظامها`;
  const txt = `بالإشارة إلى الموضوع أعلاه، وإلى كتابنا رقم (${w.no}) المؤرخ في ${fmt(wqDate(w))}م بشأن ${sj}، ${why}، نأمل من سيادتكم التكرم بالتوجيه باستكمال الإجراءات اللازمة وإفادتنا بالموافقة${T ? "، وفقًا للجدول الآتي:" : "."}`;
  const tbl = T ? lt339Table(["م", "اسم الشيخ", "البرنامج", "المسجد", "المنطقة", "المحافظة", "اليوم", "الوقت"], T.rows.map(r => [String(r.n), r.lect, r.prog || "درس ديني", lt339Mos(r.mosque), r.area || "—", r.gov || "—", r.day, r.time])) : "";
  return { subj:`متابعة ${sj} (كتابنا رقم ${w.no})`, to:wqClean(w.to_whom).replace(/^السيد(?:ة)? الفاضل(?:ة)?\s*\/?\s*/, "").trim(), note:`متابعة لكتابنا رقم ${w.no} بتاريخ ${fmt(wqDate(w))}`, html:LT339_WRAP(wpP(txt) + tbl + LT339_END), table:!!T }; }
function wpFollow(id){ const w = wqById(id); if (!w) return; const x = wpLetter(w); S.letters = [{ g:null, ...x }]; S.ltSrc = { src:`follow:${w.no}`, reqId:null, files:[], ready:true };
  openDrawer("كتاب متابعة", `${x.table ? "" : `<div class="check warn"><b>الجدول غير مضمّن</b><span>تعذّرت قراءة جدول الكتاب الأصلي بثقة، فاكتفى الكتاب بالإشارة إلى رقمه.</span></div>`}
    <div class="lt"><div class="lt-h"><b>${esc(x.to)}</b><span class="s">التأشيرة: لعمل اللازم</span></div><div class="lt-m"><span><b>الموضوع:</b> ${esc(x.subj)}</span><span><b>الملاحظات:</b> ${esc(x.note)}</span></div>
      <div class="lt-b">` + x.html + `</div><div class="br-acts"><button type="button" class="btn" data-ltcopy="0">نسخ نص الكتاب</button><button type="button" class="btn" data-ltsubj="0">نسخ الموضوع</button></div></div>`,
    `<button class="btn btn-ok" type="button" data-ltq>${ei("send")}تجهيز في وثيقة</button><button class="btn btn-ghost" data-close>إغلاق</button>`); S.form = { kind:"letter", back:null }; }
if (typeof document !== "undefined") { document.addEventListener("click", ev => { const t = ev.target.closest?.("[data-wpfu]"); if (t) wpFollow(t.dataset.wpfu); });
  document.addEventListener("toggle", ev => { if (ev.target.classList?.contains("wp")) S.wpOpen = ev.target.open; }, true); }
