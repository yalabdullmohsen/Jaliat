/* ================= v39: letter follow-up (sent → in follow-up → done) + hall-booking letters on the halls page ================= */
async function wqtSet(id, state){ const note = $("#wqt-n")?.value.trim() || null;
  const { data, error } = await sb.from("wq_track").upsert({ wq_id:id, state, note, by_user:S.me.id, at:new Date().toISOString() }).select().single(); if (error) return writeFail(error);
  S.wqt.set(id, data); toast(state === "done" ? "سُجّل الكتاب منجزًا ✓" : "أُعيد الكتاب لقيد المتابعة"); if (S.form?.kind === "wq" && S.form.id === id) closeDrawer();   /* الكتاب قد يُعاد رسمه أثناء الحفظ */ render(); return true; }

/* halls page: letters we sent to book halls, with their state */
const WQ_HALL = /حجز|قاعة|قاعه|مسرح|خيمة|خيمه/;
function hallLetters(){ const reply = wqIndex(); return S.wq.filter(w => wqDir(w) === "out" && WQ_HALL.test(w.subj || "") && wqDate(w) >= addDays(TODAY, -150)).sort((a, b) => wqDate(b).localeCompare(wqDate(a))).map(w => ({ w, r:reply.get(w.id), st:wqStage(w, reply), v:wqStateView(w, reply) })); }
hookOn("vHalls", h => { const L = hallLetters(); if (!L.length) return h; const wait = L.filter(x => x.st !== "done");
  const box = `<div class="panel hl-w"><div class="panel-b"><div class="hl-h"><b>${ei("mail")}كتب حجز القاعات</b><span class="chip ${wait.length ? "warn" : "ok"}">${wait.length ? `${wait.length} بانتظار الرد` : "كلها منجزة ✓"}</span></div>
    <div class="hl-l">${capRows(L.map(({ w, r, st, v }) => `<button type="button" class="hl-i" data-wq="${esc(w.id)}"><span class="hl-t"><b>${esc(w.subj)}</b><span class="s">إلى: ${esc(wqClean(w.to_whom).replace(/^مدير\s+/, ""))} · أُرسل ${fmt(wqDate(w))}</span></span><span class="chip ${esc(st === "done" && !r ? "ok" : v[1] || "warn")}">${st === "done" && !r ? "منجز" : esc(v[0])}</span></button>`), 8)}</div></div></div>`;
  return box + h; }, "add39:vHalls");
hookOn("priorities", P0 => { const P = P0; if (!S.wq?.length) return P; const reply = wqIndex(); const old = S.wq.filter(w => wqDir(w) === "out" && wqIsJal(w) && !reply.has(w.id) && !S.wqt.get(w.id) && wqDate(w) >= addDays(TODAY, -60) && wqDate(w) <= addDays(TODAY, -14));
  if (old.length && S.canWrite) P.push({ w:70, k:"warn", t:`${arCount(old.length, "كتاب")} أرسلناه قبل أكثر من أسبوعين ولم يصل رده`, s:"تابعها مع الجهة أو سجّلها منجزة", act:{ go:"watheqa", l:"تابعها" } }); return P.sort((a, b) => b.w - a.w); }, "add39:_prio39");
document.addEventListener("click", ev => { const t = ev.target.closest("[data-wqts]"); if (!t) return; const [st, id] = t.dataset.wqts.split(":"); wqtSet(id, st); });

/* ================= v40: sidebar search، type to find any page ================= */
const NAV_KW = { docs:"موافقات وثائق تصاريح", fix:"ناقص بيانات توزيع", rewards:"مكافآت رواتب بنوك ايبان", khatibs:"خطباء جمعة", watheqa:"كتب مراسلات", halls:"قاعات حجز مسرح", renew:"تحديث بيانات منسقين", avail:"تعارض وقت متاح", portal:"بوابة منسقين رابط", whatsapp:"واتساب", decisions:"قرارات تعميم", recs:"توصيات اقتراح", report:"تقرير شهري", stats:"إحصائيات", backups:"نسخ احتياطي", users:"مستخدمين صلاحيات حسابات" };
function navSearchMount(){ const nav = $("#nav"); if (!nav || $("#nav-q")) return;
  nav.insertAdjacentHTML("afterbegin", `<div class="nav-q"><svg><use href="#i-search"/></svg><input id="nav-q" type="search" placeholder="ابحث في القائمة…" autocomplete="off" aria-label="ابحث في القائمة"></div>`); }
function navFilter(q){ const k = String(q || "").trim(), nav = $("#nav"); if (!nav) return; nav.classList.toggle("q-on", !!k);
  const B = [...nav.querySelectorAll("button[data-nav]")], ok = new Set(qList(B, k, b => b.textContent + " " + (NAV_KW[b.dataset.nav] || ""))); B.forEach(b => { const hit = ok.has(b); b.classList.toggle("q-hide", !hit); });
  nav.querySelectorAll(".ng").forEach(g => { const any = [...g.querySelectorAll("button[data-nav]")].some(b => !b.classList.contains("q-hide")); g.classList.toggle("q-hide", !!k && !any); if (k) g.classList.toggle("q-open", any); else g.classList.remove("q-open"); }); }
/* ARC-02: سجل hooks بدل الغلاف (_afterRender40) */
hookOn("afterRender:chain", function(){ navSearchMount(); const i = $("#nav-q"); if (i?.value) navFilter(i.value); }, "add39:ar1");
document.addEventListener("input", ev => { if (ev.target.id === "nav-q") navFilter(ev.target.value); });
document.addEventListener("keydown", ev => { if (ev.target.id !== "nav-q") return;
  if (ev.key === "Escape") { ev.target.value = ""; navFilter(""); ev.target.blur(); }
  if (ev.key === "Enter") { const b = [...document.querySelectorAll("#nav button[data-nav]:not(.q-hide)")].find(x => x.offsetParent); if (b) { b.click(); ev.target.value = ""; navFilter(""); } } });
document.addEventListener("click", ev => { if (ev.target.closest("#nav button[data-nav]") && $("#nav-q")?.value) { $("#nav-q").value = ""; navFilter(""); } });

/* ================= v41: every WhatsApp message is sent from «واتساب القسم» inside «إنجاز» (full page, no going outside) ================= */

