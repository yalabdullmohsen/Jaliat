/* add444 (21/12/2026، أمر يوسف): شارة القسم في القائمة تختفي عند دخوله، وتعود فقط بما يصل بعد آخر دخول.
   قاعدة عامة لكل شارات القائمة (.nb داخل [data-nav]) أيًّا كانت الوحدة التي تكتبها: تكتب العدد الكامل كما هي،
   وهذه الطبقة تعرض الفرق عن آخر عدد رآه الموظف في ذلك القسم. ما يُنجَز يُنقص العدد فيختفي تلقائيًا. */
const NB444 = { k:() => "nb-seen:" + (S.me?.id || ""),
  get(){ try { return JSON.parse(localStorage.getItem(this.k()) || "{}") || {}; } catch (e) { logErr("add444:get", e); return {}; } },
  put(o){ try { localStorage.setItem(this.k(), JSON.stringify(o)); } catch (e) { logErr("add444:put", e); } } };
function nb444(s){ const key = s.closest("[data-nav]")?.dataset.nav; if (!key) return; const t = s.textContent.trim();
  if (t === (s.dataset.shown ?? null)) return;   // ما كتبته هذه الطبقة نفسها
  const n = parseInt(t.replace(/[^0-9]/g, ""), 10) || 0, seen = NB444.get(); let m = +seen[key] || 0;
  if (S.view === key || n < m) { m = n; seen[key] = n; NB444.put(seen); }
  const d = n - m; s.dataset.raw = n; s.dataset.shown = d ? String(d) : ""; s.textContent = s.dataset.shown; s.hidden = !d; }
function nbSeen444(){ const b = document.querySelector(`#nav [data-nav="${CSS.escape(S.view || "")}"] .nb`); if (!b) return;
  const seen = NB444.get(); seen[S.view] = +b.dataset.raw || 0; NB444.put(seen); b.dataset.shown = ""; b.textContent = ""; b.hidden = true; }
const NBO444 = new MutationObserver(M => { const L = new Set(); for (const m of M) { const s = (m.target.nodeType === 3 ? m.target.parentElement : m.target)?.closest?.(".nb"); if (s) L.add(s);
  m.addedNodes?.forEach(x => { if (x.nodeType === 1) (x.matches(".nb") ? [x] : x.querySelectorAll(".nb")).forEach(y => L.add(y)); }); } L.forEach(nb444); });
hookOn("afterRender:chain", function(){ const nav = $("#nav"); if (nav && !nav.dataset.nb444) { nav.dataset.nb444 = "1"; NBO444.observe(nav, { childList:true, subtree:true, characterData:true }); nav.querySelectorAll(".nb").forEach(nb444); } nbSeen444(); }, "add444:seen");
