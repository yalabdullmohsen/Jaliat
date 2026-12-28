(() => {
const D = window.__DB, uid = localStorage.getItem("uid"), me = () => D.profiles.find(p => p.id === uid);
const depts = D.depts, parentOf = c => depts.find(d => d.code === c)?.parent;
const deptOk = d => { const m = me()?.dept; return !!m && (m === "all" || m === d || parentOf(d) === m); };
const SCOPED = ["dept_items", "notes", "audit", "od_saves", "dept_backups", "feature_requests"];
const COMM = ["acts", "khatibs", "refs", "requests", "tasks", "questions", "chat_messages", "backups", "bookings", "attendance", "sermons", "watheqa_docs", "wq_track", "watheqa_outbox"];
const vis = (t, r) => SCOPED.includes(t) ? (t === "feature_requests" ? (r.uid === uid || deptOk(r.dept)) : deptOk(r.dept)) : COMM.includes(t) ? (r.dept || "com_m") === sec() && deptOk(sec()) : t === "my_notes" ? r.user_id === uid : true;
const JL = ["com_m", "daw_w", "com_w"];
/* v379: القسم المفتوح كما في cur_dept(): قسم الموظف، وإلا اختياره في المبدّل */
function sec(){ const p = me() || {}; return JL.includes(p.dept) ? p.dept : JL.includes(p.view_dept) ? p.view_dept : "com_m"; }
const uuid = () => crypto.randomUUID(), now = () => new Date().toISOString();
const err = m => ({ message: m, code: "42501" });
D.calls = []; D.errors = [];
const audit = (tbl, row, action, dept, summary) => D.audit.push({ id: D.audit.length + 100, at: now(), user_id: uid, tbl, row_id: String(row.id), action, summary, dept });
function from(t) {
  D[t] ||= [];
  const q = { f: [], op: "select", lim: 1e9, ord: null, one: false, maybe: false, rows: null, patch: null };
  const run = () => {
    D.calls.push(["from", t, q.op]);   /* v252: كل استعلام جدول يُعدّ أثرًا (زر تحديث) */
    if (D.missingTables && D.missingTables.includes(t)) return { data: null, error: { message: "Could not find the table", code: "PGRST205" } };   /* v263: جدول غير موجود بعد */
    if (D.failAll && q.op === "select") return { data: null, error: { message: "خطأ خادم اصطناعي", code: "500" } };   /* v252: حالة خطأ الخادم */
    const rows = D[t]; let out = rows.filter(r => vis(t, r) && q.f.every(fn => fn(r)));
    if (q.op === "select") {
      if (q.ord) out = [...out].sort((a, b) => (a[q.ord.c] > b[q.ord.c] ? 1 : -1) * (q.ord.asc ? 1 : -1));
      const tot = out.length; out = out.slice(q.off || 0, (q.off || 0) + Math.min(q.lim, D.maxRows || 1000)); q.total = tot;
      if (q.one) return out.length ? { data: out[0], error: null } : (q.maybe ? { data: null, error: null } : { data: null, error: err("no rows") });
      return { data: out, error: null, count: (q.total ?? out.length) + (D.inflateCount || 0) };   /* v252: inflateCount يقلّد جلبًا ناقصًا */
    }
    if (q.op === "insert" || q.op === "upsert") {
      const res = [];
      for (const x of [].concat(q.rows)) {
        const ex = x.id && rows.find(r => r.id === x.id);
        let r = ex ? { ...ex, ...x } : { id: x.id || (t === "notes" || t === "dept_items" ? uuid() : rows.length + 1), created_at: now(), updated_at: now(), ...x };
        if (["notes", "od_saves"].includes(t) && !r.dept) r.dept = "com_m";
        if (t === "od_saves" && !r.user_id) r.user_id = uid;
        if (t === "dept_items" && !r.created_by) r.created_by = uid;
        if (t === "feature_requests" && !r.uid) r.uid = uid;
        if (SCOPED.includes(t) && t !== "feature_requests" && !deptOk(r.dept)) return { data: null, error: err('new row violates row-level security policy for table "' + t + '"') };
        if (COMM.includes(t) && !deptOk("com_m")) return { data: null, error: err("rls") };
        if (ex) Object.assign(ex, r); else rows.push(r);
        if (["notes", "dept_items"].includes(t)) audit(t, r, ex ? "UPDATE" : "INSERT", r.dept, r.title || r.data?.title || r.id);
        res.push(ex || r);
      }
      return q.one ? { data: res[0], error: null } : { data: res, error: null };
    }
    if (q.op === "update") { out.forEach(r => { Object.assign(r, q.patch); if (["notes", "dept_items"].includes(t)) audit(t, r, "UPDATE", r.dept, r.title || r.data?.title); }); return { data: q.one ? out[0] : out, error: null }; }
    if (q.op === "delete") { out.forEach(r => { rows.splice(rows.indexOf(r), 1); if (["notes", "dept_items"].includes(t)) audit(t, r, "DELETE", r.dept, r.title || r.data?.title); }); return { data: out, error: null, count: out.length }; }
  };
  const api = {
    select() { return api; }, insert(r) { q.op = "insert"; q.rows = r; return api; }, upsert(r) { q.op = "upsert"; q.rows = r; return api; },
    update(p) { q.op = "update"; q.patch = p; return api; }, delete() { q.op = "delete"; return api; },
    eq(c, v) { q.f.push(r => r[c] === v); return api; }, neq(c, v) { q.f.push(r => r[c] !== v); return api; }, in(c, a) { q.f.push(r => a.includes(r[c])); return api; },
    gte(c, v) { q.f.push(r => r[c] >= v); return api; }, is(c, v) { q.f.push(r => v === null ? r[c] == null : r[c] === v); return api; },
    not(c, op, v) { const L = op === "in" ? String(v).replace(/^\(|\)$/g, "").split(",") : [v]; q.f.push(r => op === "is" ? !(v === null ? r[c] == null : r[c] === v) : !L.includes(String(r[c]))); return api; }, lte(c, v) { q.f.push(r => r[c] <= v); return api; },
    gt(c, v) { q.f.push(r => r[c] > v); return api; }, lt(c, v) { q.f.push(r => r[c] < v); return api; }, range(a, b) { q.off = a; q.lim = b - a + 1; return api; }, or() { return api; },
    like(c, v) { const re = new RegExp('^' + String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$'); q.f.push(r => re.test(String(r[c] ?? ''))); return api; }, ilike(c, v) { return api.like(c, v); },
    order(c, o) { q.ord = { c, asc: o?.ascending !== false }; return api; }, limit(n) { q.lim = n; return api; },
    single() { q.one = true; return api; }, maybeSingle() { q.one = true; q.maybe = true; return api; },
    then(ok, no) { try { return Promise.resolve(run()).then(ok, no); } catch (e) { D.errors.push(String(e)); return Promise.resolve({ data: null, error: err(String(e)) }).then(ok, no); } },
  };
  return api;
}
const scopeItems = (t, p) => D[t].filter(r => deptOk(r.dept) && (p == null || r.dept === p));
/* خطيب تجريبي في الخادم الوهمي والواجهة معًا */
window.khSeed = (id, data) => { const r = { id, dept:"com_m", data }; (D.khatibs ||= []).push(r); putRow("khatibs", JSON.parse(JSON.stringify(r))); };
/* v712: تقليد row_save وref_save كما في docs/migrations/2026-12-25_v712_safe_save_perms.sql */
const jv = v => v === undefined || v === null || v === "" ? null : JSON.stringify(v);
function merge3(cur, base, next){ const m = { ...cur }, conflicts = []; base ||= cur; for (const k of new Set([...Object.keys(base), ...Object.keys(next)])) { const b = jv(base[k]), n = jv(next[k]), c = jv(cur[k]); if (n === b || n === c) continue; if (c !== b) { conflicts.push({ f:k, base:base[k], now:cur[k], mine:next[k] }); continue; } if (k in next) m[k] = next[k]; else delete m[k]; } return { m, conflicts }; }
const fkey = (r, x) => r === "mosques" ? x.id : r === "docs" ? x.no : r === "comms" ? x.name : [x.comm || "", x.phone || "", x.name || ""].join("|");
const rpcs = {
  row_save: a => { D.calls.push(["from", a.p_tbl, "update"]); const r = (D[a.p_tbl] || []).find(x => String(x.id) === a.p_id); if (!r) return { ok:false, gone:true, conflicts:[] }; if (me()?.role === "viewer") return err("لا تملك صلاحية تعديل هذا السجل");
    const { m, conflicts } = merge3(r.data || {}, a.p_base, a.p_next || r.data || {}); for (const [k, v] of Object.entries(a.p_expect || {})) if (r[k] !== v && r[k] !== a.p_cols?.[k]) conflicts.push({ f:k, base:v, now:r[k], mine:a.p_cols?.[k] });
    if (conflicts.length) return { ok:false, conflicts, row:{ ...r } }; Object.assign(r, a.p_cols || {}, { data:m, updated_at:now(), updated_by:uid }); return { ok:true, row:{ ...r } }; },
  ref_save: a => { D.calls.push(["from", "refs", "update"]); const r = D.refs.find(x => x.id === a.p_ref), n = a.p_ref.replace(/^.*:/, ""); if (!r) return err("rls"); let L = [...r.data.list]; const conflicts = [], ids = {};
    for (const o of a.p_ops) { const k = fkey(n, o.item || o.base), i = L.findIndex(x => fkey(n, x) === k);
      if (o.op === "add") { if (i < 0) L.push(o.item); else if (JSON.stringify(L[i]) !== JSON.stringify(o.item)) conflicts.push({ f:k, why:"exists" }); }
      else if (o.op === "del") { if (i >= 0) L.splice(i, 1); }
      else if (i < 0) conflicts.push({ f:k, why:"gone" }); else { const x = merge3(L[i], o.base, o.next); if (x.conflicts.length) conflicts.push(...x.conflicts.map(c => ({ ...c, item:k }))); else L[i] = x.m; } }
    if (conflicts.length) return { ok:false, conflicts, row:{ ...r } }; r.data = { list:L }; r.updated_by = uid; return { ok:true, row:{ ...r }, ids }; },
  staff_deeds: a => { const adm = ((D.profiles.find(p => p.id === localStorage.getItem("uid")) || {}).role === "admin"), me = localStorage.getItem("uid"), P = D.profiles.filter(p => p.active && (p.id === me || adm && deptOk(p.dept || "com_m")));
    return { since:"2026-10-18", adm, people:P.map(p => ({ id:p.id, name:p.name, title:p.title || null, role:p.role, last:adm ? "2026-12-15T06:00:00Z" : null })), rows:(D.deeds || []).filter(r => P.some(p => p.id === r[0]) && r[3].slice(0, 10) >= a.p_from && r[3].slice(0, 10) <= a.p_to) }; },
  team_backup: () => deptOk("com_m") ? { at: now(), tables: { acts: D.acts || [], notes: D.notes } } : { at: now(), tables: { dept_items: scopeItems("dept_items"), notes: scopeItems("notes"), feature_requests: scopeItems("feature_requests") } },
  take_dept_backup: a => { if (!deptOk(a.p_dept) || !["admin", "editor"].includes(me().role)) return err("not allowed"); D.dept_backups.push({ id: D.dept_backups.length + 1, dept: a.p_dept, at: now(), data: { tables: { dept_items: scopeItems("dept_items", a.p_dept), notes: scopeItems("notes", a.p_dept) } } }); return null; },
  // v225: مركز المعاملات — تقليد tx_list(p_filter) وtx_timeline(p_ref) على بيانات seed الاصطناعية
  tx_list: a => { const f = a.p_filter || {}, nz = x => String(x || "").toLowerCase().replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[\u064B-\u0652\u0640]/g, "");
    const W = nz(f.q).split(/\s+/).filter(Boolean);
    return (D.tx || []).filter(r => (!f.src || r.src === f.src) && (!f.status || r.status === f.status) && (!f.late || r.late > 0) && (!f.ref || r.ref === f.ref)
      && (!f.owner || r.owner === (f.owner === "me" ? uid : f.owner)) && W.every(w => nz([r.no, r.kind, r.party, r.subj, r.status, r.next_step].join(" ")).includes(w)))
      .map(r => ({ ...r, nconf: r.links.filter(l => l.st === "مؤكد").length, nsug: r.links.filter(l => l.st === "مقترح").length }))
      .sort((x, y) => y.late - x.late || (y.open - x.open) || String(y.at).localeCompare(String(x.at))); },
  tx_timeline: a => { const r = (D.tx || []).find(x => x.ref === a.p_ref); if (!r) return null; const ev = ((D.tx_events || {})[r.ref] || [{ at:r.at, title:"تاريخ الورود", detail:r.subj, src:"وثيقة", tok:r.wid ? "wq:" + r.wid : null }])
      .map(e => ({ who:null, tok:null, future:false, ...e })).sort((x, y) => x.at.localeCompare(y.at));
    const { links, ...tx } = r; return { tx, links, events: ev, next: { step:r.next_step, tok:r.next_tok, why:r.why, due:r.due, late:r.late } }; },
  exec_dashboard: () => me()?.role === "admin" || (me()?.role === "viewer" && me().dept === "all") ? D.exec || {} : err("لوحة القيادة للمدير ورئيس القسم فقط"),
  set_view_dept: a => { me().view_dept = a.p; return a.p; },
  my_authority: () => { const by = u => D.profiles.find(p => p.username === u)?.id || null, o = by("yousef"), h = by("fayez"); return { owner: !!uid && uid === o, head: !!uid && uid === h, owner_id: o, head_id: h }; },   // v715: الدور من الخادم؛ الأسماء هنا بيانات الاختبار
  set_user_dept: a => { D.profiles.find(p => p.id === a.p_uid).dept = a.p_dept; return null; },
  // v250 (P0): تقليد الدوال المحروسة بنفس قواعد الخادم (docs/migrations/2026-12-10_p0_*.sql)
  backup_status: () => me()?.role !== "admin" ? err("حالة النسخ للمدير فقط") : { list: (D.backups || []).map(b => ({ id: b.id, at: b.at, bytes: 1000 })), kept: (D.backups || []).length, can_download: me().dept === "all" },
  backup_get: a => me()?.role !== "admin" || me().dept !== "all" ? err("تنزيل محتوى النسخ لمدير الإدارة العامة فقط") : (D.backups || []).find(b => a.p_id == null || b.id === a.p_id) || err("النسخة غير موجودة"),
  reward_amounts: () => { const P = (D.settings || []).find(s => s.key === "perms")?.value || {}, has = k => (P[k] || []).includes(uid);
    return me()?.role === "admin" || has("fin_export") || has("iban_view") ? (D.reward_history || []).map(r => ({ id: r.id, amount: r.amount })) : err("المبالغ لأصحاب الصلاحية"); },
  settings_set: a => { const m = me(); if (!m) return err("غير مصرح"); const k = a.p_key;
    const ok = k === "perms" ? m.role === "admin" && m.dept === "all" : k === "permit_assets" ? m.username === "fayez" : k.startsWith("onedrive:") ? m.role === "admin" && k === "onedrive:" + uid
      : ["sermon_rate", "ai_lessons", "permit_epoch"].includes(k) || k.startsWith("pdone:") ? m.role === "admin" && deptOk("com_m") : m.role === "admin" && m.dept === "all";
    if (!ok) return err("غير مصرح"); D.settings ||= []; const ex = D.settings.find(s => s.key === k); if (ex) ex.value = a.p_value; else D.settings.push({ key: k, value: a.p_value }); return null; },
  settings_del: a => { const m = me(); if (!m || m.role !== "admin") return err("غير مصرح"); D.settings = (D.settings || []).filter(s => s.key !== a.p_key); return null; },
  permit_assets_get: () => ["admin", "editor"].includes(me()?.role) && deptOk("com_m") ? (D.settings || []).find(s => s.key === "permit_assets")?.value || {} : err("التوقيع والختم لمن يصدر التصاريح فقط"),
  profile_names: () => D.profiles.map(p => ({ id: p.id, name: p.name || p.username, active: p.active })),
};
/* بوابة الاعتماد الرسمي الواحد (docs/migrations/2026-12-20_01_injaz_one_official_approval.sql): مدير النظام أو رئيس القسم المعيّن في قسمه.
   افتراضية فقط: D.rpcFns في سكربت الاختبار تتقدم عليها. */
const approverRole = () => { const m = me(), d = sec(); return !m?.active || !deptOk(d) ? null : m.role === "admin" && m.username === "yousef" ? "system_admin" : m.username === "fayez" && m.dept === d && ["admin", "editor"].includes(m.role) ? "section_head" : null; };
const defaults = {
  injaz_approval_policy: () => !me() || !deptOk(sec()) ? err("اختر قسمًا متاحًا لحسابك.") : { dept: sec(), required: true, can_approve: !!approverRole(), approver_role: approverRole(), head_available: D.profiles.some(p => p.username === "fayez" && p.dept === sec() && p.active) },
  reward_can_approve: a => sec() === "com_m" && !!approverRole() && (!a.p_month || a.p_month < now().slice(0, 7) && !(D.reward_approvals || []).some(r => r.month === a.p_month)),
};
const client = {
  /* rpc قابل للسلسلة (order/range) كما في supabase-js، وD.rpcFns لتقليد دوال إضافية من سكربت الاختبار */
  from, rpc: (n, a) => { D.calls.push(["rpc", n, a]); const r = rpcs[n] || (D.rpcFns && D.rpcFns[n]) || defaults[n]; let f = 0, t = 1e9;
    const run = () => { if (D.failAll && n !== "my_perms") return { data: null, error: { message: "خطأ خادم اصطناعي", code: "500" } }; if (!r) return { data: null, error: null }; const v = r(a || {}); return v && v.message ? { data: null, error: v } : { data: Array.isArray(v) ? v.slice(f, Math.min(t + 1, f + (D.maxRows || 1000))) : v, error: null, count: Array.isArray(v) ? v.length + (D.inflateCount || 0) : null }; };
    const b = { order() { return b; }, range(x, y) { f = x; t = y; return b; }, then(ok, no) { return Promise.resolve().then(run).then(ok, no); }, catch(no) { return b.then(x => x, no); } }; return b; },
  auth: { getSession: async () => ({ data: { session: uid ? { user: { id: uid }, access_token: "t" } : null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signOut: async () => ({}), getUser: async () => ({ data: { user: { id: uid } } }), signInWithPassword: async () => ({ data: {}, error: null }), refreshSession: async () => ({ data: {}, error: null }) },
  channel: () => { const c = { on: () => c, subscribe: () => c, track: async () => {}, presenceState: () => ({}), send: async () => {} }; return c; }, removeChannel() {},
  functions: { invoke: async (n, o) => { D.calls.push(["fn", n, o?.body]); return { data: { ok: true }, error: null }; } },
  storage: { from: () => ({ upload: async () => ({}), getPublicUrl: () => ({ data: { publicUrl: "" } }), createSignedUrl: async p => ({ data: D.signed ? { signedUrl: D.signed + p } : {} }) }) },
};
let scopedSupabaseFixture={createClient:()=>client};
// The same-origin UMD first assigns a blank namespace; only fixture-overrides
// carrying a complete client factory may replace the synthetic browser client.
// The real UMD namespace (it exports SupabaseClient) must never replace it: that silently
// restored the production client, so the app never booted and only the login screen rendered.
Object.defineProperty(window,"supabase",{configurable:true,get:()=>scopedSupabaseFixture,set:v=>{if(typeof v?.createClient==="function"&&!("SupabaseClient" in v))scopedSupabaseFixture=v;}});
})();
