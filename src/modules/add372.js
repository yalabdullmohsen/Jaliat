/* add372: في تفاصيل الطلب: من قرّر ومتى (اعتماد أو رفض)، وما الذي يغيّره طلب «تحديث بيانات» بالضبط.
   القرار يحفظه مشغّل القاعدة req_decided_stamp في data.decided (منذ 18/12/2026؛ ما قبله الوقت فقط).
   التغييرات من الدالة req_changes: المطبَّق فعلًا عند الاعتماد، أو ما سيتغيّر، أو ما كان سيتغيّر لو اعتُمد. */
const RQ372_V = { "مرفوض":"رُفض", "معتمد":"اعتُمد", "مكتمل":"اكتمل", "ملغى":"أُلغي" };
function rq372Dec(r){ const d = r.data?.decided; if (!d || !d.at || rq5Open(r)) return "";
  const v = RQ372_V[d.status || r.status] || (d.status || r.status), n = d.name || (d.by ? whoName(d.by) : "");
  return n ? `${v} بواسطة ${n}، ${fmtTime(d.at)}` : `${v} في ${fmtTime(d.at)}، ولم يكن اسم الموظف يُسجَّل قبل 18/12/2026`; }
const rq372T = { applied:"ما تغيّر عند الاعتماد", undone:"ما تغيّر عند الاعتماد ثم أُلغي", plan:"ما سيتغيّر عند الاعتماد", rejected:"ما كان سيتغيّر لو اعتُمد", old:"البيانات التي أرسلها المنسق" };
function rq372Chg(r){ if (r.data?.kind !== "تحديث بيانات") return "";
  S.rqChg = S.rqChg || {}; const c = S.rqChg[r.id];
  if (c === undefined) { S.rqChg[r.id] = null; sb.rpc("req_changes", { p_id:r.id }).then(({ data }) => { S.rqChg[r.id] = data || { mode:"none", items:[] }; if (S.rxx === r.id) { const y = scrollY; render(); scrollTo(0, y); } }); }
  if (!c) return `<section class="rk-a"><h4>${esc("ما الذي يتغيّر")}</h4><p class="s">${esc(c === null ? "جارٍ التحميل…" : "تعذّر عرض التغييرات")}</p></section>`;
  const I = c.items || [], t = rq372T[c.mode] || "ما الذي يتغيّر", at = c.at ? `، ${fmtTime(c.at)}` : "";
  let F = I.map(x => [x.l || "", !x.was ? `جديد: ${x.now || ""}` : !x.now ? `حُذف: ${x.was}` : `كان: ${x.was}\nأصبح: ${x.now}`]);
  if (c.mode === "old") F = (r.data?.team || []).filter(m => m && m.name).map(m => [m.role || "عضو", [m.name, m.phone, m.email].filter(Boolean).join("، ")]);
  const body = F.length ? rq5Dl(F) : `<p class="s">${esc(c.mode === "old" ? "لا بيانات مرسلة" : "لا فرق عن البيانات المسجّلة")}</p>`;
  return `<section class="rk-a"><h4>${esc(t + at)}</h4>` + body + (c.mode === "old" ? `<p class="s">${esc("اعتُمد قبل بدء تسجيل التغييرات، فلا يُعرف ما كان قبله")}</p>` : "") + `</section>`; }
const _rq372F = rq5Facts;
rq5Facts = function(r){ const h = _rq372F(r), dc = rq372Dec(r), row = dc ? `<div><dt>${esc("القرار")}</dt><dd><bdi>${esc(dc)}</bdi></dd></div>` : "";
  const base = !row ? h : h ? h.replace(`<dl class="rk-dl">`, `<dl class="rk-dl">` + row) : `<section class="rk-a"><h4>${esc("المتابعة")}</h4><dl class="rk-dl">` + row + `</dl></section>`;
  return base + rq372Chg(r); };
