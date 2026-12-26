/* ===== v70: «عاجي ملكي» — approved light theme: ivory, royal green, gold + home hero ===== */
/* ===== v72: smarter «أولويات اليوم» — IBAN problems and the Friday sermon window are linked in ===== */
S.ibIss = []; S.fwin = null;
async function smartLoad72(){ try { const [a, b] = await Promise.all([sb.from("khatib_bank").select("cid,name,issue").not("issue", "is", null), sb.rpc("sermon_window_now")]);
  S.ibIss = a.data || S.ibIss; if (!b.error) S.fwin = b.data || null; if (S.view === "home") render(); } catch (e) { logErr("add57", e); } }
hookOn("boot9", () => { setTimeout(smartLoad72, 1500); }, "add57:_boot9s72");
hookOn("priorities", P0 => { const P = P0;
  if (S.ibIss.length && S.canWrite) P.push({ w:66, k:"warn", t:`${S.ibIss.length} آيبان خطيب عليه ملاحظة قبل صرف المكافآت`, s:S.ibIss.slice(0, 2).map(x => x.name).join(" · "), act:{ go:"rewards", l:"الكشف" } });
  const w = S.fwin; if (w && w.opens) { const t12 = d => kwClock(d);   /* COH-1: مصدر وقت الكويت الموحّد (add400) */
    const now = Date.now(), o = +new Date(w.opens), c = +new Date(w.closes), got = (S.srecs || []).filter(r => r.kind !== "lesson" && r.fri === w.fri).length, tot = S.khatibs?.size || 0;
    if (now >= o && now <= c + 3 * 3600e3) P.push({ w:84, k:now <= c ? "gold" : (got < tot ? "warn" : "ok"), t:now <= c ? `تسجيل خطبة الجمعة مفتوح الآن حتى ${t12(c)}` : `وصلت ${arCount(got, "خطبة")} من ${arCount(tot, "مسجد", { acc:1 })} هذه الجمعة`, s:now <= c ? `وصل حتى الآن ${arCount(got, "تسجيل")}` : "التسجيل أُغلق بعد الصلاة", act:{ go:"sermrec", l:"التسجيلات" } });
    else if (o - now > 0 && o - now < 36 * 3600e3) P.push({ w:40, k:"", t:`الجمعة: تسجيل الخطب يفتح ${t12(o)} ويُغلق ${t12(c)}`, s:"المنسقون يسجّلون من البوابة وقت الخطبة فقط", act:{ go:"sermrec", l:"التسجيلات" } }); }
  return P.sort((a, b) => b.w - a.w); }, "add57:_prio72");
