/* ===== v53: request journey · delay indicator · reports analytics · sermon recordings ===== */
Object.assign(TITLES, { sermrec:"تسجيلات الخطب" });

/* ---------- journey map inside the request drawer ---------- */
const JR_DESC = { in:"استلم القسم الطلب", study:"مراجعة البيانات والمسجد والوقت", letter:"كتاب رسمي لإدارة المساجد في وثيقة", approval:"صدور موافقة إدارة المساجد", permit:"تصريح الدرس والباركود", start:"أول درس بتأكيد الإمام" };
function jrHTML(j){ if (!j?.stages) return ""; const S = j.stages, cur = j.cur || 0, dd = n => arSpan("", Math.max(1, Math.round(+n || 0)));
  return `<div class="jr2"><div class="jr2-h"><b>رحلة الطلب</b><span>${j.rejected ? `<span class="chip bad">لم يُعتمد</span>` : j.eta ? `الاكتمال المتوقع ${fmt(j.eta)}${j.est ? " (تقديري)" : ""}` : `<span class="chip ok">اكتملت</span>`}</span></div>
    <div class="jr2-r">${S.map((s, i) => { const c = i === cur && !j.rejected && i < S.length - 1, dn = !!s.at && !c;
      const ln = !!S[i + 1]?.at && i + 1 <= cur; return `<div class="jr2-s${dn ? " done" : ""}${c ? " cur" : ""}${ln ? " ln" : ""}" title="${esc(JR_DESC[s.k] || "")}"><i>${dn ? "✓" : i + 1}</i><b>${esc(s.t)}</b><span>${esc(s.at ? fmt(kwIso(s.at)) : i > cur ? "عادةً " + dd(s.typ) : "")}</span></div>`; }).join("")}</div></div>`; }
const staffReqHasJourney = r => !!r && !["استفسار", "حجز قاعة", "استبدال خطيب"].includes(r.data?.kind);

/* ---------- delay indicator on incoming requests ---------- */
const OPEN_ST = s => !["معتمد", "مرفوض", "مكتمل", "ملغى"].includes(s);
const rqAge = r => Math.floor((Date.now() - new Date(r.created_at)) / 864e5);
hookOn("priorities", P0 => { const P = P0; const L = S.reqs.filter(r => OPEN_ST(r.status) && r.created_at && rqAge(r) > 5);
  if (L.length && S.canWrite) P.push({ w:91, k:"bad", t:`${arCount(L.length, "طلب", { tail:"منسق" })} تجاوز 5 أيام دون إنجاز`, s:L.slice(0, 2).map(r => (r.data?.comm || r.data?.org || "طلب") + " منذ " + arCount(rqAge(r), "يوم", { acc:1 })).join(" · "), act:{ go:"inbox", l:"الطلبات" } });
  return P.sort((a, b) => b.w - a.w); }, "add43:_prio53");

/* ---------- sermon recordings (from the coordinators' portal) ---------- */
S.srecs = []; S.ftopics = [];
/* التسجيلات تُعرض في صفحتين: «التسجيلات»، وتبويبها داخل «البوابة». كل تحديث يسأل هنا وحده: السؤال عن صفحة واحدة ترك البوابة على «جارٍ تحميل» أبدًا (31/12/2026) */
function srecOpen(){ return S.view === "sermrec" || S.view === "portal" && S.f.pvt === "srec"; }
/* النص والترجمة كاملان ثقيلان (نحو 23 ك.ب للتسجيل): القائمة بلا نص، والنص مع شهر صفحة التسجيلات (add70) أو عند الحاجة (srecText). lite: لم يُحمَّل نصه بعد */
const SREC_LITE = "id,path,fri,khatib,mosque,comm,dept,kind,lang,secs,segs,seg,tries,status,err,flags,summary,provider,adherence,adherence_score,adherence_note,proof,kh_id,act_id,req_id,account_id,created_at,recorded_at,touched_at,reviewed_at,reviewed_by,review_note";
async function srecText(L){ const ids = L.filter(r => r.lite).map(r => r.id); if (!ids.length) return true; const { data, error } = await sb.from("sermon_recs").select("id,transcript,translation").in("id", ids); if (error) { logErr("srecText", error); return false; }
  const T = new Map((data || []).map(x => [x.id, x])); S.srecs = S.srecs.map(r => T.has(r.id) ? { ...r, ...T.get(r.id), lite:false } : r); return true; }
function srecLoad(){ return Promise.all([srecRows(), caLoad()]); }
async function srecRows(){ sb.from("friday_topics").select("*").order("fri", { ascending:false }).limit(30).then(({ data }) => { S.ftopics = data || S.ftopics || []; if (srecOpen() && $("#drawer").hidden) render(); });
  const { data } = await sb.from("sermon_recs").select(SREC_LITE).neq("comm", "__test__").order("created_at", { ascending:false }).limit(1000);
  if (data) { const was = new Map(S.srecs.map(r => [r.id, r])); S.srecs = data.map(r => { const o = was.get(r.id); return o && !o.lite && o.status === r.status && o.touched_at === r.touched_at ? { ...r, transcript:o.transcript, translation:o.translation } : { ...r, lite:true }; }); }
  const m = srMonthState70(); if (srecOpen()) { if (m.loaded && !m.error) srMonthMerge70(m.rows); await srMonthLoad70(true); } }
hookOn("boot9", () => { srecLoad().then(() => { if ($("#drawer").hidden && (srecOpen() || S.view === "home")) render(); }); }, "add43:_boot9s53");
const SREC_ST = { new:["بانتظار التفريغ", ""], working:["جارٍ التفريغ والترجمة", "warn"], done:["مترجمة", "ok"], error:["تعذّرت الترجمة", "bad"], waiting_key:["الترجمة غير مفعّلة", "warn"] };
const kwT = d => d ? new Date(d).toLocaleTimeString("ar-KW-u-nu-latn", { hour:"numeric", minute:"2-digit", second:"2-digit", hour12:true, timeZone:"Asia/Kuwait" }) : "—";
const kwD = d => d ? `${new Date(d).toLocaleDateString("ar-KW-u-nu-latn", { weekday:"long", timeZone:"Asia/Kuwait" })} ${fmt(new Date(d).toLocaleDateString("en-CA", { timeZone:"Asia/Kuwait" }))}` : "—";
const mmss2 = n => `${Math.floor((n || 0) / 60)}:${String((n || 0) % 60).padStart(2, "0")}`;
/* مشغّل التسجيلات: واجهته من النظام نفسه، فالعداد يعمل ولو لم يحفظ المتصفح مدة الملف، ويرفع الصوت الضعيف بلا تشويش */
async function srPlay(url, r, box){
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ }
  const noPlay = () => { box.innerHTML = `<p class="sr-nop">هذا التسجيل بصيغة لا يشغّلها هذا الجهاز. <a href="${url}" target="_blank" rel="noopener">تحميل التسجيل</a> أو افتحه من الكمبيوتر. التسجيلات الجديدة تعمل على كل الأجهزة.</p>`; };
  if (/\.webm$/i.test(r.path) && !document.createElement("audio").canPlayType("audio/webm; codecs=opus")) return noPlay();
  const ctx = (() => { try { return new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return null; } })(); ctx?.resume?.().catch(() => {});
  box.innerHTML = `<span class="s">جارٍ تحميل التسجيل…</span>`;
  let src = url; try { const b = await fetch(url).then(x => { if (!x.ok) throw 0; return x.blob(); }); src = URL.createObjectURL(b); } catch (e) { logErr("add43", e); }
  box.innerHTML = `<div class="sr-pl"><button type="button" class="btn btn-primary sr-pb" aria-label="تشغيل">${icon("i-play")}</button><span class="num sr-tc">0:00</span><input type="range" class="sr-rg" min="0" max="${r.secs || 1}" step="0.1" value="0" aria-label="التقديم"><span class="num sr-td">${mmss2(r.secs || 0)}</span><audio preload="auto" playsinline src="${src}" hidden></audio></div>`;
  const a = box.querySelector("audio"), pb = box.querySelector(".sr-pb"), tc = box.querySelector(".sr-tc"), td = box.querySelector(".sr-td"), rg = box.querySelector(".sr-rg"); let total = r.secs || 0, drag = false;
  a.addEventListener("error", noPlay);
  if (ctx && src !== url) try { const n = ctx.createMediaElementSource(a), g = ctx.createGain(), c = ctx.createDynamicsCompressor(); g.gain.value = 4; c.threshold.value = -6; c.ratio.value = 12; n.connect(g); g.connect(c); c.connect(ctx.destination); } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ }
  const ui = () => { const t = Math.min(a.currentTime || 0, total || 1e9); tc.textContent = mmss2(Math.floor(t)); if (!drag) rg.value = t; pb.innerHTML = a.paused ? icon("i-play") : `<svg width="16" height="16" viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>`; pb.setAttribute("aria-label", a.paused ? "تشغيل" : "إيقاف"); };
  const setTotal = () => { if (isFinite(a.duration) && a.duration > 0) { total = a.duration; rg.max = total; td.textContent = mmss2(Math.round(total)); } };
  ["timeupdate", "play", "pause", "seeked", "ended"].forEach(e => a.addEventListener(e, ui)); a.addEventListener("durationchange", setTotal);
  setInterval(() => { if (!a.paused && a.isConnected) ui(); }, 500);
  pb.addEventListener("click", () => { ctx?.resume?.().catch(() => {}); if (a.paused) a.play().catch(() => toast("اضغط التشغيل مرة ثانية")); else a.pause(); });
  rg.addEventListener("input", () => { drag = true; tc.textContent = mmss2(Math.floor(+rg.value)); });
  const seek = () => { a.currentTime = Math.min(+rg.value, Math.max(0, total - 0.2)); drag = false; ui(); }; rg.addEventListener("change", seek);
  /* ملفات التسجيل المباشر لا تحفظ مدتها، فلا يقبل المتصفح التقديم حتى يعرف المدة: نحسبها أولًا ثم نشغّل من البداية */
  const fixDur = () => new Promise(res => { if (isFinite(a.duration) && a.duration > 0) return res(); const f = () => { if (isFinite(a.duration) && a.duration > 0) { a.removeEventListener("durationchange", f); res(); } }; a.addEventListener("durationchange", f); a.currentTime = 1e7; setTimeout(res, 4000); });
  a.addEventListener("loadedmetadata", async () => { await fixDur(); setTotal(); a.currentTime = 0; a.play().catch(() => {}); ui(); }, { once:true }); ui(); }
/* v380: لا يُرفض تسجيل قصير أو ناقص، بل يصل معلَّمًا ليدققه الموظف */
const SR_CHK = { low:"صوت ناقص، يحتاج تدقيق", short:"قصير، أقل من دقيقة", time:"المدة تحتاج تدقيق", big:"حجم الملف يحتاج تدقيق" };
function srProof(r){ const p = r.proof || {}, st = p.started || r.recorded_at, en = p.ended || (st && r.secs ? new Date(+new Date(st) + r.secs * 1000).toISOString() : null);
  const ok = p.rule ? p.in_rule !== false : null, hm = d => kwT(d).replace(/:\d\d (?=[صم])/, " ");
  const off = p.offline ? "سُجّل دون اتصال بالإنترنت وأُرسل لاحقًا؛ الوقت من ساعة الجوال" : "";
  const free = p.rule === "offline" && !p.offline;
  const msg = off ? (ok === false ? `${ei("warn")}${off}، وخارج وقت الخطبة/يوم الدرس` : `${off}`) : free ? (ok === false ? `${ei("warn")}سُجّل خارج وقت الخطبة/يوم الدرس (الساعة ${hm(st)})` : "✓ سُجّل في الوقت") : ok === null ? "" : ok === false ? `${ei("warn")}سُجّل خارج وقت الخطبة (${hm(p.win_open)} إلى ${hm(p.win_close)})` : p.rule === "lesson_day" ? `✓ سُجّل في يوم الدرس${p.act_n ? ` (النشاط #${p.act_n})` : ""}` : p.rule === "request" ? "✓ سُجّل بطلب من القسم" : "✓ سُجّل في وقت الخطبة";
  const chk = !p.check ? "" : (SR_CHK[p.check] || "يحتاج تدقيق") + (p.wall && p.wall > (r.secs || 0) + 5 ? `: الصوت المحفوظ ${mmss2(r.secs || 0)} من ${mmss2(p.wall)}` : "");
  return `<div class="sr-pf${ok === false ? " bad" : ok && !off ? " ok" : ""}">
    <div><span>التاريخ</span><b>${kwD(st)}</b></div><div><span>الوقت</span><b class="num">${kwT(st)} إلى ${kwT(en)}</b></div><div><span>المدة</span><b class="num">${mmss2(r.secs)}</b></div>${r.mosque ? `<div><span>المسجد</span><b>${esc(r.mosque)}</b></div>` : ""}
    ${msg ? `<p>${msg}</p>` : ""}${chk ? `<p class="bad-t">${esc(chk)}</p>` : ""}
    <details class="sr-who"><summary>بيانات من سجّل</summary><div class="sr-who-g"><div><span>سجّله</span><b>${esc(p.by || "—")}</b></div>${p.civil ? `<div><span>الرقم المدني</span><b class="num">${esc(p.civil)}</b></div>` : ""}${p.phone ? `<div><span>الهاتف</span><b class="num"><a href="tel:${esc(p.phone)}">${esc(p.phone)}</a></b></div>` : ""}<div><span>وصل للقسم</span><b class="num">${kwT(p.sent || r.created_at)}</b></div></div></details></div>`; }
function vSermRec(){ return part(recPanel) + hookPipe("vSermRec", srecLast361); }
function vSermRec0(){ const L = S.srecs;
  const wk = S.srecs.some(r => r.status === "waiting_key");
  return `${wk ? `<div class="check"><b>الترجمة التلقائية تحتاج تفعيلًا</b><span>التسجيلات تصل وتُسمع الآن. للترجمة المجانية: مفتاح Gemini مجاني من aistudio.google.com يُضاف باسم GEMINI_API_KEY في Supabase (Edge Functions ثم Secrets)، ثم «إعادة الترجمة».</span></div>` : ""}
  ${L.length ? `<div class="sr-l">` + srGroups(L) + `</div>` : `<div class="sr-l"><div class="empty">لا توجد تسجيلات. يرسلها المنسق من البوابة: المراسلات ثم «خطبة الجمعة».</div></div>`}`; }
/* بطاقة التسجيل كاملة في قالب واحد: الحالة، والتنبيهات، وصف الأزرار (srActs)، والترجمة، والتفاصيل */
const srIsNew = r => !r.reviewed_at && !r.proof?.withdrawn;
function srActs(r){ const p = r.proof || {}, ref = p.ref_dec ? `<span class="chip dc-c ${p.ref_dec.ok ? "ok" : "bad"}">${p.ref_dec.ok ? "احتسبه رئيس القسم" : "لم يحتسبه رئيس القسم"}</span>` : "";
  const head = RCD.head ? `<button type="button" class="btn btn-ghost" data-reced="${esc(r.id)}">تعديل</button>` + (rcdOf(r.id) ? "" : `<button type="button" class="btn btn-ghost bad-t" data-rddel="${esc(r.id)}">حذف</button>`) : "";   /* رئيس القسم: مباشرة */
  if (p.audio_gone) return `<span class="s">ملف الصوت محفوظ على جهاز الوزارة، وبقي السجل والترجمة هنا</span>` + ref + head;
  return `<button type="button" class="btn" data-srplay="${esc(r.id)}">${icon("i-play")} استماع</button>` + (rcdOf(r.id) ? `<span class="chip warn rd-w">طُلب حذفه، بانتظار رئيس القسم</span>` : RCD.head || !S.canWrite ? "" : `<button type="button" class="btn btn-ghost bad-t" data-rddel="${esc(r.id)}">حذف</button>`) + head
    + (p.withdrawn ? `<span class="chip bad ca-w">${esc("تراجع عنه المنسق " + fmtTime(p.withdrawn))}</span>` : "") + ref + (r.fri && r.kind === "sermon" && !p.withdrawn ? `<button type="button" class="btn btn-ghost" data-srref="${esc(r.id)}">مقارنة بالخطبة</button>` : ""); }
/* لا يُعرض النص الأجنبي على أنه ترجمة عربية. علامات الترقيم والأرقام ليست حروفًا. */
function srArabicOK(value){ if (typeof value !== "string" || !value.trim()) return false; const letters = value.match(/\p{L}/gu) || []; return letters.length > 0 && letters.every(ch => /\p{Script=Arabic}/u.test(ch)) && !/[ےۓہھکگںٹڈڑپچژڤ]/u.test(value); }
function srCard(r){ const arOK = srArabicOK(r.translation), partial = String(r.flags || "").includes("النص غير مكتمل"), st = r.status === "done" && !r.lite && !arOK ? ["تحتاج ترجمة عربية", "warn"] : r.status === "done" && partial ? ["ترجمة غير مكتملة", "warn"] : r.status === "working" && r.seg ? [`جارٍ الترجمة: الجزء ${r.seg + 1}${r.segs ? " من " + r.segs : ""}`, "warn"] : SREC_ST[r.status] || SREC_ST.new, fl = r.flags && !/لا ملاحظات/.test(r.flags), pr = r.proof || {}, late = pr.rule && pr.in_rule === false, off = r.adherence && r.adherence !== "ملتزم", dur = srDurWarn(r);
  const when = r.fri ? fmt(r.fri) : fmt(kwIso(r.created_at));
  return `<div class="panel sr-i${srIsNew(r) ? " sr-new" : ""}"><div class="sr-h"><div><b>${typeof lnkKh === "function" ? lnkKh(r.khatib) : esc(r.khatib || "خطيب")}</b><span class="s">${typeof lnkComm === "function" ? lnkComm(r.comm) : esc(r.comm)}${r.mosque ? " · " + (typeof lnkMos === "function" ? lnkMos(r.mosque) : esc(r.mosque)) : ""}${r.act_id && typeof lnkAct === "function" ? " · " + lnkAct(r.act_id) : ""}</span><span class="s">${when}${r.lang ? " · " + esc(r.lang) : ""}${r.secs ? " · " + mmss2(r.secs) : ""}</span></div>
      <div class="sr-c">${r.kind === "lesson" ? `<span class="chip gold">درس</span>` : `<span class="chip">خطبة</span>`}<span class="chip ${st[1]}">${st[0]}</span>${r.reviewed_at ? `<span class="chip ok">اطُّلع عليها</span>` : srIsNew(r) ? `<span class="chip bad">جديد</span>` : ""}${!pr.open ? "" : pr.open_unv ? `<span class="chip warn rp-c" title="لم يُعثر على رقم هاتفه في كشف الخطباء ولا في حسابات البوابة، تأكد منه">رقمه غير مسجل لدينا</span>` : `<span class="chip rp-c">حساب تسجيل</span>`}</div></div>
      ${late || off || fl || pr.check || dur ? `<div class="sr-al">${dur ? `<span class="chip bad">${esc(dur)}</span>` : ""}${pr.check ? `<span class="chip warn">${esc(SR_CHK[pr.check] || "يحتاج تدقيق")}</span>` : ""}${late ? `<span class="chip warn">${r.kind === "lesson" ? "سُجّل في غير يوم الدرس" : "سُجّل خارج وقت الخطبة"}</span>` : ""}${off ? `<span class="chip ${r.adherence === "خرج جزئياً" ? "warn" : "bad"}">${esc(r.adherence)}${r.adherence_score != null ? " " + r.adherence_score + "%" : ""}</span>` : ""}${fl ? `<span class="chip warn">${esc(r.flags)}</span>` : ""}</div>` : ""}
      ${r.summary ? `<div class="sr-sum"><b>الملخص</b><p>${esc(r.summary)}</p></div>` : ""}
      <div class="sr-a" id="sra-${r.id}">${srActs(r)}</div>
      <details class="sr-d sr-tr"${S.f.srTextClosed?.[r.id] ? "" : " open"}><summary class="btn" data-srtext-toggle="${esc(r.id)}">${partial ? "النص العربي المتاح (غير مكتمل)" : "النص العربي للتسجيل"}</summary><div class="sr-tw">${r.summary && arOK ? `<aside class="sr-ts"><b>الملخص</b><p>${esc(r.summary)}</p></aside>` : ""}<p dir="rtl"${arOK ? ' tabindex="0" aria-label="نص التسجيل مترجمًا إلى العربية"' : ''}>${r.lite ? "جارٍ تحميل الترجمة…" : arOK ? esc(r.translation).replace(/\n/g, "<br>") : r.translation ? "الترجمة الحالية تحتاج استكمالًا بالعربية؛ لا تُعتمد على أنها نص عربي." : r.status === "done" ? "لا توجد ترجمة: لم يُلتقط كلام في التسجيل." : esc(st[0]) + (r.err ? ": " + esc(r.err) : "")}</p></div>${arOK ? `<div class="sr-f"><button type="button" class="btn" data-srcopy="${r.id}">نسخ الترجمة</button>${r.transcript ? `<button type="button" class="btn btn-ghost" data-srcopyo="${r.id}">نسخ النص الأصلي</button>` : ""}</div>` : ""}</details>
      <details class="sr-d"><summary class="btn btn-ghost">التفاصيل: الوقت والمقارنة</summary>${srProof(r)}
      ${r.adherence ? `<div class="sr-adh ${r.adherence === "ملتزم" ? "ok" : r.adherence === "خرج جزئياً" ? "warn" : "bad"}"><small class="s">مؤشر آلي سابق؛ ليس قرارًا معتمدًا.</small><div><b>${esc(r.adherence)}</b>${r.adherence_score != null ? `<span>${r.adherence_score}% التزام بموضوع الخطبة</span>` : ""}</div>${r.adherence_note ? `<p>${esc(r.adherence_note)}</p>` : ""}</div>` : r.adherence_note ? `<span class="s bad-t">${esc(r.adherence_note)}</span>` : ""}
      ${r.transcript ? `<details class="sr-d"><summary>النص الأصلي</summary><p dir="auto">${esc(r.transcript).replace(/\n/g, "<br>")}</p></details>` : ""}
      ${r.err ? `<span class="s bad-t">${esc(r.err)}</span>` : ""}</details>
      ${S.canWrite ? `<div class="sr-f">${!r.reviewed_at ? `<input class="f" id="srn-${r.id}" placeholder="ملاحظة القسم (اختياري)"><button type="button" class="btn btn-primary" data-srok="${r.id}">اطّلعت</button>` : r.review_note ? `<span class="s">ملاحظة القسم: ${esc(r.review_note)}</span>` : ""}${["error", "waiting_key"].includes(r.status) ? `<button type="button" class="btn" data-srretry="${r.id}">إعادة الترجمة</button>` : ""}</div>` : ""}</div>`; }
/* بيان تالف في تسجيل واحد لا يوقف بقية القائمة */
function srCardSafe(r){ try { return srCard(r); } catch (e) { logErr("srCard", e); return `<div class="panel sr-i"><div class="check warn"><b>${esc(r.khatib || "تسجيل")}</b><span>تعذّر عرض بيانات هذا التسجيل.</span></div><div class="sr-a" id="sra-${esc(r.id)}">` + srActs(r) + `</div></div>`; } }
document.addEventListener("click", async ev => { const tg = ev.target.closest("[data-srtext-toggle]"); if (tg) { (S.f.srTextClosed ||= {})[tg.dataset.srtextToggle] = tg.parentElement.open; return; } const t = ev.target.closest("[data-srplay],[data-srok],[data-srretry],[data-srcopy],[data-srcopyo]"); if (!t) return; const D = t.dataset;
  if (D.srcopy || D.srcopyo) { const r = S.srecs.find(x => x.id === (D.srcopy || D.srcopyo)); if (!r || (D.srcopy && !srArabicOK(r.translation))) return toast("لا يوجد نص عربي صالح للنسخ"); const txt = D.srcopy ? `${r.kind === "lesson" ? "درس ديني" : "خطبة الجمعة"} ${r.fri ? fmt(r.fri) : ""}، ${r.comm}، الخطيب: ${r.khatib || ""}\n\n${r.translation}` : r.transcript; try { await navigator.clipboard.writeText(txt); toast("نُسخ"); } catch (_) { toast("تعذّر النسخ"); } return; }
  if (D.srplay) { const r = S.srecs.find(x => x.id === D.srplay) || (await sb.from("sermon_recs").select("id,path,secs,fri,khatib").eq("id", D.srplay).maybeSingle()).data; if (!r) return toast("تعذّر تحميل التسجيل"); const { data } = await sb.storage.from("requests").createSignedUrl(r.path, 3600); if (!data?.signedUrl) return toast("تعذّر تحميل التسجيل");
    return srPlay(data.signedUrl, r, $("#sra-" + r.id)); }
  if (D.srok) { const id = D.srok, note = $("#srn-" + id)?.value.trim() || null; const { error } = await dbHit(sb.from("sermon_recs").update({ reviewed_by:S.me?.id, reviewed_at:new Date().toISOString(), review_note:note }).eq("id", id)); if (error) return writeFail(error); await srecLoad(); render(); return toast("سُجّل الاطلاع"); }
  if (D.srretry) { const { error } = await sb.rpc("staff_sermon_retry", { p_id:D.srretry }); if (error) return writeFail(error); toast("أُعيد إرسالها للترجمة"); setTimeout(async () => { await srecLoad(); render(); }, 4000); } });
hookOn("priorities", P0 => { const P = P0; const n = S.srecs.filter(srIsNew).length;
  if (n) P.push({ w:60, k:"gold", t:`خطب لم يُطّلع عليها: ${arCount(n, "تسجيل")}`, s:"من بوابة إنجاز، مع الترجمة العربية", act:{ go:"sermrec", l:"استماع" } }); return P.sort((a, b) => b.w - a.w); }, "add43:_prio53s");

/* the week's official sermon topic: sermons are compared against it automatically */
