// (الإصدار 14، 15/12/2026): يوسف وحده مالك النظام؛ مدير القسم يوافق على حسابات قسمه فقط ولا يمنح صلاحية مدير.
// (الإصدار 13، 15/12/2026): «rename_self»: كل موظف يغيّر اسم المستخدم واسمه الظاهر لحسابه هو من «حسابي» (طلب يوسف).
// manage-users (الإصدار 11، 15/12/2026، بتفويض يوسف): «self_approve»: طلب حساب لقسم التعريف بالإسلام - نساء (daw_w)
//   يُفتح تلقائيًا بلا مراجعة بعد إرساله مباشرة (القسم من طلب الحساب نفسه في الخادم، acct_req_dept). بقية الأقسام كما هي بموافقة المالك.
// (الإصدار 10، 9/12/2026): الحد الأدنى لكلمة المرور 12 حرفًا عند إنشاء حساب أو تغيير كلمته (كان 6). الحسابات الحالية لا تتأثر.
// (الإصدار 8): مدير القسم يدير حسابات قسمه فقط، وحساب dept='all' (yousef وsat) يدير الكل.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { pwnedCount } from "../_shared/pwned.ts";
const PWNED_MSG = "كلمة المرور ظهرت في تسريبات معروفة؛ اختر كلمة أخرى";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const DOMAIN = "jaliyat.local";
const ROLES = ["admin", "editor", "viewer"];
const OWNERS = ["yousef"]; // v370: يوسف وحده مدير النظام بالكامل؛ مدير القسم (فايز لقسم الجاليات رجال) يوافق على طلبات قسمه فقط
const PW_MIN = 12;
const PW_MSG = `كلمة المرور ${PW_MIN} حرفًا على الأقل`;
const rnd = () => crypto.randomUUID() + crypto.randomUUID();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const body = await req.json();
    const act = body.action;
    if (act === "self_approve") {
      const AUTO = ["daw_w", "com_w"]; // أقسام تُفتح حساباتها بلا مراجعة (قرار يوسف 15/12/2026)
      const { data: r } = await admin.from("account_requests").select("*").eq("id", body.id).single();
      if (!r || String(r.username).toLowerCase() !== String(body.username || "").toLowerCase()) return json({ error: "الطلب غير موجود" }, 404);
      if (r.status !== "pending") return json({ ok: r.status === "approved", status: r.status });
      const { data: dept } = await admin.rpc("acct_req_dept", { p_title: r.title || "" });
      if (!AUTO.includes(String(dept))) return json({ ok: false, status: "pending" });
      if (Date.now() - new Date(r.created_at).getTime() > 3600e3) return json({ ok: false, status: "pending" });
      const { data: claimed } = await admin.from("account_requests").update({ status: "approved", decided_at: new Date().toISOString(), note: "فُتح تلقائيًا (قسم التعريف بالإسلام - نساء، بتفويض يوسف)" }).eq("id", r.id).eq("status", "pending").select("id");
      if (!claimed?.length) return json({ ok: false, status: "pending" });
      const undo = async () => { await admin.from("account_requests").update({ status: "pending", decided_at: null, note: null }).eq("id", r.id); };
      const { data: c, error } = await admin.auth.admin.createUser({ email: `${r.username}@${DOMAIN}`, password: rnd(), email_confirm: true });
      if (error) { await undo(); return json({ error: /already|registered|exists/i.test(error.message) ? "اسم المستخدم مستخدم من قبل" : error.message }, 400); }
      const { error: he } = await admin.rpc("set_user_hash", { p_uid: c.user!.id, p_hash: r.pass_hash });
      if (he) { await admin.auth.admin.deleteUser(c.user!.id); await undo(); return json({ error: he.message }, 400); }
      const { error: pe } = await admin.from("profiles").insert({ id: c.user!.id, username: r.username, name: r.name, title: r.title || "", role: "editor", dept });
      if (pe) { await admin.auth.admin.deleteUser(c.user!.id); await undo(); return json({ error: pe.message }, 400); }
      await admin.from("account_requests").update({ pass_hash: null, role: "editor" }).eq("id", r.id);
      return json({ ok: true, status: "approved" });
    }
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: u, error: ue } = await admin.auth.getUser(token);
    if (ue || !u?.user) return json({ error: "يلزم تسجيل الدخول" }, 401);
    const { data: me } = await admin.from("profiles").select("role,active,username,dept").eq("id", u.user.id).single();
    if (act === "rename_self") {
      if (!me || !me.active) return json({ error: "الحساب غير مفعّل" }, 403);
      const patch: Record<string, unknown> = {};
      if (body.name !== undefined) { const n = String(body.name).trim().replace(/\s+/g, " "); if (n.length < 3 || n.length > 80) return json({ error: "اكتب الاسم الكامل (3 أحرف على الأقل)" }, 400); patch.name = n; }
      if (body.username !== undefined) {
        const nu = String(body.username).trim().toLowerCase();
        if (nu !== me.username) {
          if (["yousef", "fayez"].includes(me.username)) return json({ error: "اسم مستخدم مدير النظام ومدير القسم ثابت لأن الصلاحيات مربوطة به" }, 400);
          if (!/^[a-z0-9._-]{3,30}$/.test(nu)) return json({ error: "اسم المستخدم بحروف إنجليزية أو أرقام (3 أحرف على الأقل)" }, 400);
          const { data: dup } = await admin.from("profiles").select("id").eq("username", nu).neq("id", u.user.id).maybeSingle();
          const { data: dupR } = await admin.from("account_requests").select("id").eq("username", nu).eq("status", "pending").maybeSingle();
          if (dup || dupR) return json({ error: "اسم المستخدم مستخدم من قبل، اختر غيره" }, 400);
          const { error: ee } = await admin.auth.admin.updateUserById(u.user.id, { email: `${nu}@${DOMAIN}`, email_confirm: true });
          if (ee) return json({ error: /already|registered|exists/i.test(ee.message) ? "اسم المستخدم مستخدم من قبل، اختر غيره" : ee.message }, 400);
          patch.username = nu;
        }
      }
      if (Object.keys(patch).length) { const { error } = await admin.from("profiles").update(patch).eq("id", u.user.id); if (error) return json({ error: error.message }, 400); }
      return json({ ok: true, ...patch });
    }
    if (!me || me.role !== "admin" || !me.active) return json({ error: "هذه العملية لمدير القسم أو مدير النظام فقط" }, 403);

    const myDept: string = me.dept || "com_m";
    const { data: depts } = await admin.from("depts").select("code,parent");
    const inScope = (d: string | null | undefined) => {
      const c = d || "com_m";
      return myDept === "all" || myDept === c || !!depts?.some((x) => x.code === c && x.parent === myDept);
    };
    const targetOk = async (id: string) => {
      const { data: t } = await admin.from("profiles").select("dept").eq("id", id).single();
      return !!t && inScope(t.dept);
    };

    if (act === "approve_request" || act === "reject_request") {
      const { data: r } = await admin.from("account_requests").select("*").eq("id", body.id).single();
      if (!r) return json({ error: "الطلب غير موجود" }, 404);
      const { data: rDept } = await admin.rpc("acct_req_dept", { p_title: r.title || "" });
      if (!OWNERS.includes(me.username) && !(rDept && myDept === rDept)) return json({ error: "الموافقة على هذا الطلب لمدير النظام أو مدير قسمه" }, 403);
      if (r.status !== "pending") return json({ error: "تم البت في هذا الطلب مسبقاً" }, 400);
      if (act === "reject_request") {
        await admin.from("account_requests").update({ status: "rejected", pass_hash: null, decided_by: u.user.id, decided_at: new Date().toISOString(), note: String(body.note || "") }).eq("id", r.id).eq("status", "pending");
        return json({ ok: true });
      }
      const { data: claimed } = await admin.from("account_requests").update({ status: "approved", decided_by: u.user.id, decided_at: new Date().toISOString() }).eq("id", r.id).eq("status", "pending").select("id");
      if (!claimed?.length) return json({ error: "تم البت في هذا الطلب مسبقاً" }, 400);
      const undo = async () => { await admin.from("account_requests").update({ status: "pending", decided_by: null, decided_at: null }).eq("id", r.id); };
      const role = ROLES.includes(body.role) ? body.role : "editor";
      const { data: c, error } = await admin.auth.admin.createUser({ email: `${r.username}@${DOMAIN}`, password: rnd(), email_confirm: true });
      if (error) { await undo(); return json({ error: /already|registered|exists/i.test(error.message) ? "اسم المستخدم مستخدم من قبل" : error.message }, 400); }
      const { error: he } = await admin.rpc("set_user_hash", { p_uid: c.user!.id, p_hash: r.pass_hash });
      if (he) { await admin.auth.admin.deleteUser(c.user!.id); await undo(); return json({ error: he.message }, 400); }
      const { error: pe } = await admin.from("profiles").insert({ id: c.user!.id, username: r.username, name: r.name, title: r.title || "", role: OWNERS.includes(me.username) ? role : (role === "admin" ? "editor" : role) });
      if (pe) { await admin.auth.admin.deleteUser(c.user!.id); await undo(); return json({ error: pe.message }, 400); }
      await admin.from("account_requests").update({ pass_hash: null, role }).eq("id", r.id);
      return json({ ok: true });
    }
    if (act === "create") {
      const username = String(body.username || "").trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,30}$/.test(username)) return json({ error: "اسم المستخدم بحروف إنجليزية أو أرقام (3 أحرف على الأقل)" }, 400);
      if (String(body.password || "").length < PW_MIN) return json({ error: PW_MSG }, 400);
      if (((await pwnedCount(String(body.password))) ?? 0) > 0) return json({ error: PWNED_MSG }, 400);
      const role = ROLES.includes(body.role) ? body.role : "viewer";
      const dept: string = body.dept ? String(body.dept) : (myDept === "all" ? "com_m" : myDept);
      if (!depts?.some((x) => x.code === dept) || !inScope(dept)) return json({ error: "هذا القسم خارج صلاحيتك" }, 403);
      const { data: c, error } = await admin.auth.admin.createUser({ email: `${username}@${DOMAIN}`, password: body.password, email_confirm: true });
      if (error) return json({ error: /already|registered|exists/i.test(error.message) ? "اسم المستخدم مستخدم من قبل" : /weak|at least/i.test(error.message) ? PW_MSG : error.message }, 400);
      const { error: pe } = await admin.from("profiles").insert({ id: c.user!.id, username, name: String(body.name || username).trim(), title: String(body.title || "").trim(), role, dept });
      if (pe) { await admin.auth.admin.deleteUser(c.user!.id); return json({ error: pe.message }, 400); }
      return json({ ok: true });
    }
    if (act === "update") {
      if (!(await targetOk(body.id))) return json({ error: "هذا الحساب خارج قسمك" }, 403);
      if (body.password && String(body.password).length < PW_MIN) return json({ error: PW_MSG }, 400);
      if (body.password && ((await pwnedCount(String(body.password))) ?? 0) > 0) return json({ error: PWNED_MSG }, 400);
      const patch: Record<string, unknown> = {};
      if (body.name !== undefined) patch.name = String(body.name).trim();
      if (body.title !== undefined) patch.title = String(body.title).trim();
      if (body.role !== undefined) { if (!ROLES.includes(body.role)) return json({ error: "صلاحية غير صحيحة" }, 400); patch.role = body.role; }
      if (body.active !== undefined) patch.active = !!body.active;
      if (body.id === u.user.id && ((patch.role && patch.role !== "admin") || patch.active === false)) return json({ error: "لا يمكنك إزالة صلاحية المدير عن نفسك" }, 400);
      if (body.username !== undefined) {
        const nu = String(body.username).trim().toLowerCase();
        const { data: cur } = await admin.from("profiles").select("username").eq("id", body.id).single();
        if (cur && cur.username !== nu) {
          if (!/^[a-z0-9._-]{3,30}$/.test(nu)) return json({ error: "اسم المستخدم بحروف إنجليزية أو أرقام (3 أحرف على الأقل)" }, 400);
          const { data: dup } = await admin.from("profiles").select("id").eq("username", nu).neq("id", body.id).maybeSingle();
          if (dup) return json({ error: "اسم المستخدم مستخدم من قبل" }, 400);
          const { error: ee } = await admin.auth.admin.updateUserById(body.id, { email: `${nu}@${DOMAIN}`, email_confirm: true });
          if (ee) return json({ error: /already|registered|exists/i.test(ee.message) ? "اسم المستخدم مستخدم من قبل" : ee.message }, 400);
          patch.username = nu;
        }
      }
      if (Object.keys(patch).length) { const { error } = await admin.from("profiles").update(patch).eq("id", body.id); if (error) return json({ error: error.message }, 400); }
      if (body.password) {
        const { error } = await admin.auth.admin.updateUserById(body.id, { password: body.password }); if (error) return json({ error: /weak|at least/i.test(error.message) ? PW_MSG : error.message }, 400);
      }
      return json({ ok: true });
    }
    if (act === "delete") {
      if (body.id === u.user.id) return json({ error: "لا يمكنك حذف حسابك" }, 400);
      if (!(await targetOk(body.id))) return json({ error: "هذا الحساب خارج قسمك" }, 403);
      const { error } = await admin.auth.admin.deleteUser(body.id); if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }
    return json({ error: "عملية غير معروفة" }, 400);
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
