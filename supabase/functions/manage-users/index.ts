// (الإصدار 17، 26/12/2026، طلب يوسف): المالك ورئيس القسم من سجل القاعدة (acct_office) لا من اسم الدخول. تعذّر قراءة السجل = لا صلاحية.
// (الإصدار 16، 22/12/2026، D-06): كلمة مرور ظهرت في تسريبات معروفة تُرفض عند إنشاء حساب مباشر أو تغيير كلمته (_shared/pwned.ts، تعطل الخدمة لا يمنع).
// (الإصدار 15، 16/12/2026، قرار يوسف): لا حساب ولا دور يُمنح آليًا. «self_approve» يعيد حالة الطلب فقط، واعتماد الطلبات ورفضها
//   وإنشاء حساب مباشر لمالك النظام وحده (أو مفوّض سارٍ تقرّه القاعدة). الرفض بلا سبب يُسجل «بلا سبب» حتى تُضاف خانته في الواجهة. كل كتابة على الحسابات تحمل هوية المنفّذ
//   في ترويسة x-acct-by، والقاعدة تتحقق منها وتسجلها (مشغّلات zz_approval وacct_req_guard).
// (الإصدار 14، 15/12/2026): يوسف وحده مالك النظام؛ مدير القسم يوافق على حسابات قسمه فقط ولا يمنح صلاحية مدير.
// (الإصدار 13، 15/12/2026): «rename_self»: كل موظف يغيّر اسم المستخدم واسمه الظاهر لحسابه هو من «حسابي» (طلب يوسف).
// manage-users (الإصدار 11، 15/12/2026، بتفويض يوسف): «self_approve»: طلب حساب لقسم التعريف بالإسلام - نساء (daw_w)
//   يُفتح تلقائيًا بلا مراجعة بعد إرساله مباشرة (القسم من طلب الحساب نفسه في الخادم، acct_req_dept). بقية الأقسام كما هي بموافقة المالك.
// (الإصدار 10، 9/12/2026): الحد الأدنى لكلمة المرور 12 حرفًا عند إنشاء حساب أو تغيير كلمته (كان 6). الحسابات الحالية لا تتأثر.
// (الإصدار 8): مدير القسم يدير حسابات قسمه فقط، وحساب dept='all' (yousef وsat) يدير الكل.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { pwnedCount } from "../_shared/pwned.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const DOMAIN = "jaliyat.local";
const ROLES = ["admin", "editor", "viewer"];
const FIXED_MSG = "اسم مستخدم مالك النظام ورئيس القسم لا يُغيَّر من هنا";
const PW_MIN = 12;
const PW_MSG = `كلمة المرور ${PW_MIN} حرفًا على الأقل`;
const PWNED_MSG = "كلمة المرور ظهرت في تسريبات معروفة؛ اختر كلمة أخرى";
const leaked = async (pw: unknown) => ((await pwnedCount(String(pw))) ?? 0) > 0;
const rnd = () => crypto.randomUUID() + crypto.randomUUID();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const body = await req.json();
    const act = body.action;
    if (typeof body.id === "string") body.id = body.id.toLowerCase(); // المقارنة بمعرّف المنفّذ نصية
    if (act === "self_approve") {
      const { data: r } = await admin.from("account_requests").select("*").eq("id", body.id).single();
      if (!r || String(r.username).toLowerCase() !== String(body.username || "").toLowerCase()) return json({ ok: false, status: "pending" }); // رد واحد فلا يكشف أسماء الحسابات
      return json({ ok: r.status === "approved", status: r.status });
    }
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: u, error: ue } = await admin.auth.getUser(token);
    if (ue || !u?.user) return json({ error: "يلزم تسجيل الدخول" }, 401);
    const { data: me } = await admin.from("profiles").select("role,active,username,dept").eq("id", u.user.id).single();
    // عميل الكتابة على الحسابات: يحمل هوية المنفّذ وسبب القرار إلى القاعدة
    const why = String(body.reason ?? body.note ?? "").trim().slice(0, 300);
    const by = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false }, global: { headers: {
      "x-acct-by": u.user.id, ...(why ? { "x-acct-why": btoa(String.fromCharCode(...new TextEncoder().encode(why))) } : {}) } } });
    // أفعال لا تمر بجدول profiles (كلمة المرور والحذف): سطر تدقيق قبل التنفيذ، وفشله يوقف العملية
    const log = async (id: string, op: string) => {
      const { error } = await admin.from("sensitive_audit").insert({ actor: u.user.id, tbl: "profiles", row_key: id, op, new_v: why ? { _why: why } : null });
      return error ? json({ error: "تعذّر تسجيل العملية، لم يُنفَّذ شيء" }, 500) : null;
    };
    // فشلت كتابة الاسم بعد تغيير بريد الدخول: يعود البريد كما كان، وإلا تعذّر الدخول
    const mailBack = (id: string, name: string) => admin.auth.admin.updateUserById(id, { email: `${name}@${DOMAIN}`, email_confirm: true });
    // صفة الحساب من السجل: owner أو head أو none، وخطأ القراءة "err" (يُعامل كحساب محمي بلا صلاحية)
    const office = async (id: string): Promise<string> => { const { data, error } = await admin.rpc("acct_office", { p_id: id }); return error ? "err" : data || "none"; };
    if (act === "rename_self") {
      if (!me || !me.active) return json({ error: "الحساب غير مفعّل" }, 403);
      const patch: Record<string, unknown> = {};
      if (body.name !== undefined) { const n = String(body.name).trim().replace(/\s+/g, " "); if (n.length < 3 || n.length > 80) return json({ error: "اكتب الاسم الكامل (3 أحرف على الأقل)" }, 400); patch.name = n; }
      if (body.username !== undefined) {
        const nu = String(body.username).trim().toLowerCase();
        if (nu !== me.username) {
          if ((await office(u.user.id)) !== "none") return json({ error: FIXED_MSG }, 400);
          if (!/^[a-z0-9._-]{3,30}$/.test(nu)) return json({ error: "اسم المستخدم بحروف إنجليزية أو أرقام (3 أحرف على الأقل)" }, 400);
          const { data: dup } = await admin.from("profiles").select("id").eq("username", nu).neq("id", u.user.id).maybeSingle();
          const { data: dupR } = await admin.from("account_requests").select("id").eq("username", nu).eq("status", "pending").maybeSingle();
          if (dup || dupR) return json({ error: "اسم المستخدم مستخدم من قبل، اختر غيره" }, 400);
          const { error: ee } = await admin.auth.admin.updateUserById(u.user.id, { email: `${nu}@${DOMAIN}`, email_confirm: true });
          if (ee) return json({ error: /already|registered|exists/i.test(ee.message) ? "اسم المستخدم مستخدم من قبل، اختر غيره" : ee.message }, 400);
          patch.username = nu;
        }
      }
      if (Object.keys(patch).length) { const { error } = await by.from("profiles").update(patch).eq("id", u.user.id); if (error) { if (patch.username) await mailBack(u.user.id, me.username); return json({ error: error.message }, 400); } }
      return json({ ok: true, ...patch });
    }
    if (!me || me.role !== "admin" || !me.active) return json({ error: "هذه العملية لمدير القسم أو مدير النظام فقط" }, 403);

    if ((act === "update" || act === "delete") && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(String(body.id))) return json({ error: "معرّف الحساب غير صحيح" }, 400);
    const isOwner = (await office(u.user.id)) === "owner";
    const myDept: string = me.dept || "com_m";
    const { data: depts } = await admin.from("depts").select("code,parent");
    const inScope = (d: string | null | undefined) => {
      const c = d || "com_m";
      return myDept === "all" || myDept === c || !!depts?.some((x) => x.code === c && x.parent === myDept);
    };
    const targetOk = async (id: string) => {
      const { data: t } = await admin.from("profiles").select("dept,username").eq("id", id).single();
      if (!t || !inScope(t.dept)) return false;
      if (id === u.user.id || isOwner) return true;
      if (["owner", "err"].includes(await office(id))) return false; // حساب المالك لا يديره غيره
      // وحساب المفوّض كذلك، وإلا غيّر مدير آخر كلمة مروره واعتمد باسمه. قبل الدفعة ب لا توجد الدالة ولا مفوّض (PGRST202)
      const { data: dl, error: de } = await by.rpc("acct_is_delegate", { p_id: id });
      return de ? de.code === "PGRST202" : dl === false;
    };

    // اعتماد الحسابات الجديدة: المالك وحده. acct_can_approve تأتي مع الدفعة ب (المفوّض)، وغيابها أو خطؤها = لا.
    const canApprove = async () => isOwner || (await by.rpc("acct_can_approve")).data === true;
    if (act === "approve_request" || act === "reject_request") {
      if (!(await canApprove())) return json({ error: "الموافقة على الحسابات الجديدة لمدير النظام وحده" }, 403);
      const { data: r } = await admin.from("account_requests").select("*").eq("id", body.id).single();
      if (!r) return json({ error: "الطلب غير موجود" }, 404);
      if (r.status !== "pending") return json({ error: "تم البت في هذا الطلب مسبقاً" }, 400);
      if (act === "reject_request") {
        const { data: done, error } = await by.from("account_requests").update({ status: "rejected", pass_hash: null, decided_by: u.user.id, decided_at: new Date().toISOString(), note: why || "بلا سبب" }).eq("id", r.id).eq("status", "pending").select("id");
        if (error) return json({ error: error.message }, 400);
        if (!done?.length) return json({ error: "تم البت في هذا الطلب مسبقاً" }, 400);
        return json({ ok: true });
      }
      if (!ROLES.includes(body.role)) return json({ error: "اختر صلاحية الحساب قبل الموافقة" }, 400);
      const role: string = body.role;
      const { data: claimed, error: ce } = await by.from("account_requests").update({ status: "approved", decided_by: u.user.id, decided_at: new Date().toISOString(), ...(why ? { note: why } : {}) }).eq("id", r.id).eq("status", "pending").select("id");
      if (ce) return json({ error: ce.message }, 400);
      if (!claimed?.length) return json({ error: "تم البت في هذا الطلب مسبقاً" }, 400);
      const undo = async () => { await by.from("account_requests").update({ status: "pending", decided_by: null, decided_at: null }).eq("id", r.id); };
      const { data: c, error } = await admin.auth.admin.createUser({ email: `${r.username}@${DOMAIN}`, password: rnd(), email_confirm: true });
      if (error) { await undo(); return json({ error: /already|registered|exists/i.test(error.message) ? "اسم المستخدم مستخدم من قبل" : error.message }, 400); }
      const { error: he } = await admin.rpc("set_user_hash", { p_uid: c.user!.id, p_hash: r.pass_hash });
      if (he) { await admin.auth.admin.deleteUser(c.user!.id); await undo(); return json({ error: he.message }, 400); }
      const { error: pe } = await by.from("profiles").insert({ id: c.user!.id, username: r.username, name: r.name, title: r.title || "", role });
      if (pe) { await admin.auth.admin.deleteUser(c.user!.id); await undo(); return json({ error: pe.message }, 400); }
      const wipe = async () => (await by.from("account_requests").update({ pass_hash: null, role }).eq("id", r.id)).error;
      if ((await wipe()) && (await wipe())) return json({ ok: true, warn: "فُتح الحساب وبقي أثر كلمة المرور في الطلب" });
      return json({ ok: true });
    }
    if (act === "create") {
      if (!(await canApprove())) return json({ error: "إنشاء الحسابات الجديدة لمدير النظام وحده" }, 403);
      const username = String(body.username || "").trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,30}$/.test(username)) return json({ error: "اسم المستخدم بحروف إنجليزية أو أرقام (3 أحرف على الأقل)" }, 400);
      if (String(body.password || "").length < PW_MIN) return json({ error: PW_MSG }, 400);
      if (!ROLES.includes(body.role)) return json({ error: "اختر صلاحية الحساب" }, 400);
      const role: string = body.role;
      const dept: string = body.dept ? String(body.dept) : (myDept === "all" ? "com_m" : myDept);
      if (!depts?.some((x) => x.code === dept) || !inScope(dept)) return json({ error: "هذا القسم خارج صلاحيتك" }, 403);
      if (await leaked(body.password)) return json({ error: PWNED_MSG }, 400);
      const { data: c, error } = await admin.auth.admin.createUser({ email: `${username}@${DOMAIN}`, password: body.password, email_confirm: true });
      if (error) return json({ error: /already|registered|exists/i.test(error.message) ? "اسم المستخدم مستخدم من قبل" : /weak|at least/i.test(error.message) ? PW_MSG : error.message }, 400);
      const { error: pe } = await by.from("profiles").insert({ id: c.user!.id, username, name: String(body.name || username).trim(), title: String(body.title || "").trim(), role, dept });
      if (pe) { await admin.auth.admin.deleteUser(c.user!.id); return json({ error: pe.message }, 400); }
      return json({ ok: true });
    }
    if (act === "update") {
      if (!(await targetOk(body.id))) return json({ error: "هذا الحساب خارج صلاحيتك" }, 403);
      if (body.password && String(body.password).length < PW_MIN) return json({ error: PW_MSG }, 400);
      if (body.password && await leaked(body.password)) return json({ error: PWNED_MSG }, 400);
      const patch: Record<string, unknown> = {}; let was = "";
      if (body.name !== undefined) patch.name = String(body.name).trim();
      if (body.title !== undefined) patch.title = String(body.title).trim();
      if (body.role !== undefined) { if (!ROLES.includes(body.role)) return json({ error: "صلاحية غير صحيحة" }, 400); patch.role = body.role; }
      if (body.active !== undefined) patch.active = !!body.active;
      if ((patch.role || patch.active) && !isOwner) { // الترقية إلى مدير وإعادة تفعيل مدير موقوف للمالك وحده، والقاعدة تمنعهما أيضًا
        const { data: c0 } = await admin.from("profiles").select("role,active").eq("id", body.id).single();
        if (!c0 || (c0.role === "admin" ? !c0.active && ((patch.role ?? "admin") !== "admin" || patch.active === true) : patch.role === "admin")) return json({ error: "منح صلاحية مدير أو إعادة تفعيل مدير موقوف لمدير النظام وحده" }, 403);
      }
      if (body.id === u.user.id && ((patch.role && patch.role !== "admin") || patch.active === false)) return json({ error: "لا يمكنك إزالة صلاحية المدير عن نفسك" }, 400);
      if (body.username !== undefined) {
        const nu = String(body.username).trim().toLowerCase();
        const { data: cur } = await admin.from("profiles").select("username").eq("id", body.id).single();
        if (cur && cur.username !== nu) {
          if ((await office(body.id)) !== "none") return json({ error: FIXED_MSG }, 400);
          if (!/^[a-z0-9._-]{3,30}$/.test(nu)) return json({ error: "اسم المستخدم بحروف إنجليزية أو أرقام (3 أحرف على الأقل)" }, 400);
          const { data: dup } = await admin.from("profiles").select("id").eq("username", nu).neq("id", body.id).maybeSingle();
          if (dup) return json({ error: "اسم المستخدم مستخدم من قبل" }, 400);
          const { error: ee } = await admin.auth.admin.updateUserById(body.id, { email: `${nu}@${DOMAIN}`, email_confirm: true });
          if (ee) return json({ error: /already|registered|exists/i.test(ee.message) ? "اسم المستخدم مستخدم من قبل" : ee.message }, 400);
          patch.username = nu; was = cur.username;
        }
      }
      if (Object.keys(patch).length) { const { error } = await by.from("profiles").update(patch).eq("id", body.id); if (error) { if (was) await mailBack(body.id, was); return json({ error: error.message }, 400); } }
      if (body.password) {
        const bad = await log(body.id, "password"); if (bad) return bad;
        const { error } = await admin.auth.admin.updateUserById(body.id, { password: body.password }); if (error) return json({ error: /weak|at least/i.test(error.message) ? PW_MSG : error.message }, 400);
      }
      return json({ ok: true });
    }
    if (act === "delete") {
      if (body.id === u.user.id) return json({ error: "لا يمكنك حذف حسابك" }, 400);
      if (!(await targetOk(body.id))) return json({ error: "هذا الحساب خارج صلاحيتك" }, 403);
      const bad = await log(body.id, "delete_request"); if (bad) return bad;
      const { error } = await admin.auth.admin.deleteUser(body.id); if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }
    return json({ error: "عملية غير معروفة" }, 400);
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
